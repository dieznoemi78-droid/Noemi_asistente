import {
  AccentPreset,
  AssistantNote,
  ConnectionProfile,
  Conversation,
  PersonalizationConfig,
  PluginDefinition,
  VoiceConfig,
} from '../types/assistant';

const KEYS = {
  connections: 'agora.connections.v1',
  activeConnectionId: 'agora.activeConnectionId.v1',
  conversations: 'agora.conversations.v1',
  activeConversationId: 'agora.activeConversationId.v1',
  plugins: 'agora.plugins.v1',
  notes: 'agora.notes.v1',
  personalization: 'agora.personalization.v1',
  voice: 'agora.voice.v1',
};

export const ACCENT_TOKENS: Record<
  AccentPreset,
  {
    label: string;
    primary: string;
    secondary: string;
    hover: string;
    softLight: string;
    softDark: string;
  }
> = {
  indigo: {
    label: 'Aurora Índigo',
    primary: '#4f46e5',
    secondary: '#06b6d4',
    hover: '#4338ca',
    softLight: 'rgba(79, 70, 229, 0.11)',
    softDark: 'rgba(99, 102, 241, 0.2)',
  },
  emerald: {
    label: 'Selva Esmeralda',
    primary: '#059669',
    secondary: '#0ea5e9',
    hover: '#047857',
    softLight: 'rgba(5, 150, 105, 0.11)',
    softDark: 'rgba(16, 185, 129, 0.2)',
  },
  amber: {
    label: 'Solsticio Ámbar',
    primary: '#d97706',
    secondary: '#f43f5e',
    hover: '#b45309',
    softLight: 'rgba(217, 119, 6, 0.11)',
    softDark: 'rgba(245, 158, 11, 0.2)',
  },
  rose: {
    label: 'Coral Estudio',
    primary: '#e11d48',
    secondary: '#f59e0b',
    hover: '#be123c',
    softLight: 'rgba(225, 29, 72, 0.11)',
    softDark: 'rgba(244, 63, 94, 0.2)',
  },
  violet: {
    label: 'Orquídea Violeta',
    primary: '#7c3aed',
    secondary: '#ec4899',
    hover: '#6d28d9',
    softLight: 'rgba(124, 58, 237, 0.11)',
    softDark: 'rgba(139, 92, 246, 0.2)',
  },
  cyan: {
    label: 'Océano Turquesa',
    primary: '#0284c7',
    secondary: '#10b981',
    hover: '#0369a1',
    softLight: 'rgba(2, 132, 199, 0.11)',
    softDark: 'rgba(14, 165, 233, 0.2)',
  },
};

export const DEFAULT_CONNECTIONS: ConnectionProfile[] = [
  {
    id: 'conn-builtin',
    name: 'Asistente Integrado',
    provider: 'builtin',
    baseUrl: '/api/chat/builtin',
    apiKey: '',
    model: 'gemini-4-hydrogen',
    transportMode: 'proxy',
    temperature: 0.7,
    maxTokens: 2048,
    systemPrompt:
      'Responde siempre en español claro y preciso, estructurando explicaciones técnicas cuando haga falta y aprovechando el contexto de plugins si se proporciona.',
    customHeaders: {},
    discoveredModels: ['gemini-4-hydrogen'],
    lastStatus: 'ok',
  },
  {
    id: 'conn-ollama',
    name: 'Ollama Local / Túnel',
    provider: 'ollama',
    baseUrl: 'http://localhost:11434',
    apiKey: '',
    model: 'llama3.2',
    transportMode: 'direct',
    temperature: 0.7,
    maxTokens: 2048,
    systemPrompt:
      'Eres un asistente técnico local ejecutándose en Ollama. Sé conciso, directo y útil.',
    customHeaders: {},
    discoveredModels: ['llama3.2', 'qwen2.5-coder', 'mistral', 'hermes3'],
    lastStatus: 'untested',
  },
  {
    id: 'conn-hermes',
    name: 'Hermes (API Externa)',
    provider: 'hermes',
    baseUrl: 'https://api.example.com/v1',
    apiKey: '',
    model: 'Hermes-3-Llama-3.1-70B',
    transportMode: 'proxy',
    temperature: 0.65,
    maxTokens: 4096,
    systemPrompt:
      'Actúas como Hermes, un asistente de razonamiento avanzado y ejecución estructurada. Responde en español.',
    customHeaders: {},
    discoveredModels: [
      'Hermes-3-Llama-3.1-70B',
      'Hermes-3-Llama-3.1-8B',
      'NousResearch/Hermes-2-Pro-Mistral-7B',
    ],
    lastStatus: 'untested',
  },
];

