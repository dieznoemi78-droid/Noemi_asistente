import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface ChatMessageInput {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Solo se permiten URLs con protocolo http:// o https://');
  }
  return trimmed;
}

function buildHermesEndpoint(baseUrl: string, suffix: 'chat/completions' | 'models'): string {
  const clean = normalizeUrl(baseUrl);
  if (clean.endsWith(`/${suffix}`)) {
    return clean;
  }
  if (clean.endsWith('/v1')) {
    return `${clean}/${suffix}`;
  }
  return `${clean}/v1/${suffix}`;
}

function initSse(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
}

function sendSseEvent(res: Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function sanitizeHeaders(customHeaders?: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  if (!customHeaders || typeof customHeaders !== 'object') return result;
  for (const [k, v] of Object.entries(customHeaders)) {
    if (typeof k === 'string' && typeof v === 'string' && k.trim()) {
      const lower = k.trim().toLowerCase();
      if (lower !== 'host' && lower !== 'content-length') {
        result[k.trim()] = v;
      }
    }
  }
  return result;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      builtinAvailable: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Test connection & list models for Ollama or Hermes external API
  app.post('/api/connections/test', async (req: Request, res: Response) => {
    const { provider, baseUrl, apiKey, customHeaders, timeoutMs = 8000 } = req.body ?? {};
    if (!provider || !baseUrl) {
      res.status(400).json({ ok: false, error: 'Falta el proveedor o la URL base.' });
      return;
    }

    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(Number(timeoutMs) || 8000, 20000));

    try {
      const cleanBase = normalizeUrl(String(baseUrl));
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...sanitizeHeaders(customHeaders),
      };
      if (apiKey && typeof apiKey === 'string' && apiKey.trim()) {
        headers['Authorization'] = `Bearer ${apiKey.trim()}`;
      }

      if (provider === 'ollama') {
        const target = `${cleanBase}/api/tags`;
        const response = await fetch(target, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
        const latencyMs = Date.now() - start;
        if (!response.ok) {
          const text = await response.text();
          res.status(502).json({
            ok: false,
            latencyMs,
            error: `Ollama respondió con HTTP ${response.status}: ${text.slice(0, 240)}`,
          });
          return;
        }
        const data = (await response.json()) as { models?: Array<{ name: string; size?: number }> };
        const models = Array.isArray(data.models) ? data.models.map((m) => m.name) : [];
        res.json({ ok: true, latencyMs, models, endpoint: target });
        return;
      }

      if (provider === 'hermes') {
        const target = buildHermesEndpoint(cleanBase, 'models');
        const response = await fetch(target, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
        const latencyMs = Date.now() - start;
        if (!response.ok) {
          const text = await response.text();
          res.status(502).json({
            ok: false,
            latencyMs,
            error: `Hermes API respondió con HTTP ${response.status}: ${text.slice(0, 240)}`,
          });
          return;
        }
        const data = (await response.json()) as { data?: Array<{ id: string }>; models?: Array<{ id?: string; name?: string }> };
        const models = Array.isArray(data.data)
          ? data.data.map((m) => m.id)
          : Array.isArray(data.models)
            ? data.models.map((m) => m.id || m.name || '').filter(Boolean)
            : [];
        res.json({ ok: true, latencyMs, models, endpoint: target });
        return;
      }

      res.status(400).json({ ok: false, error: 'Proveedor no compatible para prueba remota.' });
    } catch (err) {
      const latencyMs = Date.now() - start;
      const message = err instanceof Error ? err.message : 'Error de red desconocido';
      res.status(502).json({
        ok: false,
        latencyMs,
        error:
          message.includes('aborted')
            ? 'Tiempo de espera agotado al conectar con el servidor.'
            : `No se pudo conectar: ${message}`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  // Built-in Gemini assistant route (server-side only via @google/genai)
  app.post('/api/chat/builtin', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'El motor integrado no dispone de clave configurada en Secrets. Usa Ollama o Hermes API, o configura GEMINI_API_KEY en Secrets.',
      });
      return;
    }

    const { messages = [], systemPrompt = '' } = req.body as {
      messages?: ChatMessageInput[];
      systemPrompt?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Se requiere al menos un mensaje.' });
      return;
    }

    initSse(res);
    const start = Date.now();

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: systemPrompt.trim()
          ? { systemInstruction: systemPrompt.trim() }
          : undefined,
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          sendSseEvent(res, { token: text });
        }
      }

      sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al consultar el motor integrado';
      sendSseEvent(res, { error: message });
      res.end();
    }
  });

  // Ollama streaming proxy
  app.post('/api/chat/ollama', async (req: Request, res: Response) => {
    const {
      baseUrl,
      model,
      messages = [],
      systemPrompt = '',
      temperature = 0.7,
      maxTokens = 2048,
      customHeaders,
      apiKey,
    } = req.body ?? {};

    if (!baseUrl || !model) {
      res.status(400).json({ error: 'Falta la URL de Ollama o el nombre del modelo.' });
      return;
    }

    initSse(res);
    const start = Date.now();

    try {
      const cleanBase = normalizeUrl(String(baseUrl));
      const formattedMessages: ChatMessageInput[] = [];
      if (systemPrompt && String(systemPrompt).trim()) {
        formattedMessages.push({ role: 'system', content: String(systemPrompt).trim() });
      }
      for (const m of messages as ChatMessageInput[]) {
        if (m.role === 'user' || m.role === 'assistant') {
          formattedMessages.push({ role: m.role, content: m.content });
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...sanitizeHeaders(customHeaders),
      };
      if (apiKey && typeof apiKey === 'string' && apiKey.trim()) {
        headers['Authorization'] = `Bearer ${apiKey.trim()}`;
      }

      const upstream = await fetch(`${cleanBase}/api/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: formattedMessages,
          stream: true,
          options: {
            temperature: Number(temperature),
            num_predict: Number(maxTokens),
          },
        }),
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text();
        sendSseEvent(res, {
          error: `Ollama HTTP ${upstream.status}: ${errText.slice(0, 300)}`,
        });
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed) as {
              message?: { content?: string };
              response?: string;
              done?: boolean;
              error?: string;
            };
            if (parsed.error) {
              sendSseEvent(res, { error: parsed.error });
            }
            const token = parsed.message?.content ?? parsed.response ?? '';
            if (token) {
              sendSseEvent(res, { token });
            }
            if (parsed.done) {
              sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
            }
          } catch {
            // Skip partial NDJSON fragment
          }
        }
      }

      sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al conectar con Ollama';
      sendSseEvent(res, { error: message });
      res.end();
    }
  });

  // Hermes / OpenAI-compatible external API streaming proxy
  app.post('/api/chat/hermes', async (req: Request, res: Response) => {
    const {
      baseUrl,
      apiKey,
      model,
      messages = [],
      systemPrompt = '',
      temperature = 0.7,
      maxTokens = 2048,
      customHeaders,
    } = req.body ?? {};

    if (!baseUrl || !model) {
      res.status(400).json({ error: 'Falta la URL de Hermes API o el identificador del modelo.' });
      return;
    }

    initSse(res);
    const start = Date.now();

    try {
      const endpoint = buildHermesEndpoint(String(baseUrl), 'chat/completions');
      const formattedMessages: ChatMessageInput[] = [];
      if (systemPrompt && String(systemPrompt).trim()) {
        formattedMessages.push({ role: 'system', content: String(systemPrompt).trim() });
      }
      for (const m of messages as ChatMessageInput[]) {
        if (m.role === 'user' || m.role === 'assistant') {
          formattedMessages.push({ role: m.role, content: m.content });
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...sanitizeHeaders(customHeaders),
      };
      if (apiKey && typeof apiKey === 'string' && apiKey.trim()) {
        headers['Authorization'] = `Bearer ${apiKey.trim()}`;
      }

      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: formattedMessages,
          temperature: Number(temperature),
          max_tokens: Number(maxTokens),
          stream: true,
        }),
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text();
        sendSseEvent(res, {
          error: `Hermes API HTTP ${upstream.status}: ${errText.slice(0, 300)}`,
        });
        res.end();
        return;
      }

      const contentType = upstream.headers.get('content-type') || '';
      if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
        const json = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string }; text?: string }>;
          error?: { message?: string };
        };
        if (json.error?.message) {
          sendSseEvent(res, { error: json.error.message });
        } else {
          const content = json.choices?.[0]?.message?.content ?? json.choices?.[0]?.text ?? '';
          if (content) sendSseEvent(res, { token: content });
          sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
        }
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === '[DONE]') {
            sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
            res.end();
            return;
          }
          try {
            const parsed = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
              error?: { message?: string };
            };
            if (parsed.error?.message) {
              sendSseEvent(res, { error: parsed.error.message });
            }
            const token =
              parsed.choices?.[0]?.delta?.content ??
              parsed.choices?.[0]?.message?.content ??
              '';
            if (token) {
              sendSseEvent(res, { token });
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }

      sendSseEvent(res, { done: true, latencyMs: Date.now() - start });
      res.end();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al conectar con Hermes API';
      sendSseEvent(res, { error: message });
      res.end();
    }
  });

  // Plugin HTTP / Webhook execution proxy
  app.post('/api/plugins/webhook', async (req: Request, res: Response) => {
    const { url, method = 'GET', headers = {}, body } = req.body ?? {};
    if (!url || typeof url !== 'string') {
      res.status(400).json({ ok: false, error: 'URL de webhook inválida.' });
      return;
    }

    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const cleanUrl = normalizeUrl(url);
      const upperMethod = String(method).toUpperCase();
      if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod)) {
        res.status(400).json({ ok: false, error: 'Método HTTP no permitido.' });
        return;
      }

      const fetchInit: RequestInit = {
        method: upperMethod,
        headers: {
          Accept: 'application/json, text/plain, */*',
          ...sanitizeHeaders(headers),
        },
        signal: controller.signal,
      };

      if (upperMethod !== 'GET' && upperMethod !== 'DELETE' && body !== undefined) {
        fetchInit.body = typeof body === 'string' ? body : JSON.stringify(body);
        if (!('Content-Type' in (fetchInit.headers as Record<string, string>))) {
          (fetchInit.headers as Record<string, string>)['Content-Type'] = 'application/json';
        }
      }

      const response = await fetch(cleanUrl, fetchInit);
      const latencyMs = Date.now() - start;
      const text = await response.text();
      res.json({
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        latencyMs,
        body: text.slice(0, 12000),
      });
    } catch (err) {
      const latencyMs = Date.now() - start;
      const message = err instanceof Error ? err.message : 'Error al ejecutar webhook';
      res.status(502).json({ ok: false, latencyMs, error: message });
    } finally {
      clearTimeout(timer);
    }
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ágora server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
