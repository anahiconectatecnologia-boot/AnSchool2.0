'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  ImagePlus,
  Keyboard,
  Lightbulb,
  Loader2,
  RotateCcw,
  SendHorizontal,
  Shuffle,
  Volume2,
  WifiOff,
  X
} from 'lucide-react';
import type {
  AIProviderName,
  ChatMessage,
  EducationLevel,
  TutorResponse,
  Visual3DConfig
} from '@/types/anschool';
import type { ProviderAttempt } from '@/types/api';
import MathText from '@/components/MathText';
import VoiceTutor from '@/components/VoiceTutor';
import { PROVIDER_LABEL } from '@/components/ApiKeyModal';
import { CATEGORY_LABEL } from '@/components/ErrorRadar';
import { askTutor, compressImage, evaluateMicro } from '@/lib/aiAdapter';
import { saveChat } from '@/lib/db';
import { speak } from '@/lib/speech';
import { uid } from '@/lib/textUtils';
import { useApp } from '@/lib/appContext';
import type { SyncedResult } from '@/lib/aiAdapter';

export const PROVIDER_BADGE: Record<AIProviderName, string> = {
  'google-ai-studio': '🟢 Gemini',
  groq: '⚡ Groq',
  'nvidia-nim': '🟩 NVIDIA NIM',
  openrouter: '🔀 OpenRouter',
  'offline-fallback': '📴 Offline'
};

const HINT_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Pista conceptual',
  2: 'Pista focalizada',
  3: 'Andamiaje'
};

const MATH_KEYS: Array<{ label: string; insert: string }> = [
  { label: 'x', insert: 'x' },
  { label: 'x²', insert: '^2' },
  { label: 'xⁿ', insert: '^' },
  { label: '√', insert: '√(' },
  { label: 'π', insert: 'π' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: '+', insert: '+' },
  { label: '−', insert: '-' },
  { label: '×', insert: '*' },
  { label: '÷', insert: '/' },
  { label: '=', insert: '=' },
  { label: '≠', insert: '≠' },
  { label: '≤', insert: '≤' },
  { label: '≥', insert: '≥' },
  { label: '∫', insert: '∫' },
  { label: '∑', insert: '∑' }
];

const QUICK_PROMPTS = ['Dame otra pista', 'Explícamelo de otra forma', 'Muéstrame esto en 3D'];

interface SocraticChatProps {
  sessionId: string;
  nivel: EducationLevel;
  initialMessages: ChatMessage[];
  initialIntentos: number;
  presetId?: string | null;
  currentVisual: Visual3DConfig | null;
  onVisualChange: (config: Visual3DConfig | null) => void;
  onReset: () => void;
  exerciseContext?: string | null;
  resetLabel?: string;
  onTutorResult?: (info: { response: TutorResponse; resolved: boolean; newEpisode: boolean }) => void;
}