export const DEFAULT_PLUGINS: PluginDefinition[] = [
  {
    id: 'plugin-calc',
    name: 'Calculadora Científica',
    command: '/calc',
    description: 'Evalúa expresiones matemáticas, porcentajes, potencias y trigonometría al instante sin consumir tokens.',
    category: 'Utilidades',
    enabled: true,
    isCustom: false,
    executionType: 'builtin',
    usageCount: 0,
  },
  {
    id: 'plugin-notes',
    name: 'Notas y Tareas',
    command: '/nota',
    description: 'Guarda notas o tareas rápidas (`/nota comprar café`, `/nota listar`, `/nota completar 1`) e inyéctalas en el contexto.',
    category: 'Productividad',
    enabled: true,
    isCustom: false,
    executionType: 'builtin',
    usageCount: 0,
  },
  {
    id: 'plugin-fetch',
    name: 'Inspector HTTP / API',
    command: '/fetch',
    description: 'Consulta cualquier endpoint REST público o webhook (`/fetch https://api.github.com/zen`) y analiza la respuesta con el modelo.',
    category: 'Webhooks',
    enabled: true,
    isCustom: false,
    executionType: 'builtin',
    usageCount: 0,
  },
  {
    id: 'plugin-code',
    name: 'Auditor de Código',
    command: '/codigo',
    description: 'Analiza fragmentos de código buscando errores, mejoras de rendimiento y tipado limpio.',
    category: 'Desarrollo',
    enabled: true,
    isCustom: false,
    executionType: 'prompt',
    promptTemplate:
      'Actúa como revisor senior de arquitectura y seguridad. Analiza el siguiente código o problema, señala posibles bugs, riesgos de rendimiento y propón una versión refactorizada clara:\n\n{{input}}',
    usageCount: 0,
  },
  {
    id: 'plugin-summary',
    name: 'Síntesis Ejecutiva',
    command: '/resumir',
    description: 'Resume textos largos, actas o logs en puntos clave accionables y decisiones concretas.',
    category: 'Productividad',
    enabled: true,
    isCustom: false,
    executionType: 'prompt',
    promptTemplate:
      'Resume el siguiente contenido en formato ejecutivo: 1) Idea central en una frase, 2) Puntos clave (máximo 5 viñetas), 3) Próximas acciones recomendadas.\n\nContenido:\n{{input}}',
    usageCount: 0,
  },
  {
    id: 'plugin-time',
    name: 'Contexto Temporal',
    command: '/ahora',
    description: 'Inserta fecha, hora local, zona horaria y tus notas activas en la consulta del asistente.',
    category: 'Utilidades',
    enabled: true,
    isCustom: false,
    executionType: 'builtin',
    usageCount: 0,
  },
];

export const DEFAULT_PERSONALIZATION: PersonalizationConfig = {
  theme: 'dark',
  accent: 'indigo',
  ambientBackdrop: true,
  density: 'comfortable',
  messageStyle: 'bubbles',
  fontSize: 'base',
  assistantName: 'Ágora',
  globalSystemPrompt:
    'Eres Ágora, un asistente virtual preciso, claro y personalizable. Responde en español salvo que el usuario indique otro idioma.',
  showTimestamps: true,
  sendOnEnter: true,
};

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  language: 'es-ES',
  autoSendOnSilence: true,
  autoSpeakResponses: false,
  speechRate: 1.0,
  speechPitch: 1.0,
  preferredVoiceName: '',
  wakeCommandsEnabled: true,
};

export function createNewConversation(connectionId: string, title = 'Nueva conversación'): Conversation {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    connectionId,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export const storage = {
  getConnections: (): ConnectionProfile[] => safeRead(KEYS.connections, DEFAULT_CONNECTIONS),
  saveConnections: (data: ConnectionProfile[]) => safeWrite(KEYS.connections, data),

  getActiveConnectionId: (): string => safeRead(KEYS.activeConnectionId, DEFAULT_CONNECTIONS[0].id),
  saveActiveConnectionId: (id: string) => safeWrite(KEYS.activeConnectionId, id),

  getConversations: (): Conversation[] => {
    const loaded = safeRead<Conversation[]>(KEYS.conversations, []);
    if (loaded.length > 0) return loaded;
    const starter = createNewConversation(DEFAULT_CONNECTIONS[0].id, 'Conversación inicial');
    return [starter];
  },
  saveConversations: (data: Conversation[]) => safeWrite(KEYS.conversations, data),

  getActiveConversationId: (): string => safeRead(KEYS.activeConversationId, ''),
  saveActiveConversationId: (id: string) => safeWrite(KEYS.activeConversationId, id),

  getPlugins: (): PluginDefinition[] => safeRead(KEYS.plugins, DEFAULT_PLUGINS),
  savePlugins: (data: PluginDefinition[]) => safeWrite(KEYS.plugins, data),

  getNotes: (): AssistantNote[] => safeRead(KEYS.notes, []),
  saveNotes: (data: AssistantNote[]) => safeWrite(KEYS.notes, data),

  getPersonalization: (): PersonalizationConfig => ({
    ...DEFAULT_PERSONALIZATION,
    ...safeRead<Partial<PersonalizationConfig>>(KEYS.personalization, {}),
  }),
  savePersonalization: (data: PersonalizationConfig) => safeWrite(KEYS.personalization, data),

  getVoiceConfig: (): VoiceConfig => ({
    ...DEFAULT_VOICE_CONFIG,
    ...safeRead<Partial<VoiceConfig>>(KEYS.voice, {}),
  }),
  saveVoiceConfig: (data: VoiceConfig) => safeWrite(KEYS.voice, data),
};
