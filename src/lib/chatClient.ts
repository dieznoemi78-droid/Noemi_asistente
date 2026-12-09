import { ChatMessage, ConnectionProfile } from '../types/assistant';

export interface TestConnectionResult {
  ok: boolean;
  latencyMs: number;
  models: string[];
  error?: string;
}

export async function testConnectionProfile(
  profile: ConnectionProfile
): Promise<TestConnectionResult> {
  if (profile.provider === 'builtin') {
    const start = Date.now();
    try {
      const resp = await fetch('/api/health');
      const data = (await resp.json()) as { ok: boolean; builtinAvailable: boolean };
      const latencyMs = Date.now() - start;
      if (!data.builtinAvailable) {
        return {
          ok: false,
          latencyMs,
          models: ['gemini-4-hydrogen'],
          error: 'GEMINI_API_KEY no configurada en Secrets del entorno. Puedes usar Ollama o Hermes API.',
        };
      }
      return { ok: true, latencyMs, models: ['gemini-4-hydrogen'] };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        models: ['gemini-4-hydrogen'],
        error: err instanceof Error ? err.message : 'Error de red',
      };
    }
  }

  // Direct browser test (ideal for http://localhost:11434 Ollama on user machine)
  if (profile.transportMode === 'direct') {
    const start = Date.now();
    try {
      const clean = profile.baseUrl.trim().replace(/\/+$/, '');
      const headers: Record<string, string> = {
        Accept: 'application/json',
        ...profile.customHeaders,
      };
      if (profile.apiKey.trim()) {
        headers['Authorization'] = `Bearer ${profile.apiKey.trim()}`;
      }

      if (profile.provider === 'ollama') {
        const resp = await fetch(`${clean}/api/tags`, { headers });
        const latencyMs = Date.now() - start;
        if (!resp.ok) {
          return {
            ok: false,
            latencyMs,
            models: [],
            error: `Ollama respondió HTTP ${resp.status}`,
          };
        }
        const data = (await resp.json()) as { models?: Array<{ name: string }> };
        return {
          ok: true,
          latencyMs,
          models: Array.isArray(data.models) ? data.models.map((m) => m.name) : [],
        };
      }

      const modelsUrl = clean.endsWith('/v1') ? `${clean}/models` : `${clean}/v1/models`;
      const resp = await fetch(modelsUrl, { headers });
      const latencyMs = Date.now() - start;
      if (!resp.ok) {
        return {
          ok: false,
          latencyMs,
          models: [],
          error: `Hermes API respondió HTTP ${resp.status}`,
        };
      }
      const data = (await resp.json()) as { data?: Array<{ id: string }> };
      return {
        ok: true,
        latencyMs,
        models: Array.isArray(data.data) ? data.data.map((m) => m.id) : [],
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de red';
      return {
        ok: false,
        latencyMs: Date.now() - start,
        models: [],
        error: `${msg}. Si conectas a localhost desde HTTPS, habilita OLLAMA_ORIGINS="*" o usa el modo Proxy con un túnel HTTPS.`,
      };
    }
  }

  // Server Proxy test
  const resp = await fetch('/api/connections/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: profile.provider,
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      customHeaders: profile.customHeaders,
    }),
  });
  const data = (await resp.json()) as TestConnectionResult;
  return {
    ok: Boolean(data.ok),
    latencyMs: data.latencyMs ?? 0,
    models: Array.isArray(data.models) ? data.models : [],
    error: data.error,
  };
}

export interface StreamChatOptions {
  profile: ConnectionProfile;
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>;
  systemPrompt: string;
  signal?: AbortSignal;
  onToken: (token: string) => void;
}

export async function streamAssistantChat({
  profile,
  messages,
  systemPrompt,
  signal,
  onToken,
}: StreamChatOptions): Promise<{ latencyMs: number }> {
  const start = Date.now();

  // Direct browser streaming for local Ollama or CORS-enabled Hermes
  if (profile.provider !== 'builtin' && profile.transportMode === 'direct') {
    const clean = profile.baseUrl.trim().replace(/\/+$/, '');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...profile.customHeaders,
    };
    if (profile.apiKey.trim()) {
      headers['Authorization'] = `Bearer ${profile.apiKey.trim()}`;
    }

    const formattedMessages = [
      ...(systemPrompt.trim() ? [{ role: 'system' as const, content: systemPrompt.trim() }] : []),
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    if (profile.provider === 'ollama') {
      const resp = await fetch(`${clean}/api/chat`, {
        method: 'POST',
        headers,
        signal,
        body: JSON.stringify({
          model: profile.model,
          messages: formattedMessages,
          stream: true,
          options: {
            temperature: profile.temperature,
            num_predict: profile.maxTokens,
          },
        }),
      });
      if (!resp.ok || !resp.body) {
        throw new Error(`Ollama respondió HTTP ${resp.status}`);
      }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const t = line.trim();
          if (!t) continue;
          try {
            const parsed = JSON.parse(t) as { message?: { content?: string }; error?: string };
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.message?.content) onToken(parsed.message.content);
          } catch (e) {
            if (e instanceof Error && !e.message.includes('JSON')) throw e;
          }
        }
      }
      return { latencyMs: Date.now() - start };
    }

    // Hermes OpenAI-compatible direct mode
    const endpoint = clean.endsWith('/chat/completions')
      ? clean
      : clean.endsWith('/v1')
        ? `${clean}/chat/completions`
        : `${clean}/v1/chat/completions`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        model: profile.model,
        messages: formattedMessages,
        temperature: profile.temperature,
        max_tokens: profile.maxTokens,
        stream: true,
      }),
    });
    if (!resp.ok || !resp.body) {
      throw new Error(`Hermes API respondió HTTP ${resp.status}`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('data:')) continue;
        const payload = t.slice(5).trim();
        if (payload === '[DONE]') return { latencyMs: Date.now() - start };
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const token = parsed.choices?.[0]?.delta?.content ?? '';
          if (token) onToken(token);
        } catch {
          // Ignore malformed chunk
        }
      }
    }
    return { latencyMs: Date.now() - start };
  }

  // Server Proxy SSE streaming (builtin, ollama proxy, hermes proxy)
  const route =
    profile.provider === 'builtin'
      ? '/api/chat/builtin'
      : profile.provider === 'ollama'
        ? '/api/chat/ollama'
        : '/api/chat/hermes';

  const resp = await fetch(route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      model: profile.model,
      messages,
      systemPrompt,
      temperature: profile.temperature,
      maxTokens: profile.maxTokens,
      customHeaders: profile.customHeaders,
    }),
  });

  if (!resp.ok) {
    let errMessage = `HTTP ${resp.status}`;
    try {
      const errJson = (await resp.json()) as { error?: string };
      if (errJson.error) errMessage = errJson.error;
    } catch {
      // keep generic
    }
    throw new Error(errMessage);
  }

  if (!resp.body) {
    throw new Error('No se recibió stream de respuesta del servidor.');
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalLatency = Date.now() - start;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const ev of events) {
      const line = ev
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const payload = JSON.parse(jsonStr) as {
        token?: string;
        done?: boolean;
        latencyMs?: number;
        error?: string;
      };
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (payload.token) {
        onToken(payload.token);
      }
      if (payload.done && typeof payload.latencyMs === 'number') {
        finalLatency = payload.latencyMs;
      }
    }
  }

  return { latencyMs: finalLatency };
}
