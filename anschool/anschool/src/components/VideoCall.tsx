'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  CameraOff,
  Hand,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  PenTool,
  PhoneOff,
  SendHorizontal,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import type { ChatMessage, TutorResponse } from '@/types/anschool';
import type { PracticeExercise } from '@/types/notebook';
import MathText from '@/components/MathText';
import TutorAvatar from '@/components/TutorAvatar';
import { PROVIDER_BADGE } from '@/components/SocraticChat';
import { askTutor, compressImage, evaluateMicro } from '@/lib/aiAdapter';
import { useApp } from '@/lib/appContext';
import { createCallEngine, type CallEngine, type CallPhase } from '@/lib/callEngine';
import { getStoredKeys } from '@/lib/aiAdapter';
import { getExercise, memoryGreeting, recordTutorResult } from '@/lib/notebooks';
import { isRecognitionSupported, pickVoice, toSpokenText, whenVoicesReady, type VoiceGender } from '@/lib/speech';
import { uid } from '@/lib/textUtils';

const VOICE_KEY = 'anschool-call-voice';
const HD_KEY = 'anschool-call-hd';

const PHASE_LABEL: Record<CallPhase, string> = {
  idle: 'En pausa',
  listening: 'Te escucho…',
  thinking: 'Pensando…',
  speaking: 'Hablando'
};

