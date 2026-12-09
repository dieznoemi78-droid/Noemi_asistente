import React, { useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckSquare,
  Code2,
  Download,
  Globe,
  Layers,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AssistantNote, PluginDefinition, PluginExecutionType } from '../types/assistant';
import { PLUGIN_BANNER_IMG, VisualImageFrame } from './VisualAssets';

interface PluginManagerProps {
  plugins: PluginDefinition[];
  notes: AssistantNote[];
  onSavePlugins: (next: PluginDefinition[]) => void;
  onSaveNotes: (next: AssistantNote[]) => void;
  onRunPluginInChat: (command: string) => void;
}

const CATEGORIES: Array<'Todos' | PluginDefinition['category']> = [
  'Todos',
  'Utilidades',
  'Productividad',
  'Desarrollo',
  'Webhooks',
  'Personalizado',
];

function getCategoryVisual(category: PluginDefinition['category']) {
  switch (category) {
    case 'Utilidades':
      return {
        gradient: 'from-cyan-500 to-blue-500',
        text: 'text-cyan-700 dark:text-cyan-300',
        icon: <Calculator className="w-4 h-4" />,
      };
    case 'Productividad':
      return {
        gradient: 'from-emerald-500 to-teal-500',
        text: 'text-emerald-700 dark:text-emerald-300',
        icon: <Layers className="w-4 h-4" />,
      };
    case 'Desarrollo':
      return {
        gradient: 'from-indigo-500 to-violet-500',
        text: 'text-indigo-700 dark:text-indigo-300',
        icon: <Code2 className="w-4 h-4" />,
      };
    case 'Webhooks':
      return {
        gradient: 'from-amber-500 to-orange-500',
        text: 'text-amber-700 dark:text-amber-300',
        icon: <Globe className="w-4 h-4" />,
      };
    default:
      return {
        gradient: 'from-rose-500 to-pink-500',
        text: 'text-rose-700 dark:text-rose-300',
        icon: <Sparkles className="w-4 h-4" />,
      };
  }
}

