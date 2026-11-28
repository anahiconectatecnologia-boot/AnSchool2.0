'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Box, Loader2, MessageSquare } from 'lucide-react';
import type { ChatMessage, TutorResponse, Visual3DConfig } from '@/types/anschool';
import type { PracticeExercise } from '@/types/notebook';
import MathText from '@/components/MathText';
import LevelSelector from '@/components/LevelSelector';
import MathVisualizer3D from '@/components/MathVisualizer3D';
import SocraticChat from '@/components/SocraticChat';
import { useApp } from '@/lib/appContext';
import { kvGet, kvSet, loadChat } from '@/lib/db';
import { getExercise, getNotebook, recordTutorResult } from '@/lib/notebooks';
import { buildPresetMessages, getPreset } from '@/lib/demoPresets';
import { uid } from '@/lib/textUtils';

interface Session {
  id: string;
  messages: ChatMessage[];
  intentos: number;
  presetId: string | null;
}

function practiceIntro(ex: PracticeExercise): ChatMessage[] {
  const hint = ex.pistaInicial ? `\n\n💡 ${ex.pistaInicial}` : '';
  return [
    {
      id: `intro-${ex.id}`,
      role: 'tutor',
      content: `Vamos a practicar: ${ex.concepto}.\n\n${ex.enunciado}${hint}\n\nEscribe tu primer paso (o sube una foto de tu procedimiento). Te guiaré con pistas, sin darte el resultado.`,
      timestamp: Date.now()
    }
  ];
}

function lastVisual(messages: ChatMessage[]): Visual3DConfig | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const config = messages[i].tutorData?.visual_3d_config;
    if (config) return config;
  }
  return null;
}

