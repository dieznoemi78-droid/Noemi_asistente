import { useCallback, useEffect, useRef, useState } from 'react';
import { VoiceConfig } from '../types/assistant';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface VoiceCommandAction {
  type:
    | 'new_chat'
    | 'dark_mode'
    | 'light_mode'
    | 'open_control'
    | 'open_plugins'
    | 'open_settings'
    | 'open_chat'
    | 'switch_ollama'
    | 'switch_hermes'
    | 'switch_builtin'
    | 'mute_tts'
    | 'enable_tts';
  label: string;
}

export function matchSpanishVoiceCommand(transcript: string): VoiceCommandAction | null {
  const clean = transcript
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (/^(nueva conversacion|limpiar chat|nuevo chat|reiniciar chat)$/.test(clean)) {
    return { type: 'new_chat', label: 'Nueva conversación' };
  }
  if (/^(modo oscuro|activar modo oscuro|tema oscuro)$/.test(clean)) {
    return { type: 'dark_mode', label: 'Modo oscuro activado' };
  }
  if (/^(modo claro|activar modo claro|tema claro)$/.test(clean)) {
    return { type: 'light_mode', label: 'Modo claro activado' };
  }
  if (/^(abrir conexiones|panel de control|ir a conexiones|abrir historial)$/.test(clean)) {
    return { type: 'open_control', label: 'Abriendo panel de control' };
  }
  if (/^(abrir plugins|ver plugins|gestionar plugins)$/.test(clean)) {
    return { type: 'open_plugins', label: 'Abriendo plugins' };
  }
  if (/^(abrir ajustes|personalizacion|abrir configuracion)$/.test(clean)) {
    return { type: 'open_settings', label: 'Abriendo personalización' };
  }
  if (/^(volver al chat|abrir chat|ir al chat)$/.test(clean)) {
    return { type: 'open_chat', label: 'Volviendo al chat' };
  }
  if (/^(cambiar a ollama|usar ollama|conectar ollama)$/.test(clean)) {
    return { type: 'switch_ollama', label: 'Motor cambiado a Ollama' };
  }
  if (/^(cambiar a hermes|usar hermes|conectar hermes)$/.test(clean)) {
    return { type: 'switch_hermes', label: 'Motor cambiado a Hermes' };
  }
  if (/^(cambiar a integrado|usar asistente integrado|usar nube)$/.test(clean)) {
    return { type: 'switch_builtin', label: 'Motor cambiado a Integrado' };
  }
  if (/^(silenciar voz|callar|detener voz)$/.test(clean)) {
    return { type: 'mute_tts', label: 'Voz silenciada' };
  }
  if (/^(activar voz|leer respuestas|activar lectura)$/.test(clean)) {
    return { type: 'enable_tts', label: 'Lectura por voz activada' };
  }
  return null;
}

interface UseVoiceAssistantParams {
  voiceConfig: VoiceConfig;
  onFinalTranscript: (text: string) => void;
  onCommandMatched: (action: VoiceCommandAction) => void;
}

export function useVoiceAssistant({
  voiceConfig,
  onFinalTranscript,
  onCommandMatched,
}: UseVoiceAssistantParams) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const speechRecognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!speechSynthesisSupported) return;
    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [speechSynthesisSupported]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        setAudioLevel(Math.min(1, avg / 90));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Mic meter optional if permission denied or headless
    }
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimText('');
    stopAudioMeter();
  }, [stopAudioMeter]);

  const startListening = useCallback(() => {
    if (!speechRecognitionSupported) {
      setVoiceError('Este navegador no soporta reconocimiento de voz Web Speech API.');
      return;
    }
    setVoiceError(null);

    const ctor = (
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    ) as new () => SpeechRecognitionInstance;

    const recognition = new ctor();
    recognition.lang = voiceConfig.language || 'es-ES';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += txt;
        } else {
          interim += txt;
        }
      }
      setInterimText(interim.trim());

      if (finalChunk.trim()) {
        const cleaned = finalChunk.trim();
        if (voiceConfig.wakeCommandsEnabled) {
          const cmd = matchSpanishVoiceCommand(cleaned);
          if (cmd) {
            onCommandMatched(cmd);
            stopListening();
            return;
          }
        }
        onFinalTranscript(cleaned);
        stopListening();
      }
    };

    recognition.onerror = (ev: { error: string }) => {
      if (ev.error === 'not-allowed') {
        setVoiceError('Permiso de micrófono denegado por el navegador.');
      } else if (ev.error !== 'aborted' && ev.error !== 'no-speech') {
        setVoiceError(`Error de micrófono: ${ev.error}`);
      }
      stopListening();
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      stopAudioMeter();
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      void startAudioMeter();
    } catch {
      setVoiceError('No se pudo iniciar la captura de voz.');
      stopListening();
    }
  }, [
    onCommandMatched,
    onFinalTranscript,
    speechRecognitionSupported,
    startAudioMeter,
    stopAudioMeter,
    stopListening,
    voiceConfig.language,
    voiceConfig.wakeCommandsEnabled,
  ]);

  const stopSpeaking = useCallback(() => {
    if (!speechSynthesisSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingMessageId(null);
  }, [speechSynthesisSupported]);

  const speakText = useCallback(
    (text: string, messageId: string) => {
      if (!speechSynthesisSupported) return;
      window.speechSynthesis.cancel();
      const plain = text
        .replace(/```[\s\S]*?```/g, ' bloque de código ')
        .replace(/[`*_#>-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!plain) return;

      const utterance = new SpeechSynthesisUtterance(plain);
      utterance.lang = voiceConfig.language || 'es-ES';
      utterance.rate = voiceConfig.speechRate || 1.0;
      utterance.pitch = voiceConfig.speechPitch || 1.0;

      if (voiceConfig.preferredVoiceName) {
        const match = availableVoices.find((v) => v.name === voiceConfig.preferredVoiceName);
        if (match) utterance.voice = match;
      } else {
        const esVoice = availableVoices.find((v) => v.lang.toLowerCase().startsWith('es'));
        if (esVoice) utterance.voice = esVoice;
      }

      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);
      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [availableVoices, speechSynthesisSupported, voiceConfig]
  );

  useEffect(() => {
    return () => {
      stopListening();
      if (speechSynthesisSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSynthesisSupported, stopListening]);

  return {
    speechRecognitionSupported,
    speechSynthesisSupported,
    isListening,
    interimText,
    voiceError,
    audioLevel,
    speakingMessageId,
    availableVoices,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