function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {

  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function VideoCall({ exerciseId }: { exerciseId?: string | null }) {
  const { level, addXp, recordError, refreshMemory, memory, notify } = useApp();
  const [stage, setStage] = useState<'lobby' | 'live'>('lobby');
  const [voice, setVoice] = useState<VoiceGender>('female');
  const [hd, setHd] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [interim, setInterim] = useState('');
  const [caption, setCaption] = useState<ChatMessage | null>(null);
  const [lastUser, setLastUser] = useState('');
  const [typing, setTyping] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [exercise, setExercise] = useState<PracticeExercise | null>(null);
  const [camBusy, setCamBusy] = useState(false);
  const [canRecognize, setCanRecognize] = useState(true);
  const [micMeter, setMicMeter] = useState(0);

  const engineRef = useRef<CallEngine | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const intentosRef = useRef(0);
  const pendingImageRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelRef = useRef<() => number>(() => 0);
  const exerciseRef = useRef<PracticeExercise | null>(null);
  const memoryRef = useRef(memory);
  const levelStateRef = useRef(level);

  useEffect(() => {
    memoryRef.current = memory;
  }, [memory]);
  useEffect(() => {
    levelStateRef.current = level;
  }, [level]);
  useEffect(() => {
    exerciseRef.current = exercise;
  }, [exercise]);

  useEffect(() => {
    const v = readPref(VOICE_KEY);
    if (v === 'female' || v === 'male') setVoice(v);
    setHd(readPref(HD_KEY) === '1');
    setCanRecognize(isRecognitionSupported());
  }, []);

  useEffect(() => {
    if (!exerciseId) return;
    void getExercise(exerciseId).then((ex) => setExercise(ex ?? null));
  }, [exerciseId]);

  const showBanner = useCallback((message: string) => {
    setBanner(message);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 6000);
  }, []);

  const stopCamera = useCallback(() => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } } });
      camStreamRef.current = stream;
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (camOn && videoRef.current && camStreamRef.current) {
      videoRef.current.srcObject = camStreamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [camOn, stage]);

  const toggleCamera = async () => {
    if (camOn) {
      stopCamera();
      setCamOn(false);
      return;
    }
    setCamBusy(true);
    const ok = await startCamera();
    setCamBusy(false);
    if (ok) setCamOn(true);
    else showBanner('No pude abrir la cámara. Revisa el permiso del navegador.');
  };

  const handleUtterance = useCallback(
    async (text: string): Promise<string | null> => {
      const history = messagesRef.current;
      const last = history[history.length - 1];
      const lastMicro = last && last.role === 'tutor' && last.tutorData?.micro_pregunta ? last.tutorData.micro_pregunta : null;
      const microResult = lastMicro ? evaluateMicro(lastMicro, text) : null;
      const intentos = intentosRef.current;
      const hintLevel = Math.min(3, intentos + 1) as 1 | 2 | 3;
      const previousTutor = [...history].reverse().find((m) => m.role === 'tutor' && m.tutorData);
      const newEpisode = intentos === 0 || !previousTutor?.tutorData?.tipo_error;
      const image = pendingImageRef.current;
      pendingImageRef.current = null;
      const ex = exerciseRef.current;

      const userMessage: ChatMessage = { id: uid('u'), role: 'user', content: text, imageUrl: image ?? undefined, timestamp: Date.now() };
      messagesRef.current = [...history, userMessage];

      const result = await askTutor({
        mode: 'llamada',
        nivel: levelStateRef.current,
        userText: text,
        imageDataUrl: image,
        history,
        hintLevel,
        intentos,
        sessionId: 'llamada',
        microResult,
        lastMicro: lastMicro
          ? { enunciado: lastMicro.enunciado, respuesta_esperada_patron: lastMicro.respuesta_esperada_patron }
          : null,
        exerciseContext: ex ? ex.enunciado : null
      });
      const response: TutorResponse = { ...result.response };
      const resolved = response.es_correcto || microResult === 'correct';
      const spoken = response.micro_pregunta
        ? `${response.mensaje_socratico} ${response.micro_pregunta.enunciado}`
        : response.mensaje_socratico;
      const tutorMessage: ChatMessage = {
        id: uid('t'),
        role: 'tutor',
        content: response.mensaje_socratico,
        timestamp: Date.now(),
        tutorData: response
      };
      messagesRef.current = [...messagesRef.current, tutorMessage];
      intentosRef.current = resolved ? 0 : intentos + 1;
      setCaption(tutorMessage);

      if (response.xp_ganado > 0) addXp(response.xp_ganado);
      if (!response.es_correcto && response.tipo_error && newEpisode) recordError(response.tipo_error);
      void recordTutorResult({
        source: 'llamada',
        nivel: levelStateRef.current,
        response,
        newEpisode,
        exerciseId: ex?.id ?? null,
        notebookId: ex?.notebookId ?? null
      }).then(refreshMemory);
      return spoken;
    },
    [addXp, recordError, refreshMemory]
  );

  const buildEngine = useCallback(
    (initialVoice: VoiceGender, initialHd: boolean): CallEngine => {
      const engine = createCallEngine({
        voice: initialVoice,
        hd: initialHd,
        getUserKey: () => getStoredKeys()['google-ai-studio'] ?? '',
        handleUtterance,
        onPhase: setPhase,
        onInterim: setInterim,
        onUserText: (t) => {
          setLastUser(t);
          setInterim('');
        },
        onInterrupted: () => showBanner('Te escucho: te interrumpí a Anschool para que hables.'),
        onNotice: showBanner
      });
      levelRef.current = () => engine.getOutputLevel();
      return engine;
    },
    [handleUtterance, showBanner]
  );

  const introText = useMemo(() => {
    const name = voice === 'female' ? 'tu compañera' : 'tu compañero';
    const base = `¡Hola! Mi nombre es Anschool, tu IA de estudio personal, ${name} para aprender matemáticas. Estoy aquí para guiarte paso a paso, darte pistas y explicarte mejor cualquier tema, pero nunca te voy a dar la respuesta completa, porque lo importante es que aprendas a pensar.`;
    if (exercise) {
      return `${base} Veo que traes este ejercicio: ${toSpokenText(exercise.enunciado)}. ¿Cuál sería tu primer paso?`;
    }
    const memo = memoryGreeting(memory);
    return `${base} ${memo ? `${memo} ` : ''}¿Qué quieres practicar hoy?`;
  }, [voice, exercise, memory]);

  const startCall = async () => {
    if (starting) return;
    setStarting(true);
    messagesRef.current = [];
    intentosRef.current = 0;
    setCaption(null);
    setLastUser('');
    setSeconds(0);
    const engine = buildEngine(voice, hd);
    engineRef.current = engine;
    engine.setSpeaker(speakerOn);
    await engine.start(micOn);
    setStage('live');
    setStarting(false);
    const intro: ChatMessage = {
      id: uid('t'),
      role: 'tutor',
      content: introText,
      timestamp: Date.now()
    };
    setCaption(intro);
    void engine.say(introText);
  };

  const endCall = useCallback(() => {
    engineRef.current?.stop();
    engineRef.current = null;
    stopCamera();
    setCamOn(false);
    setStage('lobby');
    setPhase('idle');
    setInterim('');
  }, [stopCamera]);

  useEffect(
    () => () => {
      engineRef.current?.stop();
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (bannerTimer.current) clearTimeout(bannerTimer.current);
    },
    []
  );

  useEffect(() => {
    if (stage !== 'live') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    const meter = setInterval(() => setMicMeter(engineRef.current?.getMicLevel() ?? 0), 90);
    return () => {
      clearInterval(t);
      clearInterval(meter);
    };
  }, [stage]);

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    engineRef.current?.setMic(next);
    if (stage === 'live') showBanner(next ? 'Micrófono activado' : 'Micrófono apagado: puedes escribir tus mensajes');
  };

  const toggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    engineRef.current?.setSpeaker(next);
  };

  const changeVoice = (next: VoiceGender) => {
    setVoice(next);
    writePref(VOICE_KEY, next);
    engineRef.current?.setVoice(next);
    if (stage === 'live' && engineRef.current) {
      void engineRef.current.say(`Listo, ahora te hablo con voz de ${next === 'female' ? 'mujer' : 'hombre'}. ¿Seguimos?`);
    }
  };

  const toggleHd = () => {
    const next = !hd;
    setHd(next);
    writePref(HD_KEY, next ? '1' : '0');
    engineRef.current?.setHd(next);
  };

  const preview = async (gender: VoiceGender) => {
    if (!('speechSynthesis' in window)) return;
    await whenVoicesReady();
    window.speechSynthesis.cancel();
    const picked = pickVoice(gender);
    const u = new SpeechSynthesisUtterance('Hola, mi nombre es Anschool, tu IA de estudio personal.');
    u.lang = picked.voice?.lang ?? 'es-MX';
    if (picked.voice) u.voice = picked.voice;
    u.pitch = picked.pitch;
    u.rate = picked.rate;
    window.speechSynthesis.speak(u);
  };

  const showNotebook = async () => {
    const video = videoRef.current;
    if (!camOn || !video || video.videoWidth === 0) {
      showBanner('Enciende la cámara para mostrarme tu cuaderno.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) return;
    pendingImageRef.current = await compressImage(blob);
    engineRef.current?.submitText('Mira mi cuaderno por favor, ¿qué ves y dónde me equivoqué?');
  };

  const sendTyped = () => {
    const t = textInput.trim();
    if (!t) return;
    setTextInput('');
    engineRef.current?.submitText(t);
  };

  const data = caption?.tutorData;
  const speaking = phase === 'speaking';
  const getLevel = useCallback(() => levelRef.current(), []);

  if (stage === 'lobby') {
    return (
      <div className="call-stage fixed inset-0 z-[60] overflow-y-auto text-[var(--ink)]">
        <div className="mx-auto flex min-h-full max-w-xl flex-col items-center gap-5 px-4 py-8">
          <div className="flex w-full items-center">
            <Link href="/" className="btn btn-ghost !min-h-9 !px-3 text-xs">
              <X size={15} aria-hidden="true" />
              Salir
            </Link>
            <span className="chip ml-auto">
              <Video size={12} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              Videollamada
            </span>
          </div>

          <div className="relative">
            <TutorAvatar gender={voice} phase="idle" getLevel={getLevel} size={250} />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-black tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              Habla con <span style={{ color: 'var(--accent)' }}>Anschool</span>
            </h1>
            <p className="mt-1 text-sm text-muted">
              {exercise ? 'Trabajaremos tu ejercicio por voz.' : 'Tu IA de estudio personal: te guía paso a paso, sin darte la respuesta.'}
            </p>
          </div>

          <div className="card w-full space-y-4 p-4">
            <div>
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Voz del tutor</h2>
              <div className="grid grid-cols-2 gap-2">
                {(['female', 'male'] as const).map((g) => (
                  <div key={g} className="flex gap-1">
                    <button
                      type="button"
                      className={`btn flex-1 ${voice === g ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => changeVoice(g)}
                      aria-pressed={voice === g}
                    >
                      {g === 'female' ? 'Voz de mujer' : 'Voz de hombre'}
                    </button>
                    <button type="button" className="btn btn-ghost !px-2.5" onClick={() => void preview(g)} aria-label={`Escuchar ${g === 'female' ? 'voz de mujer' : 'voz de hombre'}`}>
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={`btn ${micOn ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setMicOn((v) => !v)}
                aria-pressed={micOn}
              >
                {micOn ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}
                Micrófono {micOn ? 'activado' : 'apagado'}
              </button>
              <button
                type="button"
                className={`btn ${camOn ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => void toggleCamera()}
                aria-pressed={camOn}
                disabled={camBusy}
              >
                {camOn ? <Camera size={16} aria-hidden="true" /> : <CameraOff size={16} aria-hidden="true" />}
                Cámara {camOn ? 'activada' : 'apagada'}
              </button>
            </div>

            {camOn && (
              <video ref={videoRef} muted playsInline className="mx-auto aspect-video w-full max-w-xs rounded-2xl border border-line bg-black object-cover" style={{ transform: 'scaleX(-1)' }} />
            )}

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-card-2 p-3">
              <input type="checkbox" checked={hd} onChange={toggleHd} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-extrabold">
                  <Sparkles size={14} aria-hidden="true" style={{ color: 'var(--accent)' }} />
                  Voz HD de Gemini (opcional)
                </span>
                <span className="block text-xs text-muted">
                  Más natural y con la misma voz en cualquier dispositivo. Requiere tu llave de Gemini; si falla, uso la voz del navegador.
                </span>
              </span>
            </label>

            {!canRecognize && (
              <p className="rounded-xl border px-3 py-2 text-xs font-bold" style={{ borderColor: 'var(--warn)', color: 'var(--warn)' }}>
                Tu navegador no ofrece dictado por voz. Usa Chrome, Edge o Safari para hablar; aquí podrás escribir y Anschool te responderá hablando.
              </p>
            )}
            <p className="text-xs text-muted">
              Consejo: usa audífonos para que puedas interrumpir a Anschool sin que escuche su propia voz. Tu cámara solo se
              ve en tu pantalla; nunca se envía, salvo la foto que tú elijas mostrar.
            </p>
          </div>

          <button type="button" className="btn btn-pink-solid !min-h-14 w-full !text-base" onClick={() => void startCall()} disabled={starting}>
            {starting ? <Loader2 size={20} aria-hidden="true" className="anim-spin" /> : <Video size={20} aria-hidden="true" />}
            Iniciar videollamada
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="call-stage fixed inset-0 z-[60] flex flex-col text-[var(--ink)]">
      <header className="safe-top flex items-center gap-3 px-4 py-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card/80 px-3 py-1.5 text-xs font-extrabold backdrop-blur">
          <span className="h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: '#22c55e' }} />
          En llamada · {formatTime(seconds)}
        </span>
        <span
          className="chip"
          style={{ color: phase === 'speaking' ? 'var(--accent)' : phase === 'thinking' ? 'var(--warn)' : 'var(--ink)' }}
          role="status"
          aria-live="polite"
        >
          {phase === 'thinking' && <Loader2 size={12} aria-hidden="true" className="anim-spin" />}
          {PHASE_LABEL[phase]}
        </span>
        <span className="chip ml-auto hidden sm:inline-flex">{voice === 'female' ? '♀ Voz de mujer' : '♂ Voz de hombre'}{hd ? ' · HD' : ''}</span>
      </header>

      {banner && (
        <div className="anim-slide-down mx-auto mb-1 max-w-md rounded-2xl border border-line bg-card px-4 py-2 text-center text-xs font-bold" role="status">
          {banner}
        </div>
      )}

      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-hidden px-4">
        <TutorAvatar gender={voice} phase={phase} getLevel={getLevel} size={Math.min(320, typeof window !== 'undefined' ? window.innerWidth * 0.7 : 320)} />
        <p className="text-sm font-extrabold" style={{ fontFamily: 'var(--font-display)' }}>
          Anschool <span className="text-muted">· tu IA de estudio personal</span>
        </p>

        {phase === 'listening' && (
          <div className="flex h-6 items-end gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <span key={i} className="wave-bar" style={{ animationDelay: `${i * 0.1}s`, height: `${6 + micMeter * 24 * (0.6 + (i % 3) * 0.2)}px`, animationPlayState: micMeter > 0.05 ? 'running' : 'paused' }} />
            ))}
          </div>
        )}

        {camOn && (
          <div className="absolute bottom-2 right-3 w-28 overflow-hidden rounded-2xl border-2 shadow-xl sm:w-40" style={{ borderColor: 'var(--accent)' }}>
            <video ref={videoRef} muted playsInline className="aspect-[3/4] w-full bg-black object-cover" style={{ transform: 'scaleX(-1)' }} />
          </div>
        )}
      </main>

      <section className="mx-auto w-full max-w-2xl px-4" aria-label="Subtítulos">
        <div className="card max-h-[34vh] space-y-2 overflow-y-auto p-3 text-sm">
          {lastUser && (
            <p className="text-xs text-muted">
              <span className="font-extrabold">Tú:</span> {lastUser}
            </p>
          )}
          {interim && (
            <p className="text-sm font-bold italic" style={{ color: 'var(--accent)' }}>
              {interim}…
            </p>
          )}
          {caption && (
            <div>
              {data && (
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span className="badge-ai" title={data.model_used ?? ''}>
                    {PROVIDER_BADGE[data.provider_used ?? 'offline-fallback']}
                  </span>
                  <span className="badge-ai">Pista {data.nivel_pista}/3</span>
                  {data.xp_ganado > 0 && (
                    <span className="badge-ai" style={{ color: 'var(--accent)' }}>
                      +{data.xp_ganado} XP
                    </span>
                  )}
                </div>
              )}
              <MathText text={caption.content} />
              {data?.micro_pregunta && (
                <div className="mt-2 space-y-1.5">
                  <MathText text={data.micro_pregunta.enunciado} className="text-xs text-muted" />
                  {data.micro_pregunta.opciones && (
                    <div className="flex flex-wrap gap-1.5">
                      {data.micro_pregunta.opciones.map((o) => (
                        <button
                          key={o}
                          type="button"
                          className="btn btn-ghost !min-h-8 !px-2.5 text-xs"
                          onClick={() => engineRef.current?.submitText(o)}
                        >
                          <MathText as="span" text={o.includes('$') ? o : `$${o}$`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        {typing && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendTyped();
            }}
          >
            <input className="input" value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Escribe tu mensaje…" aria-label="Mensaje escrito" autoFocus />
            <button type="submit" className="btn btn-primary !w-11 shrink-0 !px-0" aria-label="Enviar" disabled={!textInput.trim()}>
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </form>
        )}
      </section>

      <footer className="safe-bottom mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 px-4 pt-3">
        <RoundButton active={micOn} danger={!micOn} label={micOn ? 'Apagar micrófono' : 'Activar micrófono'} onClick={toggleMic}>
          {micOn ? <Mic size={22} aria-hidden="true" /> : <MicOff size={22} aria-hidden="true" />}
        </RoundButton>
        <RoundButton active={camOn} label={camOn ? 'Apagar cámara' : 'Encender cámara'} onClick={() => void toggleCamera()} disabled={camBusy}>
          {camOn ? <Camera size={22} aria-hidden="true" /> : <CameraOff size={22} aria-hidden="true" />}
        </RoundButton>
        <RoundButton active={speakerOn} label={speakerOn ? 'Silenciar voz de Anschool' : 'Activar voz de Anschool'} onClick={toggleSpeaker}>
          {speakerOn ? <Volume2 size={22} aria-hidden="true" /> : <VolumeX size={22} aria-hidden="true" />}
        </RoundButton>
        <RoundButton
          active={speaking}
          label="Interrumpir a Anschool"
          onClick={() => engineRef.current?.interrupt()}
          disabled={!speaking}
        >
          <Hand size={22} aria-hidden="true" />
        </RoundButton>
        <RoundButton active={typing} label="Escribir en vez de hablar" onClick={() => setTyping((v) => !v)}>
          <Keyboard size={22} aria-hidden="true" />
        </RoundButton>
        {camOn && (
          <button type="button" className="btn btn-ghost !min-h-12 text-xs" onClick={() => void showNotebook()}>
            <Camera size={16} aria-hidden="true" />
            Mostrar mi cuaderno
          </button>
        )}
        <div className="flex gap-1" role="group" aria-label="Cambiar voz">
          <button type="button" className={`btn !min-h-12 !px-3 text-xs ${voice === 'female' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => changeVoice('female')} aria-pressed={voice === 'female'}>
            ♀
          </button>
          <button type="button" className={`btn !min-h-12 !px-3 text-xs ${voice === 'male' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => changeVoice('male')} aria-pressed={voice === 'male'}>
            ♂
          </button>
        </div>
        <Link href="/pizarra" className="btn btn-ghost !min-h-12 text-xs" onClick={() => engineRef.current?.stop()}>
          <PenTool size={16} aria-hidden="true" />
          Pizarra
        </Link>
        <button
          type="button"
          onClick={endCall}
          className="flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform hover:scale-105"
          style={{ backgroundColor: '#e11d48' }}
          aria-label="Terminar llamada"
          title="Terminar llamada"
        >
          <PhoneOff size={22} aria-hidden="true" />
        </button>
      </footer>
      <p className="px-4 pb-2 text-center text-[0.65rem] text-muted">
        Habla cuando quieras: si me interrumpes mientras hablo, me callo y te escucho.
        {!canRecognize && ' (Este navegador no tiene dictado: usa el teclado.)'}
      </p>
    </div>
  );
}

function RoundButton({
  children,
  active,
  danger = false,
  label,
  onClick,
  disabled = false
}: {
  children: React.ReactNode;
  active: boolean;
  danger?: boolean;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className="flex h-14 w-14 items-center justify-center rounded-full border transition-transform hover:scale-105 disabled:opacity-40"
      style={{
        backgroundColor: danger ? 'var(--danger)' : active ? 'var(--accent)' : 'var(--card-2)',
        color: danger || active ? '#0a0a0c' : 'var(--ink)',
        borderColor: danger ? 'var(--danger)' : active ? 'var(--accent)' : 'var(--line)'
      }}
    >
      {children}
    </button>
  );
}
