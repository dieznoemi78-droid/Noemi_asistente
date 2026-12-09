import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  MessageSquare,
  Mic,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConnectionProfile, Conversation, ProviderType } from '../types/assistant';
import { testConnectionProfile } from '../lib/chatClient';
import {
  CONTROL_BANNER_IMG,
  ProviderDonutChart,
  VisualImageFrame,
  getProviderVisualStyle,
} from './VisualAssets';

interface ControlPanelProps {
  connections: ConnectionProfile[];
  activeConnectionId: string;
  conversations: Conversation[];
  onSaveConnections: (next: ConnectionProfile[]) => void;
  onSelectConnection: (id: string) => void;
  onOpenConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onImportConversations: (imported: Conversation[]) => void;
  onClearEmptyConversations: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  connections,
  activeConnectionId,
  conversations,
  onSaveConnections,
  onSelectConnection,
  onOpenConversation,
  onDeleteConversation,
  onImportConversations,
  onClearEmptyConversations,
}) => {
  const [activeTab, setActiveTab] = useState<'connections' | 'history'>('connections');
  const [selectedId, setSelectedId] = useState<string>(activeConnectionId || connections[0]?.id || '');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [newHeaderKey, setNewHeaderKey] = useState('');
  const [newHeaderVal, setNewHeaderVal] = useState('');

  // History filters
  const [historyQuery, setHistoryQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'all' | ProviderType>('all');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const selectedConn = useMemo(
    () => connections.find((c) => c.id === selectedId) || connections[0],
    [connections, selectedId]
  );

  const updateConnection = (id: string, patch: Partial<ConnectionProfile>) => {
    onSaveConnections(connections.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleCreateConnection = (provider: 'ollama' | 'hermes') => {
    const newConn: ConnectionProfile = {
      id: `conn-${Date.now()}`,
      name: provider === 'ollama' ? 'Nuevo servidor Ollama' : 'Nueva API Hermes',
      provider,
      baseUrl: provider === 'ollama' ? 'http://localhost:11434' : 'https://api.example.com/v1',
      apiKey: '',
      model: provider === 'ollama' ? 'llama3.2' : 'Hermes-3-Llama-3.1-70B',
      transportMode: provider === 'ollama' ? 'direct' : 'proxy',
      temperature: 0.7,
      maxTokens: 2048,
      systemPrompt: 'Responde en español de forma clara y estructurada.',
      customHeaders: {},
      discoveredModels: [],
      lastStatus: 'untested',
    };
    onSaveConnections([...connections, newConn]);
    setSelectedId(newConn.id);
  };

  const handleDeleteConnection = (id: string) => {
    if (connections.length <= 1) return;
    const filtered = connections.filter((c) => c.id !== id);
    onSaveConnections(filtered);
    if (selectedId === id) {
      setSelectedId(filtered[0].id);
    }
    if (activeConnectionId === id) {
      onSelectConnection(filtered[0].id);
    }
  };

  const handleRunTest = async (profile: ConnectionProfile) => {
    setTestingId(profile.id);
    const res = await testConnectionProfile(profile);
    updateConnection(profile.id, {
      lastTestedAt: new Date().toISOString(),
      lastLatencyMs: res.latencyMs,
      lastStatus: res.ok ? 'ok' : 'error',
      lastError: res.error,
      discoveredModels: res.models.length > 0 ? res.models : profile.discoveredModels,
      model:
        res.models.length > 0 && !res.models.includes(profile.model)
          ? res.models[0]
          : profile.model,
    });
    setTestingId(null);
  };

  const addCustomHeader = () => {
    if (!selectedConn || !newHeaderKey.trim()) return;
    updateConnection(selectedConn.id, {
      customHeaders: {
        ...selectedConn.customHeaders,
        [newHeaderKey.trim()]: newHeaderVal.trim(),
      },
    });
    setNewHeaderKey('');
    setNewHeaderVal('');
  };

  const removeCustomHeader = (key: string) => {
    if (!selectedConn) return;
    const next = { ...selectedConn.customHeaders };
    delete next[key];
    updateConnection(selectedConn.id, { customHeaders: next });
  };

  // Real metrics & visual breakdown
  const stats = useMemo(() => {
    let totalMessages = 0;
    let voiceMessages = 0;
    let pluginInvocations = 0;
    const byProvider: Record<ProviderType, number> = {
      builtin: 0,
      ollama: 0,
      hermes: 0,
    };

    for (const conv of conversations) {
      const conn = connections.find((c) => c.id === conv.connectionId);
      totalMessages += conv.messages.length;
      for (const m of conv.messages) {
        if (m.viaVoice) voiceMessages += 1;
        if (m.pluginMeta) pluginInvocations += 1;
        const p = m.provider || conn?.provider || 'builtin';
        byProvider[p] += 1;
      }
    }

    const verifiedConnections = connections.filter((c) => c.lastStatus === 'ok').length;
    const latencies = connections
      .map((c) => c.lastLatencyMs)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : null;
    const maxLatency = latencies.length > 0 ? Math.max(...latencies) : 1;

    return {
      totalConversations: conversations.length,
      totalMessages,
      voiceMessages,
      pluginInvocations,
      verifiedConnections,
      avgLatency,
      maxLatency,
      byProvider,
    };
  }, [connections, conversations]);

  const filteredConversations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      const conn = connections.find((c) => c.id === conv.connectionId);
      if (providerFilter !== 'all' && conn?.provider !== providerFilter) return false;
      if (!q) return true;
      if (conv.title.toLowerCase().includes(q)) return true;
      return conv.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [connections, conversations, historyQuery, providerFilter]);

  const exportAllHistory = () => {
    const blob = new Blob([JSON.stringify(conversations, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agora-historial-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSingleMarkdown = (conv: Conversation) => {
    const lines = [
      `# ${conv.title}`,
      `Actualizado: ${new Date(conv.updatedAt).toLocaleString('es-ES')}`,
      '',
      ...conv.messages.map((m) => `### ${m.role === 'user' ? 'Usuario' : 'Asistente'}\n${m.content}\n`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${conv.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          onImportConversations(parsed as Conversation[]);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const selectedVisual = selectedConn ? getProviderVisualStyle(selectedConn.provider) : null;

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-8 py-4 sm:py-6">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Studio Visual Banner Header & Segmented Switch */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 min-h-[140px] sm:min-h-[145px] flex items-end">
          <VisualImageFrame
            src={CONTROL_BANNER_IMG}
            alt="Centro de control de motores e infraestructura"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
            fallbackGradient="from-emerald-600 via-indigo-600 to-amber-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/78 to-slate-950/35" />
          <div className="relative z-10 w-full p-4 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Panel de control avanzado
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/90 mt-1 max-w-xl">
                Gestiona motores Ollama, endpoints externos de Hermes, parámetros de inferencia e historial.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/10 backdrop-blur-md border border-white/15 self-start sm:self-auto max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('connections')}
                className={`px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'connections'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Conexiones ({connections.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Historial ({conversations.length})
              </button>
            </div>
          </div>
        </div>

        {/* Colorful Summary Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Verificadas
              </div>
              <div className="mt-0.5 text-lg sm:text-xl font-display font-semibold tabular-nums text-slate-900 dark:text-white truncate">
                {stats.verifiedConnections} / {connections.length}
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 text-white flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Latencia media
              </div>
              <div className="mt-0.5 text-lg sm:text-xl font-display font-semibold tabular-nums text-slate-900 dark:text-white truncate">
                {stats.avgLatency !== null ? `${stats.avgLatency} ms` : 'Sin medir'}
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Mensajes
              </div>
              <div className="mt-0.5 text-lg sm:text-xl font-display font-semibold tabular-nums text-slate-900 dark:text-white truncate">
                {stats.totalMessages}
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                Voz / Plugins
              </div>
              <div className="mt-0.5 text-lg sm:text-xl font-display font-semibold tabular-nums text-slate-900 dark:text-white truncate">
                {stats.voiceMessages} · {stats.pluginInvocations}
              </div>
            </div>
          </div>
        </div>

        {/* Visual Distribution Donut & Latency Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Distribución visual por motor
              </span>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {stats.totalMessages} msgs
              </span>
            </div>
            <ProviderDonutChart
              builtin={stats.byProvider.builtin}
              ollama={stats.byProvider.ollama}
              hermes={stats.byProvider.hermes}
            />
          </div>

          <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Latencia medida por perfil
              </span>
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Última prueba</span>
            </div>
            <div className="space-y-2.5">
              {connections.slice(0, 4).map((conn) => {
                const style = getProviderVisualStyle(conn.provider);
                const pct =
                  typeof conn.lastLatencyMs === 'number' && conn.lastLatencyMs > 0
                    ? Math.max(10, Math.round((conn.lastLatencyMs / stats.maxLatency) * 100))
                    : 0;
                return (
                  <div key={conn.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-5 sm:col-span-4 truncate text-slate-700 dark:text-slate-300">
                      {conn.name}
                    </span>
                    <div className="col-span-4 sm:col-span-6 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: style.barColor }}
                      />
                    </div>
                    <span className="col-span-3 sm:col-span-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {typeof conn.lastLatencyMs === 'number' ? `${conn.lastLatencyMs}ms` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {activeTab === 'connections' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Connection List */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Perfiles de motor
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCreateConnection('ollama')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border border-emerald-300/70 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ollama</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreateConnection('hermes')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border border-amber-300/70 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Hermes</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
                {connections.map((conn) => {
                  const isSelected = selectedConn?.id === conn.id;
                  const isActive = activeConnectionId === conn.id;
                  const style = getProviderVisualStyle(conn.provider);
                  return (
                    <button
                      key={conn.id}
                      type="button"
                      onClick={() => setSelectedId(conn.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                        isSelected
                          ? 'bg-slate-100/90 dark:bg-slate-800/70'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-lg bg-gradient-to-br ${style.gradient} text-white flex items-center justify-center shrink-0 mt-0.5`}
                      >
                        {style.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {conn.name}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-medium text-[var(--accent-primary)] shrink-0">
                              En uso
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className={style.accentText}>{style.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono truncate">{conn.model}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                          {conn.lastStatus === 'ok' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Conectado</span>
                              {typeof conn.lastLatencyMs === 'number' && (
                                <span className="tabular-nums">· {conn.lastLatencyMs} ms</span>
                              )}
                            </span>
                          ) : conn.lastStatus === 'error' ? (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                              <AlertCircle className="w-3 h-3" />
                              <span>Error de conexión</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">Sin verificar</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected Connection Editor */}
            {selectedConn && selectedVisual && (
              <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
                {/* Visual Artwork Banner Header */}
                <div className="relative min-h-[124px] bg-slate-950 flex items-end p-4 sm:p-5">
                  <VisualImageFrame
                    src={selectedVisual.image}
                    alt={selectedConn.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-80"
                    fallbackGradient={selectedVisual.gradient}
                    fallbackIcon={selectedVisual.icon}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/35" />
                  <div className="relative z-10 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-300">{selectedVisual.label}</div>
                      <h3 className="font-display text-lg font-semibold text-white truncate">
                        {selectedConn.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleRunTest(selectedConn)}
                        disabled={testingId === selectedConn.id}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/15 backdrop-blur-sm text-white border border-white/25 hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${testingId === selectedConn.id ? 'animate-spin' : ''}`}
                        />
                        <span>
                          {testingId === selectedConn.id ? 'Probando...' : 'Probar conexión'}
                        </span>
                      </button>

                      {activeConnectionId !== selectedConn.id && (
                        <button
                          type="button"
                          onClick={() => onSelectConnection(selectedConn.id)}
                          className="chromatic-btn inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          <span>Usar en chat</span>
                        </button>
                      )}

                      {connections.length > 1 && selectedConn.provider !== 'builtin' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteConnection(selectedConn.id)}
                          title="Eliminar perfil"
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-white/80 hover:text-rose-300 bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-6 space-y-5">
                  {selectedConn.lastError && selectedConn.lastStatus === 'error' && (
                    <div className="p-3.5 rounded-lg border border-rose-300 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                      <span className="font-semibold">Detalle del error:</span> {selectedConn.lastError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Nombre del perfil
                      </label>
                      <input
                        type="text"
                        value={selectedConn.name}
                        onChange={(e) => updateConnection(selectedConn.id, { name: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Modelo activo
                      </label>
                      <input
                        type="text"
                        list={`models-${selectedConn.id}`}
                        value={selectedConn.model}
                        disabled={selectedConn.provider === 'builtin'}
                        onChange={(e) => updateConnection(selectedConn.id, { model: e.target.value })}
                        placeholder="ej. llama3.2 o Hermes-3-Llama-3.1-70B"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)] disabled:opacity-60"
                      />
                      <datalist id={`models-${selectedConn.id}`}>
                        {selectedConn.discoveredModels.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </div>

                    {selectedConn.provider !== 'builtin' && (
                      <>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            URL del servidor / Endpoint externo
                          </label>
                          <input
                            type="url"
                            value={selectedConn.baseUrl}
                            onChange={(e) => updateConnection(selectedConn.id, { baseUrl: e.target.value })}
                            placeholder={
                              selectedConn.provider === 'ollama'
                                ? 'http://localhost:11434'
                                : 'https://api.tu-servidor-hermes.com/v1'
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Clave API / Bearer Token (opcional)
                          </label>
                          <div className="relative">
                            <input
                              type={showApiKey ? 'text' : 'password'}
                              value={selectedConn.apiKey}
                              onChange={(e) => updateConnection(selectedConn.id, { apiKey: e.target.value })}
                              placeholder="sk-..."
                              className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowApiKey((v) => !v)}
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Modo de transporte
                          </label>
                          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => updateConnection(selectedConn.id, { transportMode: 'proxy' })}
                              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                selectedConn.transportMode === 'proxy'
                                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Proxy Servidor
                            </button>
                            <button
                              type="button"
                              onClick={() => updateConnection(selectedConn.id, { transportMode: 'direct' })}
                              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                selectedConn.transportMode === 'direct'
                                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Directo Localhost
                            </button>
                          </div>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        <span>Temperatura</span>
                        <span className="font-mono tabular-nums">{selectedConn.temperature.toFixed(2)}</span>
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="1.5"
                        step="0.05"
                        value={selectedConn.temperature}
                        onChange={(e) =>
                          updateConnection(selectedConn.id, { temperature: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--accent-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Límite de tokens de salida
                      </label>
                      <input
                        type="number"
                        min={128}
                        max={32768}
                        step={128}
                        value={selectedConn.maxTokens}
                        onChange={(e) =>
                          updateConnection(selectedConn.id, { maxTokens: Number(e.target.value) || 2048 })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Instrucción de sistema del perfil
                      </label>
                      <textarea
                        rows={3}
                        value={selectedConn.systemPrompt}
                        onChange={(e) => updateConnection(selectedConn.id, { systemPrompt: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>
                  </div>

                  {selectedConn.provider !== 'builtin' && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Cabeceras HTTP adicionales (opcional)
                      </div>
                      {Object.entries(selectedConn.customHeaders).length > 0 && (
                        <div className="space-y-1.5">
                          {Object.entries(selectedConn.customHeaders).map(([k, v]) => (
                            <div
                              key={k}
                              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                            >
                              <span className="truncate">
                                {k}: {v}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeCustomHeader(k)}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                Quitar
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Cabecera (ej. X-Title)"
                          value={newHeaderKey}
                          onChange={(e) => setNewHeaderKey(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                        />
                        <input
                          type="text"
                          placeholder="Valor"
                          value={newHeaderVal}
                          onChange={(e) => setNewHeaderVal(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={addCustomHeader}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Añadir
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* History Management Tab */
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                    placeholder="Buscar en conversaciones..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-sm focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 max-w-full overflow-x-auto self-start sm:self-auto">
                  {(['all', 'builtin', 'ollama', 'hermes'] as const).map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setProviderFilter(filter)}
                      className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        providerFilter === filter
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {filter === 'all'
                        ? 'Todos'
                        : filter === 'builtin'
                          ? 'Integrado'
                          : filter === 'ollama'
                            ? 'Ollama'
                            : 'Hermes'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={exportAllHistory}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar todo</span>
                </button>
                <button
                  type="button"
                  onClick={onClearEmptyConversations}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Limpiar vacías</span>
                </button>
              </div>
            </div>

            {filteredConversations.length === 0 ? (
              <div className="p-10 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826]">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No se encontraron conversaciones que coincidan con el filtro actual.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Stacked History Cards */}
                <div className="md:hidden space-y-2.5">
                  {filteredConversations.map((conv) => {
                    const conn = connections.find((c) => c.id === conv.connectionId);
                    const style = getProviderVisualStyle(conn?.provider);
                    return (
                      <div
                        key={conv.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenConversation(conv.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {conv.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className={style.accentText}>{style.label}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono truncate max-w-[150px]">
                                {conn?.model || '—'}
                              </span>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenConversation(conv.id)}
                              title="Abrir en chat"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[var(--accent-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportSingleMarkdown(conv)}
                              title="Exportar Markdown"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteConversation(conv.id)}
                              title="Eliminar conversación"
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-1 border-t border-slate-100 dark:border-slate-800/70">
                          <span>{conv.messages.length} mensajes</span>
                          <span>
                            {new Date(conv.updatedAt).toLocaleString('es-ES', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4 font-medium">Conversación</th>
                        <th className="py-3 px-4 font-medium">Motor / Modelo</th>
                        <th className="py-3 px-4 font-medium text-right">Mensajes</th>
                        <th className="py-3 px-4 font-medium text-right">Actualizada</th>
                        <th className="py-3 px-4 font-medium text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                      {filteredConversations.map((conv) => {
                        const conn = connections.find((c) => c.id === conv.connectionId);
                        const style = getProviderVisualStyle(conn?.provider);
                        return (
                          <tr
                            key={conv.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">
                              {conv.title}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                              <span className={style.accentText}>{style.label}</span> ·{' '}
                              <span className="font-mono">{conn?.model || '—'}</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                              {conv.messages.length}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {new Date(conv.updatedAt).toLocaleString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenConversation(conv.id)}
                                  title="Abrir en chat"
                                  className="p-1.5 rounded-md text-slate-500 hover:text-[var(--accent-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => exportSingleMarkdown(conv)}
                                  title="Exportar Markdown"
                                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteConversation(conv.id)}
                                  title="Eliminar conversación"
                                  className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
