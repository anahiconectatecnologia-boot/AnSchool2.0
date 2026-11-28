'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, Check, ChevronDown, Lock, ScanLine, Search, X } from 'lucide-react';
import MathText from '@/components/MathText';
import { LEVEL_META } from '@/components/LevelSelector';
import { getBook, lessonKey, type Book } from '@/lib/books';
import { useApp } from '@/lib/appContext';

const STAGES = ['Diagnóstico', 'Diálogo socrático', 'Micro-reto', 'Consolidación'];

function BookView({ book }: { book: Book }) {
  const { progress, addXp, markLesson, notify } = useApp();
  const [tab, setTab] = useState<'lecciones' | 'cheat'>('lecciones');
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  const [stages, setStages] = useState<Record<string, number>>({});
  const [choices, setChoices] = useState<Record<string, number | null>>({});
  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const scannerHref = book.presetId ? `/scanner?demo=${book.presetId}` : '/scanner';
  const doneCount = book.lessons.filter((l) => progress.lessonsDone.includes(lessonKey(book.id, l.id))).length;
  const percent = Math.round((doneCount / book.lessons.length) * 100);

  const cheat = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return book.cheat;
    return book.cheat.filter((c) => c.titulo.toLowerCase().includes(q) || c.nota.toLowerCase().includes(q));
  }, [book.cheat, query]);

  const answer = (lessonId: string, index: number, correct: boolean) => {
    if (choices[lessonId] === undefined || choices[lessonId] === null || !correct) {
      setChoices((c) => ({ ...c, [lessonId]: index }));
    }
    if (correct) {
      const key = lessonKey(book.id, lessonId);
      if (!progress.lessonsDone.includes(key)) {
        addXp(10);
      }
    }
  };

  const finish = (lessonId: string) => {
    const key = lessonKey(book.id, lessonId);
    if (!progress.lessonsDone.includes(key)) {
      addXp(5);
      markLesson(key);
      notify('¡Lección completada! +15 XP en total');
    }
    setOpenLesson(null);
  };

  return (
    <div className="space-y-4">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" />
        Inicio
      </Link>

      <section className="card anim-fade-up flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-card-2 text-4xl" aria-hidden="true">
          {book.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <span className="chip mb-1">{LEVEL_META[book.nivel].label}</span>
          <h1 className="text-2xl font-black tracking-tight">{book.titulo}</h1>
          <p className="mt-1 text-sm text-muted">{book.descripcion}</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="progress-track flex-1">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
            <span className="text-xs font-extrabold tabular-nums">
              {doneCount}/{book.lessons.length}
            </span>
          </div>
        </div>
        <Link href={scannerHref} className="btn btn-primary !min-h-11 shrink-0">
          <ScanLine size={18} aria-hidden="true" />
          Practicar con foto
        </Link>
      </section>

      <div className="flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'lecciones'}
          className={`btn flex-1 sm:flex-none ${tab === 'lecciones' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTab('lecciones')}
        >
          <BookOpen size={16} aria-hidden="true" />
          Micro-lecciones
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cheat'}
          className={`btn flex-1 sm:flex-none ${tab === 'cheat' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTab('cheat')}
        >
          Cheat Sheet
        </button>
      </div>

      {tab === 'lecciones' && (
        <ol className="space-y-3">
          {book.lessons.map((lesson, index) => {
            const key = lessonKey(book.id, lesson.id);
            const done = progress.lessonsDone.includes(key);
            const previousDone =
              index === 0 || progress.lessonsDone.includes(lessonKey(book.id, book.lessons[index - 1].id));
            const locked = !previousDone && !done;
            const open = openLesson === lesson.id && !locked;
            const stage = stages[lesson.id] ?? 0;
            const choice = choices[lesson.id] ?? null;
            const chosenCorrect = choice !== null && choice === lesson.reto.correcta;
            return (
              <li key={lesson.id} className="card overflow-hidden">
                <button
                  type="button"
                  className="flex w-full items-center gap-3 p-4 text-left"
                  onClick={() => !locked && setOpenLesson(open ? null : lesson.id)}
                  aria-expanded={open}
                  disabled={locked}
                >
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-sm font-black"
                    style={{
                      borderColor: done ? 'var(--accent)' : 'var(--line)',
                      backgroundColor: done ? 'var(--accent)' : 'transparent',
                      color: done ? 'var(--accent-ink)' : 'var(--muted)'
                    }}
                  >
                    {done ? <Check size={20} aria-hidden="true" /> : locked ? <Lock size={16} aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-extrabold">{lesson.titulo}</span>
                    <span className="block text-xs text-muted">{lesson.objetivo}</span>
                  </span>
                  {!locked && (
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-muted transition-transform"
                      style={{ transform: open ? 'rotate(180deg)' : 'none' }}
                    />
                  )}
                </button>

                {open && (
                  <div className="anim-fade-up space-y-4 border-t border-line p-4">
                    <div className="flex items-center gap-1.5" aria-label="Etapas de la lección">
                      {STAGES.map((name, s) => (
                        <div key={name} className="flex-1">
                          <div
                            className="h-1.5 rounded-full"
                            style={{ backgroundColor: s <= stage ? 'var(--accent)' : 'var(--line)' }}
                          />
                          <span
                            className="mt-1 hidden text-[0.65rem] font-bold sm:block"
                            style={{ color: s === stage ? 'var(--accent)' : 'var(--muted)' }}
                          >
                            {name}
                          </span>
                        </div>
                      ))}
                    </div>

                    {stage === 0 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold">1 · Diagnóstico</h3>
                        <MathText text={lesson.diagnostico} />
                        <Link href={scannerHref} className="btn btn-ghost">
                          <ScanLine size={16} aria-hidden="true" />
                          Abrir escáner
                        </Link>
                      </div>
                    )}

                    {stage === 1 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold">2 · Diálogo socrático</h3>
                        <MathText text={lesson.dialogo} />
                        <p className="text-xs text-muted">
                          El tutor nunca da la respuesta final: te hace preguntas hasta que tú la descubres.
                        </p>
                      </div>
                    )}

                    {stage === 2 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold">3 · Micro-reto de validación</h3>
                        <MathText text={lesson.reto.enunciado} className="text-base" />
                        <div className="grid gap-2 sm:grid-cols-2">
                          {lesson.reto.opciones.map((option, i) => {
                            const picked = choice === i;
                            const isCorrect = i === lesson.reto.correcta;
                            return (
                              <button
                                key={option}
                                type="button"
                                disabled={chosenCorrect}
                                onClick={() => answer(lesson.id, i, isCorrect)}
                                className={`btn btn-ghost !justify-start !text-left ${picked && !isCorrect ? 'anim-shake' : ''}`}
                                style={{
                                  borderColor: picked ? (isCorrect ? 'var(--accent)' : 'var(--danger)') : undefined,
                                  backgroundColor: picked
                                    ? `color-mix(in srgb, ${isCorrect ? 'var(--accent)' : 'var(--danger)'} 14%, transparent)`
                                    : undefined
                                }}
                              >
                                {picked && (isCorrect ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />)}
                                <MathText as="span" text={option} />
                              </button>
                            );
                          })}
                        </div>
                        {choice !== null && (
                          <div
                            className="rounded-xl px-3 py-2 text-sm"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${chosenCorrect ? 'var(--accent)' : 'var(--danger)'} 12%, transparent)`
                            }}
                            role="status"
                          >
                            {chosenCorrect ? (
                              <MathText text={`**¡Correcto!** ${lesson.reto.explicacion}`} />
                            ) : (
                              <span className="font-bold">Casi. Piensa de nuevo qué propiedad estás usando e inténtalo otra vez.</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {stage === 3 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold">4 · Consolidación</h3>
                        <MathText text={lesson.consolidacion} />
                        <button type="button" className="btn btn-primary" onClick={() => finish(lesson.id)}>
                          <Check size={16} aria-hidden="true" />
                          Completar lección
                        </button>
                      </div>
                    )}

                    <div className="flex justify-between gap-2">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={stage === 0}
                        onClick={() => setStages((s) => ({ ...s, [lesson.id]: Math.max(0, stage - 1) }))}
                      >
                        Anterior
                      </button>
                      {stage < 3 && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={stage === 2 && !chosenCorrect}
                          onClick={() => setStages((s) => ({ ...s, [lesson.id]: stage + 1 }))}
                        >
                          Siguiente
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {tab === 'cheat' && (
        <section className="space-y-3" aria-label="Cheat Sheet interactivo">
          <div className="relative">
            <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input !pl-9"
              placeholder="Buscar fórmula o regla…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar en la hoja de fórmulas"
            />
          </div>
          {cheat.length === 0 && <p className="text-sm text-muted">No hay fórmulas que coincidan.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {cheat.map((item) => {
              const show = revealed[item.titulo] ?? false;
              return (
                <button
                  key={item.titulo}
                  type="button"
                  className="card hover-lift p-4 text-left"
                  onClick={() => setRevealed((r) => ({ ...r, [item.titulo]: !show }))}
                  aria-expanded={show}
                >
                  <span className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-muted">{item.titulo}</span>
                  <MathText text={`$$${item.formula}$$`} />
                  <span className="mt-1 block text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    {show ? 'Ocultar nota' : 'Toca para ver la nota'}
                  </span>
                  {show && <MathText text={item.nota} className="anim-fade-up mt-2 text-sm text-muted" />}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function BookPage({ params }: { params: { id: string } }) {
  const book = getBook(params.id);
  if (!book) notFound();
  return <BookView book={book} />;
}
