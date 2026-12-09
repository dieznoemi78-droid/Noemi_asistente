import React, { useState } from 'react';
import { Cpu, Globe, Sparkles } from 'lucide-react';
import { ProviderType } from '../types/assistant';

export const WELCOME_PRISM_IMG = '/src/assets/images/agora_welcome_prism_1796834017481.jpg';
export const OLLAMA_CARD_IMG = '/src/assets/images/engine_ollama_card_1796834017314.jpg';
export const HERMES_CARD_IMG = '/src/assets/images/engine_hermes_card_1796834017240.jpg';
export const CONTROL_BANNER_IMG = '/src/assets/images/control_center_banner_1796834321046.jpg';
export const PLUGIN_BANNER_IMG = '/src/assets/images/plugin_studio_banner_1796834321133.jpg';
export const PERSONALIZATION_BANNER_IMG = '/src/assets/images/personalization_studio_banner_1796834324101.jpg';
export const VOICE_WAVE_IMG = '/src/assets/images/voice_wave_art_1796834321684.jpg';

export const AgoraEmblem: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="agora-grad-a" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--accent-primary)" />
        <stop offset="100%" stopColor="var(--accent-secondary)" />
      </linearGradient>
      <linearGradient id="agora-grad-b" x1="34" y1="4" x2="4" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#ec4899" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="32" height="32" rx="10" fill="url(#agora-grad-a)" />
    <circle cx="15.5" cy="18" r="7.5" stroke="white" strokeWidth="2.2" strokeOpacity="0.92" />
    <circle cx="21.5" cy="18" r="6.5" stroke="url(#agora-grad-b)" strokeWidth="2.2" />
  </svg>
);

export const VisualImageFrame: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackGradient?: string;
  fallbackIcon?: React.ReactNode;
}> = ({
  src,
  alt,
  className = '',
  fallbackGradient = 'from-indigo-600 via-cyan-600 to-emerald-500',
  fallbackIcon,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br ${fallbackGradient} flex items-center justify-center text-white/90 ${className}`}
        role="img"
        aria-label={alt}
      >
        {fallbackIcon || <Sparkles className="w-6 h-6" />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export function getProviderVisualStyle(provider?: ProviderType) {
  switch (provider) {
    case 'ollama':
      return {
        label: 'Ollama',
        accentBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
        accentText: 'text-emerald-700 dark:text-emerald-300',
        accentBorder: 'border-emerald-300/70 dark:border-emerald-700/60',
        barColor: '#10b981',
        gradient: 'from-emerald-500 to-teal-500',
        icon: <Cpu className="w-4 h-4" />,
        image: OLLAMA_CARD_IMG,
      };
    case 'hermes':
      return {
        label: 'Hermes API',
        accentBg: 'bg-amber-500/15 dark:bg-amber-500/20',
        accentText: 'text-amber-700 dark:text-amber-300',
        accentBorder: 'border-amber-300/70 dark:border-amber-700/60',
        barColor: '#f59e0b',
        gradient: 'from-amber-500 to-rose-500',
        icon: <Globe className="w-4 h-4" />,
        image: HERMES_CARD_IMG,
      };
    default:
      return {
        label: 'Integrado',
        accentBg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
        accentText: 'text-indigo-700 dark:text-indigo-300',
        accentBorder: 'border-indigo-300/70 dark:border-indigo-700/60',
        barColor: '#6366f1',
        gradient: 'from-indigo-500 to-cyan-500',
        icon: <Sparkles className="w-4 h-4" />,
        image: WELCOME_PRISM_IMG,
      };
  }
}

export const ProviderDonutChart: React.FC<{
  builtin: number;
  ollama: number;
  hermes: number;
}> = ({ builtin, ollama, hermes }) => {
  const total = builtin + ollama + hermes;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { label: 'Integrado', value: builtin, color: '#6366f1' },
    { label: 'Ollama', value: ollama, color: '#10b981' },
    { label: 'Hermes', value: hermes, color: '#f59e0b' },
  ];

  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
          <circle
            cx="55"
            cy="55"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="12"
            className="text-slate-100 dark:text-slate-800"
          />
          {total > 0 &&
            segments.map((seg) => {
              const len = (seg.value / total) * circumference;
              const currentOffset = offset;
              offset += len;
              if (seg.value === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${len} ${circumference - len}`}
                  strokeDashoffset={-currentOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-lg font-bold tabular-nums text-slate-900 dark:text-white">
            {total}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400">msgs</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2 text-xs">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={seg.label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-slate-700 dark:text-slate-300">{seg.label}</span>
              </div>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {seg.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
