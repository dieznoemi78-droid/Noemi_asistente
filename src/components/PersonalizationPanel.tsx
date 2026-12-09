import React from 'react';
import { Moon, Sun, User, Volume2 } from 'lucide-react';
import { ACCENT_TOKENS } from '../lib/storage';
import {
  AccentPreset,
  MessageDensity,
  MessageStyle,
  PersonalizationConfig,
  VoiceConfig,
} from '../types/assistant';
import {
  AgoraEmblem,
  PERSONALIZATION_BANNER_IMG,
  VisualImageFrame,
} from './VisualAssets';

interface PersonalizationPanelProps {
  personalization: PersonalizationConfig;
  voiceConfig: VoiceConfig;
  availableVoices: SpeechSynthesisVoice[];
  onChangePersonalization: (patch: Partial<PersonalizationConfig>) => void;
  onChangeVoiceConfig: (patch: Partial<VoiceConfig>) => void;
  onTestSpeak: (text: string, id: string) => void;
}

export const PersonalizationPanel: React.FC<PersonalizationPanelProps> = ({
  personalization,
  voiceConfig,
  availableVoices,
  onChangePersonalization,
  onChangeVoiceConfig,
  onTestSpeak,
}) => {
  const activePalette = ACCENT_TOKENS[personalization.accent] || ACCENT_TOKENS.indigo;
  const fontPreviewClass =
    personalization.fontSize === 'sm'
      ? 'text-[14px]'
      : personalization.fontSize === 'lg'
        ? 'text-[16px]'
        : 'text-[15px]';

  return (
    <div className="h-full overflow-y-auto px-3 sm:px-8 py-4 sm:py-6">
      <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6">
        {/* Visual Studio Banner Header */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 min-h-[140px] sm:min-h-[145px] flex items-end">
          <VisualImageFrame
            src={PERSONALIZATION_BANNER_IMG}
            alt="Estudio cromático de personalización"
            className="absolute inset-0 w-full h-full object-cover opacity-85"
            fallbackGradient="from-indigo-600 via-rose-500 to-amber-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/35" />
          <div className="relative z-10 p-4 sm:p-6">
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-white">
              Personalización y voz
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 mt-1 max-w-xl">
              Adapta las paletas cromáticas, el fondo ambiental, la densidad del chat y la síntesis de voz.
            </p>
          </div>
        </div>

        {/* Live Visual Preview Card */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
          <div
            className="h-1.5 w-full"
            style={{
              backgroundImage: `linear-gradient(90deg, ${activePalette.primary}, ${activePalette.secondary})`,
            }}
          />
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Vista previa en vivo
              </span>
              <span>
                {activePalette.label} · {personalization.theme === 'dark' ? 'Modo oscuro' : 'Modo claro'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-[var(--accent-primary)]/25 bg-[var(--accent-soft)] flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-lg chromatic-btn flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </span>
                <p className={`${fontPreviewClass} text-slate-900 dark:text-slate-100`}>
                  Muestra un resumen visual de los endpoints activos.
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex items-start gap-2.5">
                <AgoraEmblem className="w-6 h-6 shrink-0" />
                <p className={`${fontPreviewClass} text-slate-800 dark:text-slate-200`}>
                  {personalization.assistantName}: Listo, conectado con estilo {personalization.messageStyle === 'bubbles' ? 'burbujas' : 'documento'}.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Appearance & Multi-color Palettes */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-4 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Estudio visual y paletas de color
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Paleta cromática principal
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
                {(Object.keys(ACCENT_TOKENS) as AccentPreset[]).map((key) => {
                  const token = ACCENT_TOKENS[key];
                  const active = personalization.accent === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChangePersonalization({ accent: key })}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/70'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        className="h-3.5 w-full rounded-md mb-2.5"
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${token.primary} 0%, ${token.secondary} 100%)`,
                        }}
                      />
                      <div className="flex items-center justify-between text-xs font-medium text-slate-900 dark:text-slate-100">
                        <span>{token.label}</span>
                        {active && <span className="text-[11px] text-[var(--accent-primary)]">Activa</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Modo de color
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangePersonalization({ theme: 'light' })}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      personalization.theme === 'light'
                        ? 'border-[var(--accent-primary)] bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>Modo claro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePersonalization({ theme: 'dark' })}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      personalization.theme === 'dark'
                        ? 'border-[var(--accent-primary)] bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Moon className="w-4 h-4 text-indigo-400" />
                    <span>Modo oscuro</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Estilo de mensajes
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'bubbles', label: 'Burbujas' },
                      { id: 'document', label: 'Documento' },
                    ] as Array<{ id: MessageStyle; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangePersonalization({ messageStyle: opt.id })}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        personalization.messageStyle === opt.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Densidad del chat
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'compact', label: 'Compacto' },
                      { id: 'comfortable', label: 'Normal' },
                      { id: 'editorial', label: 'Amplio' },
                    ] as Array<{ id: MessageDensity; label: string }>
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChangePersonalization({ density: d.id })}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        personalization.density === d.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Escala tipográfica del chat
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'sm', label: '14 px' },
                      { id: 'base', label: '15 px' },
                      { id: 'lg', label: '16 px' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onChangePersonalization({ fontSize: sz.id })}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        personalization.fontSize === sz.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="flex items-center justify-between gap-3 p-3 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Fondo cromático ambiental
                  </span>
                  <input
                    type="checkbox"
                    checked={personalization.ambientBackdrop}
                    onChange={(e) => onChangePersonalization({ ambientBackdrop: e.target.checked })}
                    className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 p-3 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Mostrar horas en mensajes
                  </span>
                  <input
                    type="checkbox"
                    checked={personalization.showTimestamps}
                    onChange={(e) => onChangePersonalization({ showTimestamps: e.target.checked })}
                    className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 p-3 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Enviar con Enter
                  </span>
                  <input
                    type="checkbox"
                    checked={personalization.sendOnEnter}
                    onChange={(e) => onChangePersonalization({ sendOnEnter: e.target.checked })}
                    className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Assistant Persona */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Identidad e instrucción global
          </h2>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nombre del asistente
              </label>
              <input
                type="text"
                value={personalization.assistantName}
                onChange={(e) => onChangePersonalization({ assistantName: e.target.value })}
                className="w-full max-w-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Prompt de sistema global (se combina con el del perfil activo)
              </label>
              <textarea
                rows={3}
                value={personalization.globalSystemPrompt}
                onChange={(e) => onChangePersonalization({ globalSystemPrompt: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Voice Settings */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Comandos de voz y síntesis de audio
            </h2>
            <button
              type="button"
              onClick={() =>
                onTestSpeak(
                  `Hola, soy ${personalization.assistantName}. El sistema de voz está funcionando correctamente.`,
                  'voice-test'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Probar voz</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Idioma de reconocimiento
              </label>
              <select
                value={voiceConfig.language}
                onChange={(e) => onChangeVoiceConfig({ language: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="es-ES">Español (España)</option>
                <option value="es-MX">Español (México)</option>
                <option value="es-AR">Español (Argentina)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Voz de lectura preferida
              </label>
              <select
                value={voiceConfig.preferredVoiceName}
                onChange={(e) => onChangeVoiceConfig({ preferredVoiceName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              >
                <option value="">Automática del sistema (español)</option>
                {availableVoices.map((v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                <span>Velocidad de lectura</span>
                <span className="font-mono tabular-nums">{voiceConfig.speechRate.toFixed(1)}x</span>
              </label>
              <input
                type="range"
                min="0.6"
                max="1.6"
                step="0.1"
                value={voiceConfig.speechRate}
                onChange={(e) => onChangeVoiceConfig({ speechRate: Number(e.target.value) })}
                className="w-full accent-[var(--accent-primary)]"
              />
            </div>

            <div className="space-y-2.5 flex flex-col justify-center">
              <label className="flex items-center justify-between gap-3 py-1.5 min-h-[40px] cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Enviar mensaje automáticamente al finalizar dictado
                </span>
                <input
                  type="checkbox"
                  checked={voiceConfig.autoSendOnSilence}
                  onChange={(e) => onChangeVoiceConfig({ autoSendOnSilence: e.target.checked })}
                  className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 py-1.5 min-h-[40px] cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Leer respuestas del asistente automáticamente
                </span>
                <input
                  type="checkbox"
                  checked={voiceConfig.autoSpeakResponses}
                  onChange={(e) => onChangeVoiceConfig({ autoSpeakResponses: e.target.checked })}
                  className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 py-1.5 min-h-[40px] cursor-pointer">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Interpretar comandos de voz de navegación y tema
                </span>
                <input
                  type="checkbox"
                  checked={voiceConfig.wakeCommandsEnabled}
                  onChange={(e) => onChangeVoiceConfig({ wakeCommandsEnabled: e.target.checked })}
                  className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                />
              </label>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
