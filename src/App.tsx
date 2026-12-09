import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  SlidersHorizontal,
  Plug,
  Palette,
  Plus,
  Menu,
  X,
  Moon,
  Sun,
  Pin,
  Trash2,
  Search,
} from 'lucide-react';
import {
  AppView,
  AssistantNote,
  ChatMessage,
  ConnectionProfile,
  Conversation,
  PersonalizationConfig,
  PluginDefinition,
  VoiceConfig,
} from './types/assistant';
import {
  ACCENT_TOKENS,
  createNewConversation,
  storage,
} from './lib/storage';
import { PluginRunOutcome, runPluginCommand } from './lib/plugins';
import { streamAssistantChat } from './lib/chatClient';
import {
  matchSpanishVoiceCommand,
  useVoiceAssistant,
  VoiceCommandAction,
} from './hooks/useVoiceAssistant';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ControlPanel } from './components/ControlPanel';
import { PluginManager } from './components/PluginManager';
import { PersonalizationPanel } from './components/PersonalizationPanel';
import { AgoraEmblem } from './components/VisualAssets';

export default function App() {
  const [connections, setConnections] = useState<ConnectionProfile[]>(() => storage.getConnections());
  const [activeConnectionId, setActiveConnectionId] = useState<string>(() => {
    const saved = storage.getActiveConnectionId();
    const list = storage.getConnections();
    return list.some((c) => c.id === saved) ? saved : list[0].id;
  });

  const [conversations, setConversations] = useState<Conversation[]>(() => storage.getConversations());
  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    const saved = storage.getActiveConversationId();
    const list = storage.getConversations();
    return list.some((c) => c.id === saved) ? saved : list[0].id;
  });

  const [plugins, setPlugins] = useState<PluginDefinition[]>(() => storage.getPlugins());
  const [notes, setNotes] = useState<AssistantNote[]>(() => storage.getNotes());
  const [personalization, setPersonalization] = useState<PersonalizationConfig>(() =>
    storage.getPersonalization()
  );
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig>(() => storage.getVoiceConfig());

  const [activeView, setActiveView] = useState<AppView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync persistence
  useEffect(() => storage.saveConnections(connections), [connections]);
  useEffect(() => storage.saveActiveConnectionId(activeConnectionId), [activeConnectionId]);
  useEffect(() => storage.saveConversations(conversations), [conversations]);
  useEffect(() => storage.saveActiveConversationId(activeConversationId), [activeConversationId]);
  useEffect(() => storage.savePlugins(plugins), [plugins]);
  useEffect(() => storage.saveNotes(notes), [notes]);
  useEffect(() => storage.savePersonalization(personalization), [personalization]);
  useEffect(() => storage.saveVoiceConfig(voiceConfig), [voiceConfig]);

  // Apply Dark Mode & Dual-Tone Accent CSS variables to document root
  useEffect(() => {
    const root = document.documentElement;
    if (personalization.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const accent = ACCENT_TOKENS[personalization.accent] || ACCENT_TOKENS.indigo;
    root.style.setProperty('--accent-primary', accent.primary);
    root.style.setProperty('--accent-secondary', accent.secondary);
    root.style.setProperty(
      '--accent-gradient',
      `linear-gradient(135deg, ${accent.primary} 0%, ${accent.secondary} 100%)`
    );
    root.style.setProperty('--accent-hover', accent.hover);
    root.style.setProperty(
      '--accent-soft',
      personalization.theme === 'dark' ? accent.softDark : accent.softLight
    );
  }, [personalization.accent, personalization.theme]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const activeConnection = useMemo(
    () => connections.find((c) => c.id === activeConnectionId) || connections[0],
    [activeConnectionId, connections]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || conversations[0],
    [activeConversationId, conversations]
  );

  const handleNewConversation = useCallback(() => {
    const next = createNewConversation(activeConnection.id);
    setConversations((prev) => [next, ...prev]);
    setActiveConversationId(next.id);
    setActiveView('chat');
    setMobileMenuOpen(false);
  }, [activeConnection.id]);

  const handleSelectConnection = useCallback((connId: string) => {
    setActiveConnectionId(connId);
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversationId ? { ...c, connectionId: connId } : c))
    );
  }, [activeConversationId]);

  const updateConversationMessages = useCallback(
    (convId: string, updater: (msgs: ChatMessage[]) => ChatMessage[], maybeTitle?: string) => {
      const now = new Date().toISOString();
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          const nextMsgs = updater(c.messages);
          return {
            ...c,
            title: maybeTitle && c.messages.length === 0 ? maybeTitle : c.title,
            updatedAt: now,
            messages: nextMsgs,
          };
        })
      );
    },
    []
  );

  // Ref for voice hook so speech callback always accesses latest sendMessage
  const sendMessageRef = useRef<(text: string, viaVoice?: boolean) => Promise<void>>(async () => {});

  const voiceSpeakRef = useRef<(text: string, messageId: string) => void>(() => {});
  const voiceStopSpeakRef = useRef<() => void>(() => {});

  const handleSendMessage = useCallback(
    async (rawText: string, viaVoice = false) => {
      const text = rawText.trim();
      if (!text || isStreaming) return;

      const targetConvId = activeConversation.id;
      const conn = activeConnection;
      const userMsgId = `msg-u-${Date.now()}`;
      const assistantMsgId = `msg-a-${Date.now() + 1}`;
      const now = new Date().toISOString();

      const autoTitle =
        text.length > 42 ? `${text.slice(0, 42).trim()}...` : text;

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: text,
        createdAt: now,
        viaVoice,
      };

      // Check plugin invocation first
      let pluginOutcome: PluginRunOutcome | null = null;
      if (text.startsWith('/')) {
        try {
          pluginOutcome = await runPluginCommand(text, plugins, notes);
          if (pluginOutcome) {
            if (pluginOutcome.updatedNotes) {
              setNotes(pluginOutcome.updatedNotes);
            }
            setPlugins((prev) =>
              prev.map((p) =>
                p.id === pluginOutcome?.meta.pluginId
                  ? {
                      ...p,
                      usageCount: p.usageCount + 1,
                      lastUsedAt: new Date().toISOString(),
                    }
                  : p
              )
            );
          }
        } catch (err) {
          pluginOutcome = {
            handledLocally: true,
            directReply: `Error ejecutando plugin: ${err instanceof Error ? err.message : 'desconocido'}`,
            meta: {
              pluginId: 'error',
              pluginName: 'Plugin',
              command: text.split(' ')[0],
              summary: 'Error',
            },
          };
        }
      }

      if (pluginOutcome?.handledLocally && pluginOutcome.directReply !== undefined) {
        const localAssistantMsg: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          content: pluginOutcome.directReply,
          createdAt: new Date().toISOString(),
          provider: conn.provider,
          model: 'plugin-local',
          latencyMs: 1,
          pluginMeta: pluginOutcome.meta,
        };
        updateConversationMessages(
          targetConvId,
          (msgs) => [...msgs, userMsg, localAssistantMsg],
          autoTitle
        );
        if (voiceConfig.autoSpeakResponses) {
          voiceSpeakRef.current(pluginOutcome.directReply, assistantMsgId);
        }
        return;
      }

      // Stream response from active AI engine
      const placeholderAssistant: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        provider: conn.provider,
        model: conn.model,
        pluginMeta: pluginOutcome?.meta,
      };

      const priorMessages = activeConversation.messages.filter((m) => !m.isError);
      const promptForModel = pluginOutcome?.augmentedPrompt || text;
      const historyPayload = [
        ...priorMessages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: promptForModel },
      ];

      updateConversationMessages(
        targetConvId,
        (msgs) => [...msgs, userMsg, placeholderAssistant],
        autoTitle
      );

      const combinedSystemPrompt = [
        personalization.globalSystemPrompt.trim(),
        conn.systemPrompt.trim(),
      ]
        .filter(Boolean)
        .join('\n\n');

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let accumulated = '';
      try {
        const { latencyMs } = await streamAssistantChat({
          profile: conn,
          messages: historyPayload,
          systemPrompt: combinedSystemPrompt,
          signal: controller.signal,
          onToken: (token) => {
            accumulated += token;
            updateConversationMessages(targetConvId, (msgs) =>
              msgs.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulated } : m))
            );
          },
        });

        updateConversationMessages(targetConvId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: accumulated || '(Sin contenido devuelto por el modelo)',
                  latencyMs,
                }
              : m
          )
        );

        if (voiceConfig.autoSpeakResponses && accumulated) {
          voiceSpeakRef.current(accumulated, assistantMsgId);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          updateConversationMessages(targetConvId, (msgs) =>
            msgs.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: accumulated || 'Generación detenida por el usuario.' }
                : m
            )
          );
        } else {
          const message = err instanceof Error ? err.message : 'Error de conexión con el motor.';
          updateConversationMessages(targetConvId, (msgs) =>
            msgs.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content: message,
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [
      activeConnection,
      activeConversation,
      isStreaming,
      notes,
      personalization.globalSystemPrompt,
      plugins,
      updateConversationMessages,
      voiceConfig.autoSpeakResponses,
    ]
  );

  useEffect(() => {
    sendMessageRef.current = handleSendMessage;
  }, [handleSendMessage]);

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleRegenerateLast = () => {
    if (isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const realUserIdx = msgs.length - 1 - lastUserIdx;
    const lastUserText = msgs[realUserIdx].content;
    updateConversationMessages(activeConversation.id, (curr) => curr.slice(0, realUserIdx));
    setTimeout(() => {
      void sendMessageRef.current(lastUserText, false);
    }, 30);
  };

  const handleVoiceCommand = useCallback(
    (action: VoiceCommandAction) => {
      showNotice(`Comando de voz: ${action.label}`);
      switch (action.type) {
        case 'new_chat':
          handleNewConversation();
          break;
        case 'dark_mode':
          setPersonalization((p) => ({ ...p, theme: 'dark' }));
          break;
        case 'light_mode':
          setPersonalization((p) => ({ ...p, theme: 'light' }));
          break;
        case 'open_control':
          setActiveView('control');
          break;
        case 'open_plugins':
          setActiveView('plugins');
          break;
        case 'open_settings':
          setActiveView('settings');
          break;
        case 'open_chat':
          setActiveView('chat');
          break;
        case 'switch_ollama': {
          const found = connections.find((c) => c.provider === 'ollama');
          if (found) handleSelectConnection(found.id);
          break;
        }
        case 'switch_hermes': {
          const found = connections.find((c) => c.provider === 'hermes');
          if (found) handleSelectConnection(found.id);
          break;
        }
        case 'switch_builtin': {
          const found = connections.find((c) => c.provider === 'builtin');
          if (found) handleSelectConnection(found.id);
          break;
        }
        case 'mute_tts':
          voiceStopSpeakRef.current();
          setVoiceConfig((v) => ({ ...v, autoSpeakResponses: false }));
          break;
        case 'enable_tts':
          setVoiceConfig((v) => ({ ...v, autoSpeakResponses: true }));
          break;
      }
    },
    [connections, handleNewConversation, handleSelectConnection, showNotice]
  );

  const voice = useVoiceAssistant({
    voiceConfig,
    onFinalTranscript: (transcript) => {
      setActiveView('chat');
      if (voiceConfig.autoSendOnSilence) {
        void sendMessageRef.current(transcript, true);
      }
    },
    onCommandMatched: handleVoiceCommand,
  });

  useEffect(() => {
    voiceSpeakRef.current = voice.speakText;
    voiceStopSpeakRef.current = voice.stopSpeaking;
  }, [voice.speakText, voice.stopSpeaking]);

  const filteredSidebarConversations = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    if (!q) return sorted;
    return sorted.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, sidebarSearch]);

  const handleDeleteConversation = (id: string) => {
    const remaining = conversations.filter((c) => c.id !== id);
    if (remaining.length === 0) {
      const fresh = createNewConversation(activeConnection.id);
      setConversations([fresh]);
      setActiveConversationId(fresh.id);
      return;
    }
    setConversations(remaining);
    if (activeConversationId === id) {
      setActiveConversationId(remaining[0].id);
    }
  };

  const handleTogglePin = (id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  };

  const viewTitle =
    activeView === 'chat'
      ? activeConversation.title
      : activeView === 'control'
        ? 'Panel de control'
        : activeView === 'plugins'
          ? 'Plugins'
          : 'Personalización';

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'chat', label: 'Chat', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'control', label: 'Panel de control', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'plugins', label: 'Plugins', icon: <Plug className="w-4 h-4" /> },
    { id: 'settings', label: 'Personalización', icon: <Palette className="w-4 h-4" /> },
  ];

  const renderSidebar = (isMobile = false) => (
    <div className="flex flex-col h-full bg-slate-100/95 dark:bg-[#0E131F] border-r border-slate-200 dark:border-slate-800/80">
      {/* Sidebar Header */}
      <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <AgoraEmblem className="w-7 h-7 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
            {personalization.assistantName || 'Ágora'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleNewConversation}
            className="chromatic-btn inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo chat</span>
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Cerrar menú"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-1 border-b border-slate-200 dark:border-slate-800/80">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 min-h-[40px] py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-800/90 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/40'
              }`}
            >
              <span className={active ? 'text-[var(--accent-primary)]' : ''}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Conversations List */}
      <div className="p-3 pb-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder="Filtrar historial..."
            className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {filteredSidebarConversations.map((conv) => {
          const isCurrent = conv.id === activeConversation.id && activeView === 'chat';
          const conn = connections.find((c) => c.id === conv.connectionId);
          return (
            <div
              key={conv.id}
              className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg transition-colors ${
                isCurrent
                  ? 'bg-white dark:bg-slate-800/90 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/40'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveConversationId(conv.id);
                  setActiveView('chat');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 min-w-0 text-left py-0.5 cursor-pointer"
              >
                <div className="text-xs font-medium truncate text-slate-800 dark:text-slate-200">
                  {conv.title}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5 tabular-nums">
                  {conn?.provider === 'ollama'
                    ? 'Ollama'
                    : conn?.provider === 'hermes'
                      ? 'Hermes'
                      : 'Integrado'}{' '}
                  · {conv.messages.length} msgs
                </div>
              </button>

              <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePin(conv.id)}
                  title={conv.pinned ? 'Desfijar' : 'Fijar conversación'}
                  className={`p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer ${
                    conv.pinned ? 'text-[var(--accent-primary)] opacity-100' : 'text-slate-400'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConversation(conv.id)}
                  title="Eliminar conversación"
                  className="p-1.5 rounded text-slate-400 hover:text-rose-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const backdropClass = personalization.ambientBackdrop
    ? personalization.theme === 'dark'
      ? 'chromatic-mesh-dark'
      : 'chromatic-mesh-light'
    : '';

  return (
    <div
      className={`h-dvh w-full flex overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 ${backdropClass}`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 h-full">{renderSidebar(false)}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-[85vw] max-w-[300px] h-full shadow-2xl">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Workspace Bar */}
        <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B0F17]/90 backdrop-blur-sm px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                {activeView === 'chat' ? 'Chat' : 'Espacio de trabajo'}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 dark:text-white truncate">
                {viewTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {activeView !== 'chat' && (
              <button
                type="button"
                onClick={() => setActiveView('chat')}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Chat</span>
              </button>
            )}

            <select
              aria-label="Motor activo"
              value={activeConnection.id}
              onChange={(e) => handleSelectConnection(e.target.value)}
              className="max-w-[120px] sm:max-w-[230px] min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121826] text-xs font-medium text-slate-800 dark:text-slate-200 truncate focus:outline-none focus:border-[var(--accent-primary)] cursor-pointer"
            >
              {connections.map((conn) => (
                <option key={conn.id} value={conn.id}>
                  {conn.name} ({conn.model})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setPersonalization((p) => ({
                  ...p,
                  theme: p.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              title={personalization.theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {personalization.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </header>

        {/* Transient Action Notice (Voice commands, etc.) */}
        {statusNotice && (
          <div className="px-4 py-2 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium text-center">
            {statusNotice}
          </div>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 min-h-0">
          {activeView === 'chat' && (
            <ChatWorkspace
              conversation={activeConversation}
              activeConnection={activeConnection}
              connections={connections}
              plugins={plugins}
              personalization={personalization}
              voiceConfig={voiceConfig}
              isStreaming={isStreaming}
              isListening={voice.isListening}
              interimText={voice.interimText}
              voiceError={voice.voiceError}
              audioLevel={voice.audioLevel}
              speakingMessageId={voice.speakingMessageId}
              speechRecognitionSupported={voice.speechRecognitionSupported}
              onSendMessage={(txt, viaVoice) => void handleSendMessage(txt, viaVoice)}
              onStopStreaming={handleStopStreaming}
              onRegenerateLast={handleRegenerateLast}
              onSelectConnection={handleSelectConnection}
              onToggleListening={() =>
                voice.isListening ? voice.stopListening() : voice.startListening()
              }
              onSpeakMessage={voice.speakText}
              onStopSpeaking={voice.stopSpeaking}
              onQuickVoiceAction={(phrase) => {
                const matched = matchSpanishVoiceCommand(phrase);
                if (matched) handleVoiceCommand(matched);
              }}
              onOpenControlPanel={() => setActiveView('control')}
              onOpenPlugins={() => setActiveView('plugins')}
            />
          )}

          {activeView === 'control' && (
            <ControlPanel
              connections={connections}
              activeConnectionId={activeConnectionId}
              conversations={conversations}
              onSaveConnections={setConnections}
              onSelectConnection={(id) => {
                handleSelectConnection(id);
                setActiveView('chat');
              }}
              onOpenConversation={(id) => {
                setActiveConversationId(id);
                setActiveView('chat');
              }}
              onDeleteConversation={handleDeleteConversation}
              onImportConversations={(imported) => {
                setConversations((prev) => {
                  const existingIds = new Set(prev.map((c) => c.id));
                  const fresh = imported.filter((c) => c.id && !existingIds.has(c.id));
                  return [...fresh, ...prev];
                });
                showNotice('Historial importado correctamente');
              }}
              onClearEmptyConversations={() => {
                setConversations((prev) => {
                  const nonEmpty = prev.filter((c) => c.messages.length > 0);
                  if (nonEmpty.length === 0) {
                    const starter = createNewConversation(activeConnection.id);
                    setActiveConversationId(starter.id);
                    return [starter];
                  }
                  if (!nonEmpty.some((c) => c.id === activeConversationId)) {
                    setActiveConversationId(nonEmpty[0].id);
                  }
                  return nonEmpty;
                });
                showNotice('Conversaciones vacías eliminadas');
              }}
            />
          )}

          {activeView === 'plugins' && (
            <PluginManager
              plugins={plugins}
              notes={notes}
              onSavePlugins={setPlugins}
              onSaveNotes={setNotes}
              onRunPluginInChat={(cmd) => {
                setActiveView('chat');
                if (cmd === '/ahora' || cmd === '/nota') {
                  void handleSendMessage(cmd, false);
                } else {
                  showNotice(`Escribe "${cmd} ..." en el chat para ejecutarlo`);
                }
              }}
            />
          )}

          {activeView === 'settings' && (
            <PersonalizationPanel
              personalization={personalization}
              voiceConfig={voiceConfig}
              availableVoices={voice.availableVoices}
              onChangePersonalization={(patch) =>
                setPersonalization((prev) => ({ ...prev, ...patch }))
              }
              onChangeVoiceConfig={(patch) =>
                setVoiceConfig((prev) => ({ ...prev, ...patch }))
              }
              onTestSpeak={voice.speakText}
            />
          )}
        </main>
      </div>
    </div>
  );
}