export const PluginManager: React.FC<PluginManagerProps> = ({
  plugins,
  notes,
  onSavePlugins,
  onSaveNotes,
  onRunPluginInChat,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | PluginDefinition['category']>('Todos');
  const [showBuilder, setShowBuilder] = useState(false);

  // Builder form state
  const [name, setName] = useState('');
  const [command, setCommand] = useState('/');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PluginDefinition['category']>('Personalizado');
  const [executionType, setExecutionType] = useState<PluginExecutionType>('prompt');
  const [promptTemplate, setPromptTemplate] = useState(
    'Analiza la siguiente entrada y responde de forma estructurada:\n\n{{input}}'
  );
  const [webhookUrl, setWebhookUrl] = useState('https://httpbin.org/get?q={{input}}');
  const [webhookMethod, setWebhookMethod] = useState<'GET' | 'POST'>('GET');
  const [transformExpression, setTransformExpression] = useState('input.trim().toUpperCase()');
  const [formError, setFormError] = useState('');

  const importRef = useRef<HTMLInputElement | null>(null);

  const filteredPlugins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plugins.filter((p) => {
      if (categoryFilter !== 'Todos' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.command.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, plugins, search]);

  const activeCount = useMemo(() => plugins.filter((p) => p.enabled).length, [plugins]);
  const totalUses = useMemo(() => plugins.reduce((acc, p) => acc + p.usageCount, 0), [plugins]);

  const togglePlugin = (id: string) => {
    onSavePlugins(plugins.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
  };

  const deletePlugin = (id: string) => {
    onSavePlugins(plugins.filter((p) => p.id !== id));
  };

  const handleCreatePlugin = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const normalizedCmd = command.trim().startsWith('/')
      ? command.trim().toLowerCase()
      : `/${command.trim().toLowerCase()}`;

    if (!name.trim() || normalizedCmd.length < 2 || /\s/.test(normalizedCmd)) {
      setFormError('Indica un nombre y un comando sin espacios (ejemplo: /traducir).');
      return;
    }

    if (plugins.some((p) => p.command.toLowerCase() === normalizedCmd)) {
      setFormError(`Ya existe un plugin registrado con el comando ${normalizedCmd}.`);
      return;
    }

    const newPlugin: PluginDefinition = {
      id: `plugin-custom-${Date.now()}`,
      name: name.trim(),
      command: normalizedCmd,
      description: description.trim() || 'Plugin personalizado del usuario.',
      category,
      enabled: true,
      isCustom: true,
      executionType,
      promptTemplate: executionType === 'prompt' ? promptTemplate : undefined,
      webhookUrl: executionType === 'webhook' ? webhookUrl : undefined,
      webhookMethod: executionType === 'webhook' ? webhookMethod : undefined,
      transformExpression: executionType === 'transform' ? transformExpression : undefined,
      usageCount: 0,
    };

    onSavePlugins([...plugins, newPlugin]);
    setName('');
    setCommand('/');
    setDescription('');
    setShowBuilder(false);
  };

  const exportPlugins = () => {
    const blob = new Blob([JSON.stringify(plugins, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agora-plugins-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPlugins = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          const merged = [...plugins];
          for (const item of parsed as PluginDefinition[]) {
            if (item.command && !merged.some((p) => p.command === item.command)) {
              merged.push({ ...item, isCustom: true });
            }
          }
          onSavePlugins(merged);
        }
      } catch {
        // Ignore invalid JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-8 py-4 sm:py-6">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Studio Visual Banner Header */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 min-h-[140px] sm:min-h-[145px] flex items-end">
          <VisualImageFrame
            src={PLUGIN_BANNER_IMG}
            alt="Estudio modular de plugins cromáticos"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
            fallbackGradient="from-cyan-600 via-indigo-600 to-rose-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/78 to-slate-950/35" />
          <div className="relative z-10 w-full p-4 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Sistema de plugins
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/90 mt-1 max-w-xl">
                Amplía el asistente con herramientas locales, plantillas de prompt y webhooks HTTP invocables con{' '}
                <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-white/15 text-white">/comando</code>.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={importRef}
                type="file"
                accept=".json"
                onChange={handleImportPlugins}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar</span>
              </button>
              <button
                type="button"
                onClick={exportPlugins}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBuilder((v) => !v)}
                className="chromatic-btn inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Crear plugin</span>
              </button>
            </div>
          </div>
        </div>

        {/* Visual Plugin Overview Bar */}
        <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Plugins activos: </span>
              <span className="font-display font-semibold text-sm tabular-nums text-emerald-600 dark:text-emerald-400">
                {activeCount} / {plugins.length}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Ejecuciones acumuladas: </span>
              <span className="font-display font-semibold text-sm tabular-nums text-indigo-600 dark:text-indigo-400">
                {totalUses}
              </span>
            </div>
          </div>
          <div className="w-full sm:w-56 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500 transition-all"
              style={{ width: `${plugins.length > 0 ? (activeCount / plugins.length) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Custom Plugin Builder */}
        {showBuilder && (
          <form
            onSubmit={handleCreatePlugin}
            className="p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Nuevo plugin extensible
              </h2>
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="text-xs text-rose-600 dark:text-rose-400">{formError}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nombre
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Traductor Técnico"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Comando disparador
                </label>
                <input
                  type="text"
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="/traducir"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PluginDefinition['category'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Descripción
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explica brevemente qué hace este plugin"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Tipo de ejecución
              </label>
              <div className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-full">
                {(
                  [
                    { id: 'prompt', label: 'Plantilla de Prompt' },
                    { id: 'webhook', label: 'Webhook HTTP' },
                    { id: 'transform', label: 'Transformación JS' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setExecutionType(t.id)}
                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      executionType === t.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {executionType === 'prompt' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Plantilla (variables disponibles: {'{{input}}'}, {'{{date}}'}, {'{{notes}}'})
                </label>
                <textarea
                  rows={3}
                  value={promptTemplate}
                  onChange={(e) => setPromptTemplate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            )}

            {executionType === 'webhook' && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    URL del Webhook (usa {'{{input}}'} en query si aplica)
                  </label>
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Método
                  </label>
                  <select
                    value={webhookMethod}
                    onChange={(e) => setWebhookMethod(e.target.value as 'GET' | 'POST')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                  </select>
                </div>
              </div>
            )}

            {executionType === 'transform' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Expresión JavaScript sobre <code className="font-mono">input</code>
                </label>
                <input
                  type="text"
                  value={transformExpression}
                  onChange={(e) => setTransformExpression(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono"
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="chromatic-btn px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                Guardar plugin
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:flex-1 md:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar plugins por nombre o /comando..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-sm focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 max-w-full overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Colorful Plugins Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPlugins.map((plugin) => {
            const catStyle = getCategoryVisual(plugin.category);
            return (
              <div
                key={plugin.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden flex flex-col justify-between"
              >
                <div className={`h-1 w-full bg-gradient-to-r ${catStyle.gradient}`} />
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`w-9 h-9 rounded-lg bg-gradient-to-br ${catStyle.gradient} text-white flex items-center justify-center shrink-0`}
                      >
                        {catStyle.icon}
                      </span>
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className={catStyle.text}>{plugin.category}</span> ·{' '}
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {plugin.command}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                          {plugin.name}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={plugin.enabled}
                      onClick={() => togglePlugin(plugin.id)}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                        plugin.enabled
                          ? 'bg-[var(--accent-primary)]'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          plugin.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <p className="mt-3 text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {plugin.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {plugin.usageCount} usos · {plugin.enabled ? 'Activo' : 'Pausado'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {plugin.isCustom && (
                      <button
                        type="button"
                        onClick={() => deletePlugin(plugin.id)}
                        title="Eliminar plugin personalizado"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!plugin.enabled}
                      onClick={() => onRunPluginInChat(plugin.command)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Probar</span>
                    </button>
                  </div>
                </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Saved Notes & Tasks from /nota plugin */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Memoria local del plugin /nota
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Elementos guardados desde el chat con <code className="font-mono">/nota</code>.
              </p>
            </div>
            {notes.length > 0 && (
              <button
                type="button"
                onClick={() => onSaveNotes([])}
                className="text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
              >
                Vaciar notas
              </button>
            )}
          </div>

          {notes.length === 0 ? (
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] text-xs text-slate-500 dark:text-slate-400">
              Aún no hay notas. Prueba escribir <code className="font-mono">/nota Preparar despliegue de Ollama</code> en el chat.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826]">
              {notes.map((n) => (
                <div key={n.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveNotes(
                        notes.map((item) => (item.id === n.id ? { ...item, done: !item.done } : item))
                      )
                    }
                    className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
                  >
                    {n.done ? (
                      <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span
                      className={`text-sm truncate ${
                        n.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {n.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveNotes(notes.filter((item) => item.id !== n.id))}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
