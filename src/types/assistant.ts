export type ProviderType = 'builtin' | 'ollama' | 'hermes';

export type TransportMode = 'proxy' | 'direct';

export type AppView = 'chat' | 'control' | 'plugins' | 'settings';

export type AccentPreset = 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet' | 'cyan';

export type MessageDensity = 'compact' | 'comfortable' | 'editorial';

export type MessageStyle = 'bubbles' | 'document';

export interface ConnectionProfile {
  id: string;
  name: string;
  provider: ProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  transportMode: TransportMode;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  customHeaders: Record<string, string>;
  discoveredModels: string[];
  lastTestedAt?: string;
  lastLatencyMs?: number;
  lastStatus?: 'ok' | 'error' | 'untested';
  lastError?: string;
}

export interface PluginInvocationMeta {
  pluginId: string;
  pluginName: string;
  command: string;
  summary: string;
  rawOutput?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  provider?: ProviderType;
  model?: string;
  latencyMs?: number;
  viaVoice?: boolean;
  pluginMeta?: PluginInvocationMeta;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  connectionId: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type PluginExecutionType = 'builtin' | 'prompt' | 'webhook' | 'transform';

export interface PluginDefinition {
  id: string;
  name: string;
  command: string;
  description: string;
  category: 'Utilidades' | 'Productividad' | 'Desarrollo' | 'Webhooks' | 'Personalizado';
  enabled: boolean;
  isCustom: boolean;
  executionType: PluginExecutionType;
  promptTemplate?: string;
  webhookUrl?: string;
  webhookMethod?: 'GET' | 'POST';
  transformExpression?: string;
  usageCount: number;
  lastUsedAt?: string;
}

export interface AssistantNote {
  id: string;
  text: string;
  kind: 'nota' | 'tarea';
  done: boolean;
  createdAt: string;
}

export interface PersonalizationConfig {
  theme: 'dark' | 'light';
  accent: AccentPreset;
  ambientBackdrop: boolean;
  density: MessageDensity;
  messageStyle: MessageStyle;
  fontSize: 'sm' | 'base' | 'lg';
  assistantName: string;
  globalSystemPrompt: string;
  showTimestamps: boolean;
  sendOnEnter: boolean;
}

export interface VoiceConfig {
  language: string;
  autoSendOnSilence: boolean;
  autoSpeakResponses: boolean;
  speechRate: number;
  speechPitch: number;
  preferredVoiceName: string;
  wakeCommandsEnabled: boolean;
}
