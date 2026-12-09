import { AssistantNote, PluginDefinition, PluginInvocationMeta } from '../types/assistant';

export interface PluginRunOutcome {
  handledLocally: boolean;
  directReply?: string;
  augmentedPrompt?: string;
  meta: PluginInvocationMeta;
  updatedNotes?: AssistantNote[];
}

function evaluateMathSafely(expr: string): string {
  const sanitized = expr
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\^/g, '**')
    .trim();

  // Only allow safe arithmetic, parentheses, and Math.* identifiers
  const allowedPattern = /^[0-9+\-*/().%\sPIEsqrtincoablgexpowrnd]+$/i;
  if (!sanitized || !allowedPattern.test(sanitized)) {
    throw new Error('Expresión no válida. Usa números y operadores matemáticos estándar (+, -, *, /, ^, sqrt, sin, cos, log, PI).');
  }

  const transformed = sanitized
    .replace(/\bpi\b/gi, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\bsqrt\(/gi, 'Math.sqrt(')
    .replace(/\bsin\(/gi, 'Math.sin(')
    .replace(/\bcos\(/gi, 'Math.cos(')
    .replace(/\btan\(/gi, 'Math.tan(')
    .replace(/\blog\(/gi, 'Math.log10(')
    .replace(/\bln\(/gi, 'Math.log(')
    .replace(/\babs\(/gi, 'Math.abs(')
    .replace(/\bround\(/gi, 'Math.round(')
    .replace(/\bpow\(/gi, 'Math.pow(');

  const fn = new Function(`"use strict"; return (${transformed});`);
  const result = fn();
  if (typeof result !== 'number' || Number.isNaN(result) || !Number.isFinite(result)) {
    throw new Error('La operación no produjo un número finito.');
  }
  return Number.isInteger(result) ? String(result) : Number(result.toFixed(6)).toString();
}

export async function runPluginCommand(
  rawInput: string,
  plugins: PluginDefinition[],
  notes: AssistantNote[]
): Promise<PluginRunOutcome | null> {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/')) return null;

  const firstSpace = trimmed.indexOf(' ');
  const cmd = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
  const arg = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

  const plugin = plugins.find((p) => p.enabled && p.command.toLowerCase() === cmd);
  if (!plugin) return null;

  const nowStr = new Date().toLocaleString('es-ES', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  // Built-in plugins
  if (plugin.executionType === 'builtin') {
    if (plugin.id === 'plugin-calc') {
      if (!arg) {
        return {
          handledLocally: true,
          directReply: 'Uso de `/calc`: escribe una expresión matemática, por ejemplo `/calc (1250 * 0.21) + 45`.',
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: 'Ayuda de calculadora',
          },
        };
      }
      try {
        const value = evaluateMathSafely(arg);
        return {
          handledLocally: true,
          directReply: `**Resultado de cálculo**\n\n- Expresión: \`${arg}\`\n- Resultado: **${value}**`,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: `${arg} = ${value}`,
            rawOutput: value,
          },
        };
      } catch (err) {
        return {
          handledLocally: true,
          directReply: `No se pudo calcular \`${arg}\`: ${err instanceof Error ? err.message : 'error'}`,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: 'Error de expresión',
          },
        };
      }
    }

    if (plugin.id === 'plugin-notes') {
      const lowerArg = arg.toLowerCase();
      if (!arg || lowerArg === 'listar' || lowerArg === 'lista') {
        if (notes.length === 0) {
          return {
            handledLocally: true,
            directReply: 'No tienes notas ni tareas guardadas todavía. Añade una con `/nota Revisar endpoint de Hermes`.',
            meta: {
              pluginId: plugin.id,
              pluginName: plugin.name,
              command: plugin.command,
              summary: '0 notas registradas',
            },
          };
        }
        const list = notes
          .map((n, idx) => `${idx + 1}. ${n.done ? '[Completada]' : '[Pendiente]'} ${n.text}`)
          .join('\n');
        return {
          handledLocally: true,
          directReply: `**Notas y tareas guardadas (${notes.length})**\n\n${list}`,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: `${notes.length} elementos listados`,
          },
        };
      }

      if (lowerArg.startsWith('completar ')) {
        const num = Number(lowerArg.replace('completar ', '').trim());
        if (Number.isInteger(num) && num >= 1 && num <= notes.length) {
          const updated = notes.map((n, idx) => (idx === num - 1 ? { ...n, done: true } : n));
          return {
            handledLocally: true,
            updatedNotes: updated,
            directReply: `Marcada como completada la nota #${num}: **${notes[num - 1].text}**`,
            meta: {
              pluginId: plugin.id,
              pluginName: plugin.name,
              command: plugin.command,
              summary: `Nota #${num} completada`,
            },
          };
        }
      }

      if (lowerArg === 'limpiar') {
        return {
          handledLocally: true,
          updatedNotes: [],
          directReply: 'Se han eliminado todas las notas y tareas locales.',
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: 'Notas limpiadas',
          },
        };
      }

      const newNote: AssistantNote = {
        id: `note-${Date.now()}`,
        text: arg,
        kind: 'nota',
        done: false,
        createdAt: new Date().toISOString(),
      };
      const updated = [newNote, ...notes];
      return {
        handledLocally: true,
        updatedNotes: updated,
        directReply: `Nota guardada correctamente: **${arg}**\n\nPuedes listarlas con \`/nota listar\` o pedirle al asistente que las use con \`/ahora\`.`,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: `Guardada: ${arg.slice(0, 42)}`,
        },
      };
    }

    if (plugin.id === 'plugin-fetch') {
      const tokens = arg.split(/\s+/);
      const url = tokens[0];
      const question = tokens.slice(1).join(' ').trim();
      if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
        return {
          handledLocally: true,
          directReply: 'Indica una URL válida. Ejemplo: `/fetch https://api.github.com/zen resume esta respuesta`.',
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: 'URL requerida',
          },
        };
      }

      const resp = await fetch('/api/plugins/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, method: 'GET' }),
      });
      const data = (await resp.json()) as {
        ok: boolean;
        status?: number;
        latencyMs?: number;
        body?: string;
        error?: string;
      };

      if (!data.ok && !data.body) {
        return {
          handledLocally: true,
          directReply: `Error al consultar \`${url}\`: ${data.error || 'No se recibió respuesta'}`,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: `Fallo HTTP en ${url}`,
          },
        };
      }

      if (!question) {
        return {
          handledLocally: true,
          directReply: `**Respuesta HTTP ${data.status ?? ''} (${data.latencyMs ?? 0} ms)** de \`${url}\`:\n\n\`\`\`json\n${(data.body || '').slice(0, 2500)}\n\`\`\``,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: `HTTP ${data.status} · ${data.latencyMs} ms`,
            rawOutput: data.body,
          },
        };
      }

      return {
        handledLocally: false,
        augmentedPrompt: `El usuario ejecutó el plugin Inspector HTTP sobre la URL ${url} (HTTP ${data.status}, ${data.latencyMs} ms). Respuesta obtenida:\n\`\`\`\n${(data.body || '').slice(0, 3500)}\n\`\`\`\n\nPetición del usuario: ${question}`,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: `HTTP ${data.status} · ${data.latencyMs} ms → análisis IA`,
          rawOutput: data.body,
        },
      };
    }

    if (plugin.id === 'plugin-time') {
      const notesSummary =
        notes.length > 0
          ? notes
              .slice(0, 8)
              .map((n) => `- ${n.done ? '[Hecho]' : '[Pendiente]'} ${n.text}`)
              .join('\n')
          : 'Sin notas activas.';

      if (!arg) {
        return {
          handledLocally: true,
          directReply: `**Contexto temporal actual**\n\n- Fecha y hora local: ${nowStr}\n- Zona horaria: ${Intl.DateTimeFormat().resolvedOptions().timeZone}\n\n**Notas activas:**\n${notesSummary}`,
          meta: {
            pluginId: plugin.id,
            pluginName: plugin.name,
            command: plugin.command,
            summary: nowStr,
          },
        };
      }

      return {
        handledLocally: false,
        augmentedPrompt: `Contexto actual del usuario:\n- Fecha y hora: ${nowStr}\n- Zona horaria: ${Intl.DateTimeFormat().resolvedOptions().timeZone}\n- Notas guardadas:\n${notesSummary}\n\nConsulta del usuario: ${arg}`,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: 'Contexto temporal inyectado',
        },
      };
    }
  }

  // Prompt template plugin
  if (plugin.executionType === 'prompt') {
    const template = plugin.promptTemplate || '{{input}}';
    const promptBody = template
      .replace(/\{\{input\}\}/g, arg || '(sin contenido adicional)')
      .replace(/\{\{date\}\}/g, nowStr)
      .replace(
        /\{\{notes\}\}/g,
        notes.map((n) => `${n.done ? '[x]' : '[ ]'} ${n.text}`).join('; ') || 'Ninguna'
      );

    return {
      handledLocally: false,
      augmentedPrompt: promptBody,
      meta: {
        pluginId: plugin.id,
        pluginName: plugin.name,
        command: plugin.command,
        summary: `Plantilla aplicada (${arg ? `${arg.slice(0, 32)}...` : 'sin argumentos'})`,
      },
    };
  }

  // Custom Webhook plugin
  if (plugin.executionType === 'webhook' && plugin.webhookUrl) {
    const method = plugin.webhookMethod || 'POST';
    const targetUrl = plugin.webhookUrl.replace(/\{\{input\}\}/g, encodeURIComponent(arg));
    const resp = await fetch('/api/plugins/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: targetUrl,
        method,
        body: method === 'POST' ? { input: arg, timestamp: new Date().toISOString() } : undefined,
      }),
    });
    const data = (await resp.json()) as {
      ok: boolean;
      status?: number;
      latencyMs?: number;
      body?: string;
      error?: string;
    };

    if (!data.ok && !data.body) {
      return {
        handledLocally: true,
        directReply: `Error en webhook **${plugin.name}**: ${data.error || 'Fallo de red'}`,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: 'Webhook fallido',
        },
      };
    }

    return {
      handledLocally: false,
      augmentedPrompt: `El plugin externo "${plugin.name}" (${method} ${targetUrl}) respondió con HTTP ${data.status} en ${data.latencyMs} ms:\n\`\`\`\n${(data.body || '').slice(0, 3500)}\n\`\`\`\n\nInterpreta y responde al usuario considerando su entrada original: "${arg || 'consulta directa'}".`,
      meta: {
        pluginId: plugin.id,
        pluginName: plugin.name,
        command: plugin.command,
        summary: `Webhook HTTP ${data.status} · ${data.latencyMs} ms`,
        rawOutput: data.body,
      },
    };
  }

  // Custom JS Transform plugin
  if (plugin.executionType === 'transform' && plugin.transformExpression) {
    try {
      const fn = new Function('input', `"use strict"; return (${plugin.transformExpression});`);
      const out = String(fn(arg));
      return {
        handledLocally: true,
        directReply: `**${plugin.name}**\n\n\`\`\`\n${out}\n\`\`\``,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: 'Transformación local ejecutada',
          rawOutput: out,
        },
      };
    } catch (err) {
      return {
        handledLocally: true,
        directReply: `Error en la función del plugin **${plugin.name}**: ${err instanceof Error ? err.message : 'Error'}`,
        meta: {
          pluginId: plugin.id,
          pluginName: plugin.name,
          command: plugin.command,
          summary: 'Error de ejecución',
        },
      };
    }
  }

  return null;
}
