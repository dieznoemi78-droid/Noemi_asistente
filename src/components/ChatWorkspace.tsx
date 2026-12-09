import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  AudioWaveform,
  Calculator,
  Check,
  Clock,
  Code2,
  Copy,
  Globe,
  HelpCircle,
  Mic,
  MicOff,
  NotebookPen,
  Paperclip,
  Plug,
  RotateCcw,
  Square,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  ConnectionProfile,
  Conversation,
  PersonalizationConfig,
  PluginDefinition,
  PluginInvocationMeta,
  VoiceConfig,
} from '../types/assistant';
import { MarkdownRenderer } from './MarkdownRenderer';
import { AssistantOrb, VisualVoiceStage } from './AssistantOrb';
import {
  AgoraEmblem,
  WELCOME_PRISM_IMG,
  VisualImageFrame,
  getProviderVisualStyle,
} from './VisualAssets';

interface ChatWorkspaceProps {
  conversation: Conversation;
  activeConnection: ConnectionProfile;
  connections: ConnectionProfile[];
  plugins: PluginDefinition[];
  personalization: PersonalizationConfig;
  voiceConfig: VoiceConfig;
  isStreaming: boolean;
  isListening: boolean;
  interimText: string;
  voiceError: string | null;
  audioLevel: number;
  speakingMessageId: string | null;
  speechRecognitionSupported: boolean;
  onSendMessage: (text: string, viaVoice?: boolean) => void;
  onStopStreaming: () => void;
  onRegenerateLast: () => void;
  onSelectConnection: (connectionId: string) => void;
  onToggleListening: () => void;
  onSpeakMessage: (text: string, messageId: string) => void;
  onStopSpeaking: () => void;
  onQuickVoiceAction: (phrase: string) => void;
  onOpenControlPanel: () => void;
  onOpenPlugins: () => void;
}

const STARTER_PROMPTS = [
  {
    title: 'Auditoría técnica',
    prompt: '/codigo Función async en TypeScript que reintenta peticiones fetch con backoff exponencial',
    hint: 'Plugin /codigo',
    icon: Code2,
    tileClass: 'from-indigo-500 to-cyan-500',
    hoverBorder: 'hover:border-indigo-400/70 dark:hover:border-indigo-500/60',
  },
  {
    title: 'Notas y contexto',
    prompt: '/nota Revisar configuración del servidor Ollama y modelos Hermes',
    hint: 'Plugin /nota',
    icon: NotebookPen,
    tileClass: 'from-emerald-500 to-teal-500',
    hoverBorder: 'hover:border-emerald-400/70 dark:hover:border-emerald-500/60',
  },
  {
    title: 'Cálculo instantáneo',
    prompt: '/calc (1480 * 1.21) - 180',
    hint: 'Plugin /calc',
    icon: Calculator,
    tileClass: 'from-amber-500 to-orange-500',
    hoverBorder: 'hover:border-amber-400/70 dark:hover:border-amber-500/60',
  },
  {
    title: 'Inspector HTTP en vivo',
    prompt: '/fetch https://api.github.com/zen Explica el significado de esta frase',
    hint: 'Plugin /fetch',
    icon: Globe,
    tileClass: 'from-rose-500 to-pink-500',
    hoverBorder: 'hover:border-rose-400/70 dark:hover:border-rose-500/60',
  },
];

const VOICE_COMMANDS_GUIDE = [
  { phrase: '«Modo oscuro» / «Modo claro»', effect: 'Cambia el tema visual al instante' },
  { phrase: '«Nueva conversación» / «Limpiar chat»', effect: 'Inicia un hilo nuevo' },
  { phrase: '«Cambiar a Ollama» / «Cambiar a Hermes»', effect: 'Alterna el motor activo' },
  { phrase: '«Abrir conexiones» / «Abrir plugins»', effect: 'Navega al panel o plugins' },
  { phrase: '«Activar voz» / «Silenciar voz»', effect: 'Controla la lectura de respuestas' },
];

const SPECTRUM_BAR_COLORS = [
  'bg-indigo-500',
  'bg-blue-500',
  'bg-cyan-500',
  'bg-teal-500',
  'bg-emerald-500',
  'bg-lime-500',
  'bg-amber-500',
  'bg-orange-500',
  'bg-rose-500',
  'bg-pink-500',
  'bg-fuchsia-500',
  'bg-violet-500',
];

