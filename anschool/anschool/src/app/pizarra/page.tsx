'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Eye,
  Loader2,
  PenTool,
  ScanSearch,
  SendHorizontal,
  Video,
  Volume2,
  VolumeX,
  Wand2
} from 'lucide-react';
import type { ChatMessage, TutorResponse } from '@/types/anschool';
import type { Notebook, PracticeExercise } from '@/types/notebook';
import LevelSelector from '@/components/LevelSelector';
import MathText from '@/components/MathText';
import Whiteboard, { type WhiteboardHandle } from '@/components/Whiteboard';
import { PROVIDER_BADGE } from '@/components/SocraticChat';
import { CATEGORY_LABEL } from '@/components/ErrorRadar';
import { askTutor, evaluateMicro } from '@/lib/aiAdapter';
import { useApp } from '@/lib/appContext';
import { addEntry, getExercise, getNotebook, listNotebooks, recordTutorResult } from '@/lib/notebooks';
import { speak, stopSpeaking } from '@/lib/speech';
import { uid } from '@/lib/textUtils';

const HINT_LABEL: Record<1 | 2 | 3, string> = { 1: 'Pista conceptual', 2: 'Pista focalizada', 3: 'Andamiaje' };

function BoardWorkspace() {
  const params = useSearchParams();
  const { level, setLevel, addXp, recordError, refreshMemory, notify, online } = useApp();
  const boardRef = useRef<WhiteboardHandle | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const changeCounter = useRef(0);
  const lastReviewedChange = useRef(0);
  const lastAutoAt = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [intentos, setIntentos] = useState(0);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');
  const [text, setText] = useState('');
  const [liveGuide, setLiveGuide] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [saveTo, setSaveTo] = useState('');
  const [exercise, setExercise] = useState<PracticeExercise | null>(null);
  const [strokes, setStrokes] = useState(0);
  const [boardHeight, setBoardHeight] = useState(420);

  const exParam = params.get('ex');
  const nbParam = params.get('nb');

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    setBoardHeight(window.innerWidth < 640 ? 340 : 440);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await listNotebooks();
      if (cancelled) return;
      setNotebooks(list);
      if (exParam) {
        const ex = await getExercise(exParam);
        if (ex && !cancelled) {
          setExercise(ex);
          setProblem(ex.enunciado);
          setSaveTo(ex.notebookId);
          const nb = await getNotebook(ex.notebookId);
          if (nb && !cancelled) setLevel(nb.nivel);
          return;
        }
      }
      if (nbParam && list.some((n) => n.id === nbParam)) setSaveTo(nbParam);
      else if (list[0]) setSaveTo(list[0].id);
    })();
    return () => {
      cancelled = true;
    };
  }, [exParam, nbParam, setLevel]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  useEffect(() => () => stopSpeaking(), []);

  const review = useCallback(
    async (userText: string, auto: boolean) => {
      if (loading) return;
      const image = boardRef.current && !boardRef.current.isEmpty() ? boardRef.current.exportImage() : null;
      if (!image && !userText.trim()) {
        if (!auto) notify('Escribe algo en la pizarra o haz una pregunta');
        return;
      }
      const history = messagesRef.current;
      const last = history[history.length - 1];
      const lastMicro = last && last.role === 'tutor' && last.tutorData?.micro_pregunta ? last.tutorData.micro_pregunta : null;
      const microResult = lastMicro && userText.trim() ? evaluateMicro(lastMicro, userText) : null;
      const hintLevel = (auto ? Math.min(2, intentos + 1) : Math.min(3, intentos + 1)) as 1 | 2 | 3;
      const previousTutor = [...history].reverse().find((m) => m.role === 'tutor' && m.tutorData);
      const newEpisode = intentos === 0 || !previousTutor?.tutorData?.tipo_error;

      lastReviewedChange.current = changeCounter.current;
      const userMessage: ChatMessage = {
        id: uid('u'),
        role: 'user',
        content: userText.trim() || (auto ? 'Guía en vivo: revisa lo que llevo en la pizarra.' : 'Revisa mi pizarra, por favor.'),
        imageUrl: image ?? undefined,
        timestamp: Date.now()
      };
      setMessages((prev) => [...prev, userMessage]);
      setText('');
      setLoading(true);

      const problemText = problem.trim();
      const result = await askTutor({
        mode: 'pizarra',
        nivel: level,
        userText: userText.trim() || (problemText ? `Problema: ${problemText}\nRevisa mi procedimiento en la pizarra.` : 'Revisa mi procedimiento en la pizarra.'),
        imageDataUrl: image,
        history,
        hintLevel,
        intentos,
        sessionId: `pizarra-${exParam ?? 'libre'}`,
        microResult,
        lastMicro: lastMicro
          ? { enunciado: lastMicro.enunciado, respuesta_esperada_patron: lastMicro.respuesta_esperada_patron }
          : null,
        exerciseContext: problemText || null
      });
      const response: TutorResponse = { ...result.response };
      const resolved = response.es_correcto || microResult === 'correct';
      const tutorMessage: ChatMessage = {
        id: uid('t'),
        role: 'tutor',
        content: response.mensaje_socratico,
        timestamp: Date.now(),
        tutorData: response
      };
      setMessages((prev) => [...prev, tutorMessage]);
      setLoading(false);
      if (!auto) setIntentos(resolved ? 0 : intentos + 1);
      if (response.xp_ganado > 0) addXp(response.xp_ganado);
      if (!response.es_correcto && response.tipo_error && newEpisode) recordError(response.tipo_error);
      void recordTutorResult({
        source: 'pizarra',
        nivel: level,
        response,
        newEpisode,
        exerciseId: exercise?.id ?? null,
        notebookId: exercise?.notebookId ?? (saveTo || null),
        tema: notebooks.find((n) => n.id === (exercise?.notebookId ?? saveTo))?.titulo
      }).then(refreshMemory);
      if (speakOn) {
        const extra = response.micro_pregunta ? ` ${response.micro_pregunta.enunciado}` : '';
        speak(`${response.mensaje_socratico}${extra}`);
      }
    },
    [loading, intentos, problem, level, exParam, exercise, saveTo, notebooks, speakOn, addXp, recordError, refreshMemory, notify]
  );

  const onBoardChange = useCallback((count: number) => {
    changeCounter.current += 1;
    setStrokes(count);
  }, []);

  const onIdle = useCallback(() => {
    if (!liveGuide || loading || !online) return;
    if (changeCounter.current === lastReviewedChange.current) return;
    if (Date.now() - lastAutoAt.current < 15000) return;
    lastAutoAt.current = Date.now();
    void review('', true);
  }, [liveGuide, loading, online, review]);

  const saveBoard = async () => {
    const image = boardRef.current?.exportImage();
    if (!image) {
      notify('La pizarra está vacía');
      return;
    }
    if (!saveTo) {
      notify('Primero crea un cuaderno para guardar tu pizarra');
      return;
    }
    const lastTranscript = [...messages].reverse().find((m) => m.tutorData?.transcripcion)?.tutorData?.transcripcion ?? '';
    await addEntry({
      notebookId: saveTo,
      kind: 'pizarra',
      titulo: `Pizarra del ${new Date().toLocaleDateString('es-MX')}`,
      contenido: lastTranscript,
      imageUrl: image
    });
    await refreshMemory();
    notify('Pizarra guardada en tu cuaderno');
  };

  const lastIndex = messages.length - 1;

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <PenTool size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <h1 className="text-base font-black">Pizarra inteligente</h1>
        <span className="chip !text-[0.65rem]">
          <ScanSearch size={12} aria-hidden="true" />
          Reconoce tu letra
        </span>
        <div className="ml-auto">
          <LevelSelector compact />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="card space-y-2 p-3">
            <label className="text-[0.7rem] font-extrabold uppercase tracking-wide text-muted" htmlFor="problem">
              {exercise ? 'Ejercicio de tu cuaderno' : 'Problema que resuelves (opcional)'}
            </label>
            <textarea
              id="problem"
              className="input min-h-[3rem] resize-y text-sm"
              rows={2}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Ej. Resuelve $3x - 5 = 10$ (puedes dejarlo vacío y solo escribir en la pizarra)"
            />
            {problem.trim() && <MathText text={problem} className="text-sm" />}
          </div>

          <div className="card p-3">
            <Whiteboard ref={boardRef} onChange={onBoardChange} onIdle={onIdle} height={boardHeight} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void review('', false)}
                disabled={loading || strokes === 0}
              >
                {loading ? <Loader2 size={16} aria-hidden="true" className="anim-spin" /> : <Wand2 size={16} aria-hidden="true" />}
                Revisar mi pizarra
              </button>
              <button
                type="button"
                className={`btn ${liveGuide ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => {
                  setLiveGuide((v) => !v);
                  notify(liveGuide ? 'Guía en vivo desactivada' : 'Guía en vivo: revisaré cuando dejes de escribir 6 segundos');
                }}
                aria-pressed={liveGuide}
                title="Anschool revisa solo cuando haces una pausa"
              >
                <Eye size={16} aria-hidden="true" />
                Guía en vivo
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setSpeakOn((v) => !v);
                  stopSpeaking();
                }}
                aria-pressed={speakOn}
                aria-label={speakOn ? 'Desactivar lectura en voz alta' : 'Activar lectura en voz alta'}
              >
                {speakOn ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <BookMarked size={15} aria-hidden="true" className="text-muted" />
              <select
                className="input !w-auto min-w-[10rem] flex-1 !py-2 text-sm"
                value={saveTo}
                onChange={(e) => setSaveTo(e.target.value)}
                aria-label="Cuaderno donde guardar la pizarra"
              >
                {notebooks.length === 0 && <option value="">Sin cuadernos</option>}
                {notebooks.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.emoji} {n.titulo}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-ghost" onClick={() => void saveBoard()} disabled={strokes === 0}>
                Guardar en cuaderno
              </button>
              <Link href="/llamada" className="btn btn-ghost">
                <Video size={16} aria-hidden="true" />
                Explicarme por voz
              </Link>
            </div>
          </div>
        </div>

        <div className="card flex h-[34rem] min-h-0 flex-col overflow-hidden lg:h-auto lg:min-h-[34rem]">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2">
            <span className="text-sm font-extrabold">Tutor en la pizarra</span>
            <div className="ml-2 flex items-center gap-1" aria-label={`Próxima pista: nivel ${Math.min(3, intentos + 1)}`}>
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className="h-2.5 w-2.5 rounded-full border"
                  style={{ borderColor: 'var(--accent)', backgroundColor: n <= Math.min(3, intentos + 1) ? 'var(--accent)' : 'transparent' }}
                />
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
            {messages.length === 0 && (
              <div className="card-flat mx-auto mt-4 max-w-sm p-4 text-center text-sm">
                <PenTool size={26} aria-hidden="true" className="mx-auto mb-2" style={{ color: 'var(--accent)' }} />
                <p className="font-extrabold">Escribe tu procedimiento a mano</p>
                <p className="mt-1 text-xs text-muted">
                  Leo tu letra, encuentro el paso donde se rompe la lógica y te guío con pistas. Jamás te doy el resultado final.
                </p>
              </div>
            )}
            {messages.map((m, index) => {
              if (m.role === 'user') {
                return (
                  <div key={m.id} className="anim-fade-up flex justify-end">
                    <div className="bubble-user max-w-[88%] space-y-2 px-3 py-2 text-sm">
                      {m.imageUrl && (

                        <img src={m.imageUrl} alt="Tu pizarra enviada" className="max-h-40 w-full rounded-lg bg-white object-contain" />
                      )}
                      <MathText text={m.content} />
                    </div>
                  </div>
                );
              }
              const data = m.tutorData;
              const hasError = data && !data.es_correcto && data.paso_con_error;
              return (
                <div key={m.id} className="anim-fade-up flex justify-start">
                  <div className={`bubble-tutor max-w-[94%] space-y-2.5 px-3 py-3 text-sm ${hasError ? 'bubble-error' : ''}`}>
                    {data && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="badge-ai" title={data.model_used ?? ''}>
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
                    {data && data.transcripcion.trim() && (
                      <div className="card-flat px-3 py-2">
                        <div className="mb-1 text-[0.65rem] font-extrabold uppercase tracking-wide text-muted">
                          Esto es lo que leí de tu pizarra
                        </div>
                        <MathText text={data.transcripcion} className="text-sm" />
                      </div>
                    )}
                    <MathText text={m.content} />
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
                        ¡Procedimiento correcto!
                      </div>
                    )}
                    {data?.micro_pregunta && (
                      <div className="card-flat space-y-2 px-3 py-2.5">
                        <div className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>
                          Micro-reto
                        </div>
                        <MathText text={data.micro_pregunta.enunciado} />
                        {data.micro_pregunta.opciones && (
                          <div className="flex flex-wrap gap-2">
                            {data.micro_pregunta.opciones.map((option) => (
                              <button
                                key={option}
                                type="button"
                                className="btn btn-ghost !min-h-9"
                                disabled={index !== lastIndex || loading}
                                onClick={() => void review(option, false)}
                              >
                                <MathText as="span" text={option.includes('$') ? option : `$${option}$`} />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div className="flex justify-start" role="status" aria-label="El tutor está leyendo tu pizarra">
                <div className="bubble-tutor px-4 py-3">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="safe-bottom flex items-end gap-2 border-t border-line px-3 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              void review(text, false);
            }}
          >
            <input
              className="input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Pregunta una duda sobre tu pizarra…"
              aria-label="Pregunta para el tutor"
              disabled={loading}
            />
            <button type="submit" className="btn btn-primary !min-h-10 !w-11 shrink-0 !px-0" disabled={loading || (!text.trim() && strokes === 0)} aria-label="Enviar">
              <SendHorizontal size={18} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function PizarraPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center gap-2 text-sm font-bold text-muted">
          <Loader2 size={18} aria-hidden="true" className="anim-spin" />
          Preparando la pizarra…
        </div>
      }
    >
      <BoardWorkspace />
    </Suspense>
  );
}
