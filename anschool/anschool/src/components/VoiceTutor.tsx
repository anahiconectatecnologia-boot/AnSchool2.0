'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import {
  isRecognitionSupported,
  isSynthesisSupported,
  speak,
  startListening,
  stopSpeaking
} from '@/lib/speech';

interface VoiceTutorProps {
  onTranscript: (text: string) => void;
  onInterim?: (text: string) => void;
  autoSpeak: boolean;
  onAutoSpeakChange: (value: boolean) => void;
  lastTutorText?: string | null;
  disabled?: boolean;
}

export default function VoiceTutor({
  onTranscript,
  onInterim,
  autoSpeak,
  onAutoSpeakChange,
  lastTutorText,
  disabled = false
}: VoiceTutorProps) {
  const [canListen, setCanListen] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setCanListen(isRecognitionSupported());
    setCanSpeak(isSynthesisSupported());
    return () => {
      if (stopRef.current) stopRef.current();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!autoSpeak) {
      stopSpeaking();
      setSpeaking(false);
    }
  }, [autoSpeak]);

  const toggleListening = () => {
    if (listening) {
      if (stopRef.current) stopRef.current();
      setListening(false);
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setHint(null);
    const stop = startListening({
      lang: 'es-MX',
      onInterim: (text) => {
        if (onInterim) onInterim(text);
      },
      onFinal: (text) => onTranscript(text),
      onEnd: () => setListening(false),
      onError: (reason) => {
        setListening(false);
        if (reason === 'not-allowed' || reason === 'service-not-allowed') {
          setHint('Sin permiso de micrófono: usa el teclado.');
        } else if (reason === 'no-speech') {
          setHint('No te escuché, intenta de nuevo.');
        }
      }
    });
    if (stop) {
      stopRef.current = stop;
      setListening(true);
    } else {
      setCanListen(false);
    }
  };

  const readAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!lastTutorText) return;
    const ok = speak(lastTutorText, () => setSpeaking(false));
    setSpeaking(ok);
  };

  if (!canListen && !canSpeak) return null;

  return (
    <div className="flex items-center gap-1.5">
      {canListen && (
        <button
          type="button"
          onClick={toggleListening}
          disabled={disabled}
          aria-pressed={listening}
          aria-label={listening ? 'Detener dictado' : 'Dictar con voz'}
          title={listening ? 'Detener dictado' : 'Dictar con voz'}
          className={`btn !min-h-10 !w-10 !px-0 ${listening ? 'btn-danger anim-pulse-danger' : 'btn-ghost'}`}
        >
          {listening ? <MicOff size={18} aria-hidden="true" className="anim-mic" /> : <Mic size={18} aria-hidden="true" />}
        </button>
      )}
      {canSpeak && (
        <>
          <button
            type="button"
            onClick={readAloud}
            disabled={disabled || !lastTutorText}
            aria-pressed={speaking}
            aria-label={speaking ? 'Detener lectura' : 'Leer la última pista en voz alta'}
            title={speaking ? 'Detener lectura' : 'Leer la última pista'}
            className={`btn !min-h-10 !w-10 !px-0 ${speaking ? 'btn-primary' : 'btn-ghost'}`}
          >
            <Volume2 size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onAutoSpeakChange(!autoSpeak)}
            aria-pressed={autoSpeak}
            aria-label={autoSpeak ? 'Desactivar lectura automática' : 'Activar lectura automática'}
            title={autoSpeak ? 'Lectura automática: activada' : 'Lectura automática: apagada'}
            className={`btn !min-h-10 !w-10 !px-0 ${autoSpeak ? 'btn-primary' : 'btn-ghost'}`}
          >
            {autoSpeak ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
          </button>
        </>
      )}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}
