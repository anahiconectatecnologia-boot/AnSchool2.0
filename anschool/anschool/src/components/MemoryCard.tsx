'use client';

import Link from 'next/link';
import { ArrowRight, BookMarked, BrainCircuit, CheckCircle2, ShieldCheck, Target, TriangleAlert } from 'lucide-react';
import MathText from '@/components/MathText';
import { useApp } from '@/lib/appContext';
import { memoryGreeting, OP_LABEL, whenLabel } from '@/lib/notebooks';

const STATUS_LABEL = { nuevo: 'Nuevo', avanzando: 'Avanzando', domina: 'Lo dominas', refuerza: 'Reforzar' } as const;

export default function MemoryCard({ compact = false }: { compact?: boolean }) {
  const { memory, ready } = useApp();

  if (!ready || !memory) {
    return <div className="card h-40 animate-pulse" aria-hidden="true" />;
  }

  if (!memory.hasData) {
    return (
      <section className="card relative overflow-hidden p-5" aria-label="Memoria de Anschool">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
            <BrainCircuit size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-extrabold">Anschool recordará tu progreso</h2>
            <p className="mt-1 text-sm text-muted">
              Crea un cuaderno por tema. Aunque vuelvas el jueves después de estudiar el lunes, recordaré qué viste,
              qué ejercicios resolviste, en qué te equivocaste y qué ya dominas.
            </p>
            <Link href="/cuaderno" className="btn btn-primary mt-3 !min-h-10">
              <BookMarked size={16} aria-hidden="true" />
              Crear mi primer cuaderno
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const greeting = memoryGreeting(memory);
  const studied = memory.topics.filter((t) => t.daysStudied > 0 || t.exercisesTotal > 0).slice(0, 4);
  const resumable = memory.topics.find((t) => t.status === 'refuerza') ?? memory.topics[0];

  return (
    <section className="card relative overflow-hidden p-4 sm:p-5" aria-label="Memoria de Anschool">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: 'var(--accent)' }} />
      <div className="relative mb-3 flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
          <BrainCircuit size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold leading-tight">Anschool recuerda</h2>
          {memory.lastActiveTs > 0 && (
            <p className="text-xs text-muted">Tu última sesión fue {whenLabel(memory.daysAway)}.</p>
          )}
        </div>
        {resumable && (
          <Link href={`/cuaderno/${resumable.notebookId}`} className="btn btn-primary !min-h-9 !px-3 text-xs">
            Retomar {resumable.titulo}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>

      {greeting && !compact && (
        <p className="relative mb-3 rounded-xl border border-line bg-card-2 px-3 py-2 text-sm">{greeting}</p>
      )}

      <div className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MemoryBlock icon={<BookMarked size={15} aria-hidden="true" />} title="Temas que estudiaste">
          {studied.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-1.5">
              {studied.map((t) => (
                <li key={t.notebookId} className="flex items-center gap-2 text-sm">
                  <span aria-hidden="true">{t.emoji}</span>
                  <Link href={`/cuaderno/${t.notebookId}`} className="min-w-0 flex-1 truncate font-bold hover:underline">
                    {t.titulo}
                  </Link>
                  <span className="chip !py-0 !text-[0.65rem]">{STATUS_LABEL[t.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </MemoryBlock>

        <MemoryBlock icon={<CheckCircle2 size={15} aria-hidden="true" />} title="Ejercicios que resolviste">
          <p className="text-2xl font-black tabular-nums">
            {memory.totalSolved}
            <span className="text-sm font-bold text-muted"> / {memory.totalExercises}</span>
          </p>
          {memory.solved.slice(0, 2).map((e) => (
            <MathText key={e.id} text={e.enunciado} className="mt-1 line-clamp-2 text-xs text-muted" />
          ))}
        </MemoryBlock>

        <MemoryBlock icon={<TriangleAlert size={15} aria-hidden="true" />} title="Operaciones donde te equivocaste" danger>
          {memory.errorOps.length === 0 ? (
            <p className="text-sm text-muted">Sin errores registrados. ¡Bien!</p>
          ) : (
            <ul className="space-y-1.5">
              {memory.errorOps.slice(0, 3).map((o) => (
                <li key={`${o.notebookTitulo}-${o.categoria}`} className="text-sm">
                  <span className="font-bold">{OP_LABEL[o.categoria]}</span>
                  <span className="text-muted"> · {o.count}× en {o.notebookTitulo}</span>
                </li>
              ))}
            </ul>
          )}
        </MemoryBlock>

        <MemoryBlock icon={<ShieldCheck size={15} aria-hidden="true" />} title="Procedimientos que ya dominas">
          {memory.mastered.length === 0 ? (
            <p className="text-sm text-muted">Resuelve un ejercicio completo para registrar el primero.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {memory.mastered.slice(0, 5).map((c) => (
                <li key={c} className="chip !text-[0.7rem]" style={{ color: 'var(--accent)' }}>
                  {c}
                </li>
              ))}
            </ul>
          )}
        </MemoryBlock>

        <MemoryBlock icon={<Target size={15} aria-hidden="true" />} title="Temas por reforzar" danger className="sm:col-span-2 lg:col-span-2">
          {memory.toReinforce.length === 0 ? (
            <p className="text-sm text-muted">Nada pendiente por ahora.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {memory.toReinforce.map((c) => (
                <li key={c} className="chip !text-[0.7rem]" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
                  {c}
                </li>
              ))}
            </ul>
          )}
        </MemoryBlock>
      </div>
    </section>
  );
}

function Empty() {
  return <p className="text-sm text-muted">Aún no hay actividad.</p>;
}

function MemoryBlock({
  icon,
  title,
  children,
  danger = false,
  className = ''
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  danger?: boolean;
  className?: string;
}) {
  return (
    <div className={`card-flat p-3 ${className}`}>
      <h3
        className="mb-2 flex items-center gap-1.5 text-[0.7rem] font-extrabold uppercase tracking-wide"
        style={{ color: danger ? 'var(--danger)' : 'var(--accent)' }}
      >
        {icon}
        {title}
      </h3>
      {children}
    </div>
  );
}
