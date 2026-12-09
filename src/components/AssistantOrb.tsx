import React from 'react';
import { motion } from 'motion/react';
import { Mic, MicOff, VolumeX, X } from 'lucide-react';
import { VOICE_WAVE_IMG, VisualImageFrame } from './VisualAssets';

interface AssistantOrbProps {
  size?: 'sm' | 'md' | 'lg';
  isListening?: boolean;
  isStreaming?: boolean;
  isSpeaking?: boolean;
  audioLevel?: number;
}

const RAY_COLORS = [
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#ec4899',
  '#8b5cf6',
];

export const AssistantOrb: React.FC<AssistantOrbProps> = ({
  size = 'md',
  isListening = false,
  isStreaming = false,
  isSpeaking = false,
  audioLevel = 0,
}) => {
  const dimClass =
    size === 'lg' ? 'w-44 h-44' : size === 'sm' ? 'w-11 h-11' : 'w-20 h-20';
  const activeEnergy = isListening
    ? Math.max(0.25, audioLevel)
    : isStreaming || isSpeaking
      ? 0.55
      : 0.1;

  const rays = 24;

  return (
    <div className={`relative flex items-center justify-center select-none ${dimClass}`}>
      {/* Outer reactive halo */}
      <motion.div
        animate={{
          scale: 1 + activeEnergy * 0.22,
          opacity: isListening || isStreaming || isSpeaking ? 0.55 : 0.28,
        }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 rounded-full blur-xl"
        style={{
          backgroundImage:
            'conic-gradient(from 0deg, var(--accent-primary), var(--accent-secondary), #10b981, #f59e0b, #f43f5e, var(--accent-primary))',
        }}
        aria-hidden="true"
      />

      {/* Radial spectrum rays for medium & large sizes */}
      {size !== 'sm' && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          {Array.from({ length: rays }).map((_, idx) => {
            const angle = (360 / rays) * idx;
            const wave = 0.5 + 0.5 * Math.sin(idx * 0.9 + activeEnergy * 8);
            const scaleY = isListening
              ? 0.6 + activeEnergy * 1.15 * wave
              : isStreaming || isSpeaking
                ? 0.75 + 0.45 * wave
                : 0.55;
            const color = RAY_COLORS[idx % RAY_COLORS.length];
            return (
              <div
                key={idx}
                className="absolute inset-0 flex items-start justify-center"
                style={{ transform: `rotate(${angle}deg)` }}
              >
                <span
                  className="block rounded-full transition-transform duration-100"
                  style={{
                    width: size === 'lg' ? '3px' : '2px',
                    height: size === 'lg' ? '18px' : '9px',
                    backgroundColor: color,
                    opacity: isListening || isStreaming || isSpeaking ? 0.9 : 0.45,
                    transform: `scaleY(${scaleY})`,
                    transformOrigin: 'bottom center',
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Rotating multi-tone glass ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          repeat: Infinity,
          ease: 'linear',
          duration: isStreaming || isListening ? 4.5 : 14,
        }}
        className="relative rounded-full p-[3px] shadow-md"
        style={{
          width: size === 'lg' ? '104px' : size === 'sm' ? '34px' : '52px',
          height: size === 'lg' ? '104px' : size === 'sm' ? '34px' : '52px',
          backgroundImage:
            'conic-gradient(from 45deg, var(--accent-primary), var(--accent-secondary), #10b981, #f59e0b, #ec4899, var(--accent-primary))',
        }}
      >
        <div className="w-full h-full rounded-full bg-slate-950/90 flex items-center justify-center overflow-hidden">
          <motion.div
            animate={{
              scale: isListening ? 0.85 + activeEnergy * 0.45 : isStreaming ? [0.92, 1.08, 0.92] : 1,
            }}
            transition={
              isStreaming
                ? { repeat: Infinity, duration: 1.4, ease: 'easeInOut' }
                : { duration: 0.12 }
            }
            className="w-[70%] h-[70%] rounded-full"
            style={{
              backgroundImage:
                'radial-gradient(circle at 32% 30%, #ffffff 0%, var(--accent-secondary) 32%, var(--accent-primary) 70%, #0f172a 100%)',
            }}
          />
        </div>
      </motion.div>
    </div>
  );
};

interface VisualVoiceStageProps {
  assistantName: string;
  engineLabel: string;
  isListening: boolean;
  isStreaming: boolean;
  isSpeaking: boolean;
  interimText: string;
  lastAssistantReply: string;
  audioLevel: number;
  onToggleListening: () => void;
  onStopSpeaking: () => void;
  onQuickVoiceAction: (phrase: string) => void;
  onClose: () => void;
}

const QUICK_PHRASES = [
  'Modo oscuro',
  'Modo claro',
  'Cambiar a Ollama',
  'Cambiar a Hermes',
  'Nueva conversación',
];

export const VisualVoiceStage: React.FC<VisualVoiceStageProps> = ({
  assistantName,
  engineLabel,
  isListening,
  isStreaming,
  isSpeaking,
  interimText,
  lastAssistantReply,
  audioLevel,
  onToggleListening,
  onStopSpeaking,
  onQuickVoiceAction,
  onClose,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-slate-950 text-white overflow-y-auto"
    >
      {/* Atmospheric Glass Wave Backdrop */}
      <VisualImageFrame
        src={VOICE_WAVE_IMG}
        alt="Escenario visual de ondas cromáticas"
        className="fixed inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        fallbackGradient="from-indigo-950 via-slate-950 to-rose-950"
      />
      <div
        className="fixed inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-slate-950/90 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 min-h-dvh flex flex-col justify-between">
        {/* Top Bar */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-300 min-w-0 truncate">
            <span className="font-semibold text-white">{assistantName}</span> · Escenario Visual ·{' '}
            <span className="text-cyan-300">{engineLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Volver al chat</span>
          </button>
        </div>

        {/* Center Interactive Orb & Live Transcript */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4 text-center max-w-2xl mx-auto space-y-5 sm:space-y-8">
          <div className="scale-90 sm:scale-100">
            <AssistantOrb
              size="lg"
              isListening={isListening}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking}
              audioLevel={audioLevel}
            />
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            <div className="text-xs font-medium text-cyan-300">
              {isListening
                ? 'Escuchando tu voz en tiempo real'
                : isStreaming
                  ? 'Procesando respuesta del modelo'
                  : isSpeaking
                    ? 'Reproduciendo respuesta por voz'
                    : 'Pulsa el micrófono para hablar o ejecutar un comando'}
            </div>
            <p className="font-display text-lg sm:text-2xl font-medium text-white leading-snug text-balance min-h-[3rem] sm:min-h-[3.5rem]">
              {interimText ||
                (lastAssistantReply
                  ? lastAssistantReply.slice(0, 180) + (lastAssistantReply.length > 180 ? '...' : '')
                  : `Di algo para conversar con ${assistantName}`)}
            </p>
          </div>

          {/* Main Voice Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onToggleListening}
              className={`inline-flex items-center gap-2 px-5 sm:px-6 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-transform active:scale-95 cursor-pointer ${
                isListening
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'chromatic-btn hover:opacity-95'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? 'Detener micrófono' : 'Hablar ahora'}</span>
            </button>

            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-xl text-sm font-medium bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <VolumeX className="w-4 h-4" />
                <span>Silenciar</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom Quick Voice Actions */}
        <div className="px-4 sm:px-6 pb-6 sm:pb-8 pt-2 flex flex-col items-center gap-2.5">
          <span className="text-[11px] text-slate-400 text-center">
            Comandos rápidos disponibles por voz o clic:
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {QUICK_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => onQuickVoiceAction(phrase)}
                className="px-3 py-2 min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs text-slate-200 transition-colors cursor-pointer"
              >
                «{phrase}»
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