function PluginVisualCard({ meta }: { meta: PluginInvocationMeta }) {
  const isCalc = meta.command === '/calc';
  const isFetch = meta.command === '/fetch';
  const isNote = meta.command === '/nota';
  const isTime = meta.command === '/ahora';

  const gradient = isCalc
    ? 'from-amber-500/15 via-orange-500/10 to-transparent border-amber-300/60 dark:border-amber-700/50'
    : isFetch
      ? 'from-rose-500/15 via-pink-500/10 to-transparent border-rose-300/60 dark:border-rose-700/50'
      : isNote
        ? 'from-emerald-500/15 via-teal-500/10 to-transparent border-emerald-300/60 dark:border-emerald-700/50'
        : isTime
          ? 'from-cyan-500/15 via-blue-500/10 to-transparent border-cyan-300/60 dark:border-cyan-700/50'
          : 'from-indigo-500/15 via-violet-500/10 to-transparent border-indigo-300/60 dark:border-indigo-700/50';

  const Icon = isCalc
    ? Calculator
    : isFetch
      ? Globe
      : isNote
        ? NotebookPen
        : isTime
          ? Clock
          : Plug;

  return (
    <div
      className={`mb-3 p-3 rounded-xl border bg-gradient-to-r ${gradient} flex items-center justify-between gap-3`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-8 h-8 rounded-lg bg-white/80 dark:bg-slate-900/80 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0 shadow-xs">
          <Icon className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {meta.pluginName} · <span className="font-mono">{meta.command}</span>
          </div>
          <div className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
            {meta.summary}
          </div>
        </div>
      </div>
      {isCalc && meta.rawOutput && (
        <div className="font-display text-lg font-bold tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
          {meta.rawOutput}
        </div>
      )}
    </div>
  );
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  conversation,
  activeConnection,
  connections,
  plugins,
  personalization,
  isStreaming,
  isListening,
  interimText,
  voiceError,
  audioLevel,
  speakingMessageId,
  speechRecognitionSupported,
  onSendMessage,
  onStopStreaming,
  onRegenerateLast,
  onSelectConnection,
  onToggleListening,
  onSpeakMessage,
  onStopSpeaking,
  onQuickVoiceAction,
  onOpenControlPanel,
  onOpenPlugins,
}) => {
  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState<{ name: string; content: string } | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showVoiceGuide, setShowVoiceGuide] = useState(false);
  const [voiceStageOpen, setVoiceStageOpen] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledPlugins = useMemo(() => plugins.filter((p) => p.enabled), [plugins]);

  const slashSuggestions = useMemo(() => {
    const trimmed = input.trimStart();
    if (!trimmed.startsWith('/') || trimmed.includes(' ')) return [];
    const query = trimmed.toLowerCase();
    return enabledPlugins.filter(
      (p) =>
        p.command.toLowerCase().startsWith(query) ||
        p.name.toLowerCase().includes(query.slice(1))
    );
  }, [enabledPlugins, input]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashSuggestions.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    const trimmed = input.trim();
    if (!trimmed && !attachedFile) return;

    let finalPayload = trimmed;
    if (attachedFile) {
      const fileBlock = `[Archivo adjunto: ${attachedFile.name}]\n\`\`\`\n${attachedFile.content.slice(0, 8000)}\n\`\`\``;
      finalPayload = trimmed ? `${trimmed}\n\n${fileBlock}` : fileBlock;
    }

    onSendMessage(finalPayload, false);
    setInput('');
    setAttachedFile(null);
  };

  const applySlashCommand = (cmd: string) => {
    setInput(`${cmd} `);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((prev) => (prev + 1) % slashSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((prev) => (prev - 1 + slashSuggestions.length) % slashSuggestions.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        applySlashCommand(slashSuggestions[slashIndex].command);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && personalization.sendOnEnter) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachedFile({ name: file.name, content: reader.result });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const densitySpacing =
    personalization.density === 'compact'
      ? 'space-y-3'
      : personalization.density === 'editorial'
        ? 'space-y-7'
        : 'space-y-5';

  const featuredConnections = useMemo(() => connections.slice(0, 3), [connections]);

  const lastAssistantReply = useMemo(() => {
    const found = [...conversation.messages]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.isError);
    return found?.content || '';
  }, [conversation.messages]);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Immersive Visual Voice Stage Modal */}
      <AnimatePresence>
        {voiceStageOpen && (
          <VisualVoiceStage
            assistantName={personalization.assistantName}
            engineLabel={`${activeConnection.name} · ${activeConnection.model}`}
            isListening={isListening}
            isStreaming={isStreaming}
            isSpeaking={Boolean(speakingMessageId)}
            interimText={interimText}
            lastAssistantReply={lastAssistantReply}
            audioLevel={audioLevel}
            onToggleListening={onToggleListening}
            onStopSpeaking={onStopSpeaking}
            onQuickVoiceAction={onQuickVoiceAction}
            onClose={() => setVoiceStageOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Scrollable Message Viewport */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-8 py-4 sm:py-6">
        <div className="max-w-3xl mx-auto">
          {conversation.messages.length === 0 ? (
            <div className="py-1 sm:py-6 space-y-5 sm:space-y-6">
              {/* Chromatic Hero Stage with Interactive AssistantOrb */}
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 min-h-[205px] sm:min-h-[235px] flex items-center">
                <VisualImageFrame
                  src={WELCOME_PRISM_IMG}
                  alt="Prisma óptico multicolor de Ágora"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
                  fallbackGradient="from-indigo-600 via-cyan-600 to-amber-500"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/35"
                  aria-hidden="true"
                />
                <div className="relative z-10 w-full p-4 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                  <div className="max-w-lg space-y-2.5 sm:space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs text-slate-300 min-w-0 truncate">
                        {personalization.assistantName} · {activeConnection.name} ·{' '}
                        <span className="font-mono text-cyan-300">{activeConnection.model}</span>
                      </div>
                      <div className="sm:hidden shrink-0">
                        <AssistantOrb
                          size="sm"
                          isListening={isListening}
                          isStreaming={isStreaming}
                          isSpeaking={Boolean(speakingMessageId)}
                          audioLevel={audioLevel}
                        />
                      </div>
                    </div>
                    <h2 className="font-display text-xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
                      ¿En qué trabajamos hoy?
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                      Alterna entre Ollama, Hermes o el motor integrado, activa el escenario visual de voz o lanza plugins con{' '}
                      <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-white/15 text-white">
                        /comando
                      </code>
                      .
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVoiceStageOpen(true)}
                        className="chromatic-btn inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                      >
                        <AudioWaveform className="w-3.5 h-3.5" />
                        <span>Escenario visual de voz</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenPlugins}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plug className="w-3.5 h-3.5" />
                        <span>Explorar plugins</span>
                      </button>
                    </div>
                  </div>

                  <div className="hidden sm:flex flex-col items-center gap-2 shrink-0 pr-2">
                    <AssistantOrb
                      size="md"
                      isListening={isListening}
                      isStreaming={isStreaming}
                      isSpeaking={Boolean(speakingMessageId)}
                      audioLevel={audioLevel}
                    />
                  </div>
                </div>
              </div>

              {/* Visual Engine Selector Cards */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Motores disponibles</span>
                  <button
                    type="button"
                    onClick={onOpenControlPanel}
                    className="font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    Configurar endpoints
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {featuredConnections.map((conn) => {
                    const style = getProviderVisualStyle(conn.provider);
                    const isSelected = conn.id === activeConnection.id;
                    return (
                      <motion.button
                        key={conn.id}
                        type="button"
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.15 }}
                        onClick={() => onSelectConnection(conn.id)}
                        className={`group text-left rounded-xl overflow-hidden border transition-colors cursor-pointer bg-white dark:bg-[#121826] ${
                          isSelected
                            ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="h-20 sm:h-24 relative overflow-hidden bg-slate-900">
                          <VisualImageFrame
                            src={style.image}
                            alt={conn.name}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                            fallbackGradient={style.gradient}
                            fallbackIcon={style.icon}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-white font-medium">
                            <span>{style.label}</span>
                            {isSelected && <span className="text-cyan-300">Activo</span>}
                          </div>
                        </div>
                        <div className="p-3">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {conn.name}
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {conn.model}
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {activeConnection.provider !== 'builtin' && activeConnection.lastStatus !== 'ok' && (
                <div className="p-4 rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm text-amber-900 dark:text-amber-200">
                    <span className="font-medium">Conexión externa sin verificar:</span>{' '}
                    {activeConnection.name} ({activeConnection.baseUrl}). Verifica tu endpoint antes de chatear.
                  </div>
                  <button
                    type="button"
                    onClick={onOpenControlPanel}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-amber-900 text-white dark:bg-amber-400 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Probar conexión
                  </button>
                </div>
              )}

              {/* Colorful Starter Prompt Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <motion.button
                      key={item.title}
                      type="button"
                      whileHover={{ y: -2 }}
                      transition={{ duration: 0.15 }}
                      onClick={() => {
                        setInput(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      className={`text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] ${item.hoverBorder} transition-colors cursor-pointer group flex items-start gap-3.5`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${item.tileClass} text-white flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
                            {item.hint}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 font-mono">
                          {item.prompt}
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={densitySpacing}>
              {conversation.messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastAssistant = !isUser && idx === conversation.messages.length - 1;
                const isCurrentlyStreamingMsg = isLastAssistant && isStreaming;
                const timeLabel = new Date(msg.createdAt).toLocaleTimeString('es-ES', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const providerStyle = getProviderVisualStyle(msg.provider);

                const containerClass =
                  personalization.messageStyle === 'document'
                    ? 'py-3 border-b border-slate-200/70 dark:border-slate-800/70'
                    : isUser
                      ? 'ml-auto max-w-[92%] sm:max-w-[80%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 border border-[var(--accent-primary)]/25 bg-[var(--accent-soft)] text-slate-900 dark:text-slate-100'
                      : 'rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#121826] text-slate-800 dark:text-slate-100';

                return (
                  <motion.article
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className="group"
                  >
                    <div className={containerClass}>
                      {/* Live Streaming Chromatic Gradient Strip */}
                      {isCurrentlyStreamingMsg && personalization.messageStyle === 'bubbles' && (
                        <div
                          className="h-0.5 w-full"
                          style={{
                            backgroundImage:
                              'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary), #10b981, #f59e0b, #f43f5e)',
                          }}
                        />
                      )}

                      <div className={personalization.messageStyle === 'bubbles' && !isUser ? 'px-3.5 sm:px-4 py-3 sm:py-3.5' : ''}>
                        {/* Avatar + Unboxed Metadata Header */}
                        <div className="flex items-start sm:items-center justify-between gap-2 sm:gap-3 mb-2.5 text-xs text-slate-500 dark:text-slate-400">
                          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0">
                            {isUser ? (
                              <span
                                className="w-6 h-6 rounded-lg chromatic-btn flex items-center justify-center shrink-0"
                                aria-hidden="true"
                              >
                                <User className="w-3.5 h-3.5" />
                              </span>
                            ) : msg.provider && msg.provider !== 'builtin' ? (
                              <span
                                className={`w-6 h-6 rounded-lg bg-gradient-to-br ${providerStyle.gradient} text-white flex items-center justify-center shrink-0`}
                                aria-hidden="true"
                              >
                                {providerStyle.icon}
                              </span>
                            ) : (
                              <AgoraEmblem className="w-6 h-6 shrink-0" />
                            )}

                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {isUser ? 'Tú' : personalization.assistantName}
                            </span>
                            {!isUser && msg.provider && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className={`font-medium ${providerStyle.accentText}`}>
                                  {providerStyle.label}
                                </span>
                              </>
                            )}
                            {!isUser && msg.model && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{msg.model}</span>
                              </>
                            )}
                            {typeof msg.latencyMs === 'number' && msg.latencyMs > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{msg.latencyMs} ms</span>
                              </>
                            )}
                            {msg.viaVoice && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Voz</span>
                              </>
                            )}
                            {msg.pluginMeta && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[var(--accent-primary)]">
                                  {msg.pluginMeta.command}
                                </span>
                              </>
                            )}
                            {personalization.showTimestamps && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{timeLabel}</span>
                              </>
                            )}
                          </div>

                          {/* Message actions */}
                          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => copyMessage(msg)}
                              title="Copiar mensaje"
                              className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400 cursor-pointer"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {!isUser && (
                              <button
                                type="button"
                                onClick={() =>
                                  speakingMessageId === msg.id
                                    ? onStopSpeaking()
                                    : onSpeakMessage(msg.content, msg.id)
                                }
                                title={
                                  speakingMessageId === msg.id ? 'Detener lectura' : 'Leer en voz alta'
                                }
                                className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400 cursor-pointer"
                              >
                                {speakingMessageId === msg.id ? (
                                  <VolumeX className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            {isLastAssistant && !isStreaming && (
                              <button
                                type="button"
                                onClick={onRegenerateLast}
                                title="Regenerar respuesta"
                                className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Rich Plugin Visual Card */}
                        {!isUser && msg.pluginMeta && <PluginVisualCard meta={msg.pluginMeta} />}

                        {msg.isError ? (
                          <div className="text-sm text-rose-600 dark:text-rose-400 leading-relaxed">
                            {msg.content}
                          </div>
                        ) : msg.content ? (
                          <MarkdownRenderer content={msg.content} fontSize={personalization.fontSize} />
                        ) : (
                          <div className="flex items-center gap-3 text-sm text-slate-400 dark:text-slate-500">
                            <AssistantOrb size="sm" isStreaming />
                            <span>Generando respuesta...</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Composer Footer */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B0F17]/90 backdrop-blur-md px-3 sm:px-8 py-2.5 sm:py-3.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto relative">
          {/* Slash-Command Plugin Autocomplete */}
          {slashSuggestions.length > 0 && (
            <div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] shadow-lg overflow-hidden z-20">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Plugins activos</span>
                <button
                  type="button"
                  onClick={onOpenPlugins}
                  className="hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  Gestionar plugins
                </button>
              </div>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                {slashSuggestions.map((plugin, i) => (
                  <button
                    key={plugin.id}
                    type="button"
                    onClick={() => applySlashCommand(plugin.command)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      i === slashIndex
                        ? 'bg-slate-100 dark:bg-slate-800/80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono font-medium text-[var(--accent-primary)]">
                          {plugin.command}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {plugin.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {plugin.description}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 hidden sm:inline">
                      {plugin.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Voice Commands Guide Popover */}
          {showVoiceGuide && (
            <div className="mb-2.5 p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Comandos de voz disponibles (
                  {speechRecognitionSupported ? 'Listo' : 'No compatible en este navegador'})
                </span>
                <button
                  type="button"
                  onClick={() => setShowVoiceGuide(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {VOICE_COMMANDS_GUIDE.map((c) => (
                  <div key={c.phrase} className="flex flex-col py-1">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{c.phrase}</span>
                    <span className="text-slate-500 dark:text-slate-400">{c.effect}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Multi-color Voice Spectrum Listening Bar */}
          {isListening && (
            <div className="mb-2.5 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-indigo-300/60 dark:border-indigo-700/60 bg-gradient-to-r from-indigo-500/10 via-cyan-500/10 to-rose-500/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                <div className="flex items-end gap-0.5 sm:gap-1 h-5 shrink-0" aria-hidden="true">
                  {SPECTRUM_BAR_COLORS.map((colorClass, idx) => {
                    const waveFactor = 0.45 + Math.sin(idx * 0.85) * 0.35;
                    const barHeight = Math.max(4, Math.round((audioLevel || 0.28) * 20 * waveFactor));
                    return (
                      <span
                        key={idx}
                        className={`w-1 rounded-full ${colorClass} transition-transform duration-75`}
                        style={{ height: `${barHeight}px` }}
                      />
                    );
                  })}
                </div>
                <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                  {interimText || 'Escuchando... habla ahora o di un comando'}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleListening}
                className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Detener
              </button>
            </div>
          )}

          {voiceError && (
            <div className="mb-2 text-xs text-rose-600 dark:text-rose-400">{voiceError}</div>
          )}

          {attachedFile && (
            <div className="mb-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300 truncate">
                Adjunto: <span className="font-mono">{attachedFile.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ml-3 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Quitar
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] focus-within:border-[var(--accent-primary)] transition-colors shadow-xs"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Escribe a ${personalization.assistantName} o usa / para plugins...`}
              className="w-full resize-none bg-transparent px-3.5 sm:px-4 pt-3 pb-1.5 text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 px-2 sm:px-3 pb-2 pt-1">
              <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.json,.csv,.ts,.tsx,.js,.py,.log,.yaml,.yml"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Adjuntar archivo de texto o código"
                  className="min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInput((prev) => (prev.startsWith('/') ? prev : `/${prev}`));
                    textareaRef.current?.focus();
                  }}
                  title="Insertar comando de plugin"
                  className="min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                >
                  <Plug className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleListening}
                  title={isListening ? 'Detener dictado de voz' : 'Dictar o dar comando de voz'}
                  className={`min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    isListening
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-amber-500/10'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceStageOpen(true)}
                  title="Abrir escenario visual de voz"
                  className="min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-400 hover:bg-violet-500/10 transition-colors cursor-pointer"
                >
                  <AudioWaveform className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowVoiceGuide((prev) => !prev)}
                  title="Ver comandos de voz"
                  className="min-w-[38px] min-h-[38px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-400 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[38px] py-2 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Detener</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim() && !attachedFile}
                    className="chromatic-btn inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[38px] py-2 rounded-lg text-xs font-medium disabled:opacity-40 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>Enviar</span>
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