function Workspace() {
  const router = useRouter();
  const params = useSearchParams();
  const { level, setLevel, notify, refreshMemory } = useApp();
  const [exercise, setExercise] = useState<PracticeExercise | null>(null);
  const [notebookTitle, setNotebookTitle] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [visual, setVisual] = useState<Visual3DConfig | null>(null);
  const [tab, setTab] = useState<'chat' | '3d'>('chat');
  const previousLevel = useRef(level);
  const demoParam = params.get('demo');
  const practiceParam = params.get('practice');
  const stamp = params.get('t');

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      if (practiceParam) {
        const ex = await getExercise(practiceParam);
        if (ex && !cancelled) {
          const nb = await getNotebook(ex.notebookId);
          if (cancelled) return;
          if (nb) {
            setLevel(nb.nivel);
            setNotebookTitle(nb.titulo);
          }
          const id = `practice-${ex.id}`;
          const record = await loadChat(id);
          if (cancelled) return;
          setExercise(ex);
          setSession({
            id,
            messages: record && record.messages.length > 0 ? record.messages : practiceIntro(ex),
            intentos: record?.meta.intentos ?? 0,
            presetId: null
          });
          setVisual(record ? lastVisual(record.messages) : null);
          setTab('chat');
          return;
        }
      }
      setExercise(null);
      const preset = getPreset(demoParam);
      if (preset) {
        const id = `${preset.id}-${stamp ?? 'base'}`;
        const messages = buildPresetMessages(preset);
        if (cancelled) return;
        setLevel(preset.nivel);
        setSession({ id, messages, intentos: 1, presetId: preset.id });
        setVisual(preset.visual);
        setTab('chat');
        await kvSet('lastSession', id);
        return;
      }
      const lastId = await kvGet<string>('lastSession');
      if (lastId) {
        const record = await loadChat(lastId);
        if (record && !cancelled) {
          const presetId = (record.meta as { presetId?: string | null }).presetId ?? null;
          setSession({ id: lastId, messages: record.messages, intentos: record.meta.intentos ?? 0, presetId });
          setVisual(lastVisual(record.messages));
          return;
        }
      }
      if (cancelled) return;
      const id = uid('session');
      setSession({ id, messages: [], intentos: 0, presetId: null });
      setVisual(null);
      await kvSet('lastSession', id);
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [demoParam, practiceParam, stamp, setLevel]);

  useEffect(() => {
    if (previousLevel.current !== level) {
      previousLevel.current = level;
      notify(`Nivel ${level}: el tutor ajusta vocabulario, rigor y escenas 3D`);
    }
  }, [level, notify]);

  const handleResult = useCallback(
    (info: { response: TutorResponse; resolved: boolean; newEpisode: boolean }) => {
      void recordTutorResult({
        source: exercise ? 'practica' : 'scanner',
        nivel: level,
        response: info.response,
        newEpisode: info.newEpisode,
        exerciseId: exercise?.id ?? null,
        notebookId: exercise?.notebookId ?? null,
        tema: notebookTitle || undefined
      }).then(refreshMemory);
      if (exercise && info.response.es_correcto) {
        notify('¡Ejercicio dominado! Anschool lo recordará en tu cuaderno');
      }
    },
    [exercise, level, notebookTitle, refreshMemory, notify]
  );

  const resetSession = useCallback(async () => {
    if (exercise) {
      router.push(`/cuaderno/${exercise.notebookId}`);
      return;
    }
    const id = uid('session');
    await kvSet('lastSession', id);
    setSession({ id, messages: [], intentos: 0, presetId: null });
    setVisual(null);
    setTab('chat');
    if (demoParam) router.replace('/scanner');
  }, [demoParam, router, exercise]);

  if (!session) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm font-bold text-muted">
        <Loader2 size={18} aria-hidden="true" className="anim-spin" />
        Preparando tu espacio de trabajo…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {exercise ? (
        <div className="card flex items-start gap-3 p-3">
          <Link href={`/cuaderno/${exercise.notebookId}`} className="btn btn-ghost !min-h-9 !w-9 shrink-0 !px-0" aria-label="Volver al cuaderno">
            <ArrowLeft size={16} aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="text-[0.65rem] font-extrabold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
              {notebookTitle || 'Cuaderno'} · {exercise.concepto}
            </div>
            <MathText text={exercise.enunciado} className="text-sm" />
          </div>
          <Link href={`/pizarra?ex=${exercise.id}`} className="btn btn-ghost !min-h-9 shrink-0 !px-3 text-xs">
            Usar pizarra
          </Link>
        </div>
      ) : (
        <div className="card p-3">
          <LevelSelector compact />
        </div>
      )}

      <div className="flex gap-2 lg:hidden" role="tablist" aria-label="Vista">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'chat'}
          onClick={() => setTab('chat')}
          className={`btn flex-1 ${tab === 'chat' ? 'btn-primary' : 'btn-ghost'}`}
        >
          <MessageSquare size={16} aria-hidden="true" />
          Chat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === '3d'}
          onClick={() => setTab('3d')}
          className={`btn flex-1 ${tab === '3d' ? 'btn-primary' : 'btn-ghost'}`}
        >
          <Box size={16} aria-hidden="true" />
          Modelo 3D
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div
          className={`card h-[calc(100dvh-14rem)] min-h-[30rem] overflow-hidden lg:h-[calc(100dvh-11rem)] ${
            tab === 'chat' ? 'block' : 'hidden lg:block'
          }`}
        >
          <SocraticChat
            key={session.id}
            sessionId={session.id}
            nivel={level}
            initialMessages={session.messages}
            initialIntentos={session.intentos}
            presetId={session.presetId}
            currentVisual={visual}
            onVisualChange={(config) => {
              setVisual(config);
            }}
            onReset={resetSession}
            exerciseContext={exercise ? exercise.enunciado : null}
            resetLabel={exercise ? 'Volver al cuaderno' : undefined}
            onTutorResult={handleResult}
          />
        </div>
        <div className={`${tab === '3d' ? 'block' : 'hidden lg:block'}`}>
          <MathVisualizer3D config={visual} height={420} className="lg:sticky lg:top-24" />
        </div>
      </div>
    </div>
  );
}

export default function ScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center gap-2 text-sm font-bold text-muted">
          <Loader2 size={18} aria-hidden="true" className="anim-spin" />
          Cargando…
        </div>
      }
    >
      <Workspace />
    </Suspense>
  );
}