export default function SocraticChat({
  sessionId,
  nivel,
  initialMessages,
  initialIntentos,
  presetId,
  currentVisual,
  onVisualChange,
  onReset,
  exerciseContext,
  resetLabel,
  onTutorResult
}: SocraticChatProps) {
  const { addXp, recordError, markLesson, setLessonProgress, online } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [intentos, setIntentos] = useState(initialIntentos);
  const [input, setInput] = useState('');
  const [interim, setInterim] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simulateNext, setSimulateNext] = useState(false);
  const [attempts, setAttempts] = useState<ProviderAttempt[]>([]);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const autoSpeakRef = useRef(autoSpeak);
  const messagesRef = useRef(messages);
  const currentVisualRef = useRef(currentVisual);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    currentVisualRef.current = currentVisual;
  }, [currentVisual]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void saveChat(sessionId, messages, { intentos, presetId: presetId ?? null });
    }, 400);
    return () => clearTimeout(timer);
  }, [messages, intentos, sessionId, presetId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  useEffect(() => {
    const tutorTurns = messages.filter((m) => m.role === 'tutor' && m.tutorData);
    const solved = tutorTurns.filter((m) => m.tutorData?.es_correcto).length;
    const userTurns = messages.filter((m) => m.role === 'user').length;
    setLessonProgress(Math.min(1, userTurns * 0.12 + solved * 0.38));
    return () => setLessonProgress(0);
  }, [messages, setLessonProgress]);

  useEffect(() => {
    const onSynced = (event: Event) => {
      const detail = (event as CustomEvent<SyncedResult[]>).detail ?? [];
      const mine = detail.filter((d) => d.item.sessionId === sessionId && d.result.response);
      if (mine.length === 0) return;
      setMessages((prev) => [
        ...prev,
        ...mine.map<ChatMessage>((d) => {
          const response = d.result.response as TutorResponse;
          return {
            id: `sync-${d.item.id ?? uid('s')}`,
            role: 'tutor',
            content: `Revisión en línea de tu consulta sin conexión: ${response.mensaje_socratico}`,
            timestamp: Date.now(),
            tutorData: response
          };
        })
      ]);
      const last = mine[mine.length - 1].result.response;
      if (last?.visual_3d_config) onVisualChange(last.visual_3d_config);
    };
    window.addEventListener('anschool:synced', onSynced);
    return () => window.removeEventListener('anschool:synced', onSynced);
  }, [sessionId, onVisualChange]);

  const lastTutorMessage = useMemo(
    () => [...messages].reverse().find((m) => m.role === 'tutor' && m.tutorData) ?? null,
    [messages]
  );

  const nextHintLevel = Math.min(3, intentos + 1) as 1 | 2 | 3;

  const send = useCallback(
    async (rawText: string, imageOverride?: string | null) => {
      const text = rawText.trim();
      const image = imageOverride !== undefined ? imageOverride : pendingImage;
      if ((!text && !image) || loading) return;
      setError(null);

      const history = messagesRef.current;
      const last = history[history.length - 1];
      const lastMicro =
        last && last.role === 'tutor' && last.tutorData?.micro_pregunta ? last.tutorData.micro_pregunta : null;
      const microResult = lastMicro && text ? evaluateMicro(lastMicro, text) : null;
      const hintLevel = Math.min(3, intentos + 1) as 1 | 2 | 3;
      const previousTutor = [...history].reverse().find((m) => m.role === 'tutor' && m.tutorData);
      const newEpisode = intentos === 0 || !previousTutor?.tutorData?.tipo_error;

      const userMessage: ChatMessage = {
        id: uid('u'),
        role: 'user',
        content: text || 'Te comparto mi apunte para que lo revises.',
        imageUrl: image ?? undefined,
        timestamp: Date.now()
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput('');
      setInterim('');
      setPendingImage(null);
      setLoading(true);
      const simulate = simulateNext;
      setSimulateNext(false);

      const result = await askTutor({
        nivel,
        userText: text,
        imageDataUrl: image,
        history,
        hintLevel,
        intentos,
        sessionId,
        presetId,
        microResult,
        lastMicro: lastMicro
          ? { enunciado: lastMicro.enunciado, respuesta_esperada_patron: lastMicro.respuesta_esperada_patron }
          : null,
        currentVisual: currentVisualRef.current,
        exerciseContext,
        simulateFailNext: simulate
      });

      const response: TutorResponse = { ...result.response };
      if (microResult === 'correct') {
        response.xp_ganado = Math.max(response.xp_ganado, 15);
      }
      const resolved = response.es_correcto || microResult === 'correct';

      const tutorMessage: ChatMessage = {
        id: uid('t'),
        role: 'tutor',
        content: response.mensaje_socratico,
        timestamp: Date.now(),
        tutorData: response
      };
      setMessages((prev) => [...prev, tutorMessage]);
      setAttempts(result.attempts);
      setIntentos(resolved ? 0 : intentos + 1);
      setLoading(false);

      if (response.xp_ganado > 0) addXp(response.xp_ganado);
      if (!response.es_correcto && response.tipo_error && newEpisode) recordError(response.tipo_error);
      if (resolved) markLesson(`practica-${nivel}`);
      if (response.visual_3d_config) onVisualChange(response.visual_3d_config);
      if (onTutorResult) onTutorResult({ response, resolved, newEpisode });

      if (autoSpeakRef.current) {
        const extra = response.micro_pregunta ? ` ${response.micro_pregunta.enunciado}` : '';
        speak(`${response.mensaje_socratico}${extra}`);
      }
    },
    [pendingImage, loading, intentos, simulateNext, nivel, sessionId, presetId, exerciseContext, onTutorResult, addXp, recordError, markLesson, onVisualChange]
  );

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Selecciona un archivo de imagen.');
      return;
    }
    setCompressing(true);
    setError(null);
    try {
      const dataUrl = await compressImage(file);
      setPendingImage(dataUrl);
    } catch {
      setError('No pude procesar esa imagen. Intenta con otra foto.');
    } finally {
      setCompressing(false);
    }
  };

  const insertSymbol = (symbol: string) => {
    const el = textareaRef.current;
    if (!el) {
      setInput((v) => v + symbol);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const next = input.slice(0, start) + symbol + input.slice(end);
    setInput(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + symbol.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  const lastIndex = messages.length - 1;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Lightbulb size={16} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <span className="text-sm font-extrabold">Tutor socrático</span>
        <div
          className="ml-2 flex items-center gap-1"
          title="Escalera de pistas: la siguiente respuesta usará este nivel"
          aria-label={`Próxima pista: nivel ${nextHintLevel}`}
        >
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className="h-2.5 w-2.5 rounded-full border"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: n <= nextHintLevel ? 'var(--accent)' : 'transparent'
              }}
            />
          ))}
        </div>
        <button type="button" className="btn btn-ghost ml-auto !min-h-8 !px-2.5 !py-1 text-xs" onClick={onReset}>
          <RotateCcw size={14} aria-hidden="true" />
          <span className="hidden sm:inline">{resetLabel ?? 'Nuevo ejercicio'}</span>
        </button>
      </div>

      {!online && (
        <div
          className="flex items-center gap-2 px-3 py-2 text-xs font-bold"
          style={{ backgroundColor: 'var(--card-2)', color: 'var(--warn)' }}
          role="status"
        >
          <WifiOff size={14} aria-hidden="true" />
          Sin conexión: responde el tutor local y tus consultas se sincronizarán al volver internet.
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
        {messages.length === 0 && (
          <div className="card-flat anim-fade-up mx-auto mt-6 max-w-md p-5 text-center">
            <Camera size={28} aria-hidden="true" className="mx-auto mb-2" style={{ color: 'var(--accent)' }} />
            <p className="text-sm font-extrabold">Sube una foto de tu ejercicio o escribe tu procedimiento</p>
            <p className="mt-1 text-xs text-muted">
              Encontraré el paso exacto donde se rompe la lógica y te guiaré con preguntas, sin regalarte la respuesta.
            </p>
          </div>
        )}

        {messages.map((m, index) => {
          if (m.role === 'system') {
            return (
              <div key={m.id} className="text-center text-xs font-bold text-muted">
                {m.content}
              </div>
            );
          }
          if (m.role === 'user') {
            return (
              <div key={m.id} className="anim-fade-up flex justify-end">
                <div className="bubble-user max-w-[88%] space-y-2 px-3.5 py-2.5 text-sm sm:max-w-[75%]">
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Foto de los apuntes del alumno"
                      className="max-h-56 w-full rounded-xl bg-white object-contain"
                    />
                  )}
                  <MathText text={m.content} />
                </div>
              </div>
            );
          }
          const data = m.tutorData;
          const isLast = index === lastIndex;
          const hasError = data && !data.es_correcto && data.paso_con_error;
          return (
            <div key={m.id} className="anim-fade-up flex justify-start">
              <div
                className={`bubble-tutor max-w-[94%] space-y-2.5 px-3.5 py-3 text-sm sm:max-w-[82%] ${
                  hasError ? 'bubble-error' : ''
                }`}
              >
                {data && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge-ai" title={`Motor de IA que respondió este turno${data.model_used ? ` · ${data.model_used}` : ''}`}>
                      {PROVIDER_BADGE[data.provider_used ?? 'offline-fallback']}
                    </span>
                    <span className="badge-ai">
                      {HINT_LABEL[data.nivel_pista]} · {data.nivel_pista}/3
                    </span>
                    {data.xp_ganado > 0 && (
                      <span className="badge-ai" style={{ color: 'var(--accent)' }}>
                        +{data.xp_ganado} XP
                      </span>
                    )}
                  </div>
                )}

                <MathText text={m.content} />

                {data && data.transcripcion.trim() && (
                  <details className="card-flat px-3 py-2">
                    <summary className="cursor-pointer text-xs font-extrabold text-muted">
                      Lo que leí de tus apuntes
                    </summary>
                    <MathText text={data.transcripcion} className="mt-2 text-sm" />
                  </details>
                )}

                {hasError && data && (
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ borderColor: 'var(--danger)', backgroundColor: 'color-mix(in srgb, var(--danger) 10%, transparent)' }}
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold" style={{ color: 'var(--danger)' }}>
                      <AlertTriangle size={14} aria-hidden="true" />
                      Paso donde se desvía
                      {data.tipo_error && <span className="chip !py-0">{CATEGORY_LABEL[data.tipo_error]}</span>}
                    </div>
                    <MathText text={data.paso_con_error ?? ''} className="math-error" />
                  </div>
                )}

                {data?.es_correcto && (
                  <div
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)', color: 'var(--accent)' }}
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    ¡Paso razonado correctamente!
                  </div>
                )}

                {data?.micro_pregunta && (
                  <div className="card-flat space-y-2 px-3 py-2.5">
                    <div className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>
                      Micro-reto
                    </div>
                    <MathText text={data.micro_pregunta.enunciado} />
                    {data.micro_pregunta.opciones && data.micro_pregunta.opciones.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {data.micro_pregunta.opciones.map((option) => (
                          <button
                            key={option}
                            type="button"
                            className="btn btn-ghost !min-h-9"
                            disabled={!isLast || loading}
                            onClick={() => void send(option)}
                          >
                            <MathText as="span" text={option.includes('$') ? option : `$${option}$`} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      isLast && <p className="text-xs text-muted">Escribe tu respuesta abajo.</p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {data?.visual_3d_config && (
                    <button
                      type="button"
                      className="btn btn-ghost !min-h-8 !px-2.5 !py-1 text-xs"
                      onClick={() => onVisualChange(data.visual_3d_config ?? null)}
                    >
                      <Box size={14} aria-hidden="true" />
                      Ver en 3D
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost !min-h-8 !px-2.5 !py-1 text-xs"
                    onClick={() => speak(m.content)}
                    aria-label="Leer en voz alta"
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    Leer
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start" role="status" aria-label="El tutor está pensando">
            <div className="bubble-tutor px-4 py-3">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="safe-bottom space-y-2 border-t border-line px-3 pt-2">
        {attempts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[0.7rem] font-bold text-muted" aria-label="Bucle de proveedores de IA">
            <Shuffle size={12} aria-hidden="true" />
            {attempts.map((a, i) => (
              <span
                key={`${a.provider}-${i}`}
                className="chip !px-2 !py-0.5 !text-[0.65rem]"
                style={{
                  color: a.status === 'ok' ? 'var(--accent)' : a.status === 'error' ? 'var(--danger)' : 'var(--muted)'
                }}
                title={a.reason ?? ''}
              >
                {PROVIDER_LABEL[a.provider]} {a.status === 'ok' ? `✓ ${a.ms ?? 0}ms` : a.status === 'error' ? '✗' : '–'}
              </span>
            ))}
          </div>
        )}

        {error && (
          <p className="text-xs font-bold" style={{ color: 'var(--danger)' }} role="alert">
            {error}
          </p>
        )}

        {pendingImage && (
          <div className="card-flat flex items-center gap-3 p-2">
            <img src={pendingImage} alt="Vista previa del apunte" className="h-14 w-14 rounded-lg bg-white object-cover" />
            <span className="text-xs font-bold text-muted">Apunte listo (1024 px máx., JPEG 0.8)</span>
            <button
              type="button"
              className="btn btn-ghost ml-auto !min-h-8 !w-8 !px-0"
              onClick={() => setPendingImage(null)}
              aria-label="Quitar imagen"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="hide-scroll flex gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className="chip shrink-0 cursor-pointer hover:border-accent"
              onClick={() => void send(q)}
              disabled={loading}
            >
              {q}
            </button>
          ))}
          <button
            type="button"
            className={`chip shrink-0 cursor-pointer ${simulateNext ? '!border-[var(--danger)] !text-[var(--danger)]' : ''}`}
            onClick={() => setSimulateNext((v) => !v)}
            aria-pressed={simulateNext}
            title="El próximo turno fallará en el primer proveedor y rotará al siguiente"
          >
            <Shuffle size={12} aria-hidden="true" />
            {simulateNext ? 'Fallo armado' : 'Simular fallo de API'}
          </button>
        </div>

        <MathKeyboard onInsert={insertSymbol} />

        <div className="flex items-end gap-2">
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="btn btn-ghost !min-h-10 !w-10 !px-0"
              onClick={() => cameraRef.current?.click()}
              aria-label="Tomar foto de los apuntes"
              title="Tomar foto"
              disabled={compressing || loading}
            >
              {compressing ? <Loader2 size={18} aria-hidden="true" className="anim-spin" /> : <Camera size={18} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="btn btn-ghost !min-h-10 !w-10 !px-0"
              onClick={() => galleryRef.current?.click()}
              aria-label="Subir imagen desde la galería"
              title="Subir imagen"
              disabled={compressing || loading}
            >
              <ImagePlus size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="relative min-w-0 flex-1">
            <textarea
              ref={textareaRef}
              rows={1}
              className="input max-h-32 min-h-[2.5rem] resize-none py-2.5"
              placeholder={interim || 'Escribe tu paso, tu duda o tu procedimiento…'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Mensaje para el tutor"
              disabled={loading}
            />
          </div>

          <VoiceTutor
            onTranscript={(text) => setInput((prev) => (prev ? `${prev} ${text}` : text))}
            onInterim={setInterim}
            autoSpeak={autoSpeak}
            onAutoSpeakChange={setAutoSpeak}
            lastTutorText={lastTutorMessage?.content ?? null}
            disabled={loading}
          />

          <button
            type="button"
            className="btn btn-primary !min-h-10 !w-11 shrink-0 !px-0"
            onClick={() => void send(input)}
            disabled={loading || compressing || (!input.trim() && !pendingImage)}
            aria-label="Enviar"
          >
            {loading ? <Loader2 size={18} aria-hidden="true" className="anim-spin" /> : <SendHorizontal size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function MathKeyboard({ onInsert }: { onInsert: (symbol: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        className="chip cursor-pointer"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Keyboard size={12} aria-hidden="true" />
        Teclado matemático
      </button>
      {open && (
        <div className="anim-fade-up mt-2 flex flex-wrap gap-1.5">
          {MATH_KEYS.map((k) => (
            <button
              key={k.label}
              type="button"
              className="btn btn-ghost !min-h-9 !min-w-9 !px-2.5 font-mono"
              onClick={() => onInsert(k.insert)}
              aria-label={`Insertar ${k.label}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
