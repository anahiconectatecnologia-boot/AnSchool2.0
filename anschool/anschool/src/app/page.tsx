'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookMarked, Flame, Lightbulb, PenTool, ScanLine, Sparkles, Trophy, Video } from 'lucide-react';
import type { EducationLevel } from '@/types/anschool';
import { useApp } from '@/lib/appContext';
import { BOOKS, lessonKey } from '@/lib/books';
import { dateKey } from '@/lib/db';
import MemoryCard from '@/components/MemoryCard';
import ErrorRadar, { CATEGORY_BOOK, CATEGORY_LABEL } from '@/components/ErrorRadar';
import LevelSelector, { LEVEL_META, LEVEL_ORDER } from '@/components/LevelSelector';

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export default function DashboardPage() {
  const { level, progress, streak, ready } = useApp();
  const [filter, setFilter] = useState<EducationLevel | 'todos'>('todos');

  const week = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return {
        key: dateKey(d),
        label: WEEKDAYS[d.getDay()],
        active: progress.activeDays.includes(dateKey(d)),
        isToday: i === 6
      };
    });
  }, [progress.activeDays]);

  const league = Math.floor(progress.xp / 100) + 1;
  const toNext = progress.xp % 100;

  const topError = useMemo(() => {
    const entries = Object.entries(progress.radar) as Array<[keyof typeof CATEGORY_BOOK, number]>;
    const sorted = entries.sort((a, b) => b[1] - a[1]);
    return sorted[0] && sorted[0][1] > 0 ? sorted[0][0] : null;
  }, [progress.radar]);

  const recommended = topError ? BOOKS.find((b) => b.id === CATEGORY_BOOK[topError]) : null;

  const books = useMemo(() => {
    const list = filter === 'todos' ? BOOKS : BOOKS.filter((b) => b.nivel === filter);
    return [...list].sort((a, b) => Number(b.nivel === level) - Number(a.nivel === level));
  }, [filter, level]);

  return (
    <div className="space-y-5">
      <section className="card anim-fade-up relative overflow-hidden p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--accent)' }}
        />
        <div className="relative max-w-2xl">
          <span className="chip mb-3">
            <Sparkles size={12} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            UniconHub Hack! 2026 · Reto B
          </span>
          <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">
            La IA que te enseña a <span style={{ color: 'var(--accent)' }}>pensar</span>, no a copiar.
          </h1>
          <p className="mt-2 text-sm text-muted sm:text-base">
            Sube una foto de tu apunte. Encontramos el paso exacto donde se rompe tu lógica y te guiamos con
            preguntas, pistas graduadas y modelos 3D, sin regalarte jamás la respuesta final.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/scanner" className="btn btn-primary !min-h-11 !px-5">
              <ScanLine size={18} aria-hidden="true" />
              Subir apunte
            </Link>
            <Link href="/scanner?demo=demo-secundaria" className="btn btn-ghost !min-h-11 !px-5">
              <Lightbulb size={18} aria-hidden="true" />
              Probar un ejercicio demo
            </Link>
            <Link href="/llamada" className="btn btn-ghost !min-h-11 !px-5">
              <Video size={18} aria-hidden="true" />
              Videollamada
            </Link>
            <Link href="/pizarra" className="btn btn-ghost !min-h-11 !px-5">
              <PenTool size={18} aria-hidden="true" />
              Pizarra
            </Link>
            <Link href="/cuaderno" className="btn btn-ghost !min-h-11 !px-5">
              <BookMarked size={18} aria-hidden="true" />
              Cuadernos
            </Link>
          </div>
        </div>
      </section>

      <MemoryCard />

      <section className="card p-4 sm:p-5" aria-label="Nivel educativo">
        <h2 className="mb-3 text-base font-extrabold">Tu nivel</h2>
        <LevelSelector />
        <p className="mt-3 text-xs text-muted">{LEVEL_META[level].topics}</p>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        <section className="card p-4 sm:p-5 md:col-span-2" aria-label="Racha diaria">
          <div className="mb-3 flex items-center gap-2">
            <Flame size={18} aria-hidden="true" className={streak > 0 ? 'anim-flame' : ''} style={{ color: 'var(--warn)' }} />
            <h2 className="text-base font-extrabold">Racha diaria</h2>
            <span className="chip ml-auto">{streak} día(s)</span>
          </div>
          <div className="flex justify-between gap-1.5">
            {ready
              ? week.map((d) => (
                  <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-sm font-black ${
                        d.active ? 'anim-pop' : ''
                      }`}
                      style={{
                        borderColor: d.active ? 'var(--warn)' : d.isToday ? 'var(--accent)' : 'var(--line)',
                        backgroundColor: d.active ? 'var(--warn)' : 'transparent',
                        color: d.active ? '#1f1300' : 'var(--muted)'
                      }}
                    >
                      {d.active ? '🔥' : ''}
                    </div>
                    <span className="text-xs font-bold text-muted">{d.label}</span>
                  </div>
                ))
              : Array.from({ length: 7 }, (_, i) => (
                  <div key={i} className="h-14 flex-1 rounded-xl bg-card-2" />
                ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            Practica cada día para mantener tu racha. El XP se gana por razonar cada paso, no solo por acertar.
          </p>
        </section>

        <section className="card p-4 sm:p-5" aria-label="Experiencia">
          <div className="mb-3 flex items-center gap-2">
            <Trophy size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-extrabold">Liga {league}</h2>
          </div>
          <p className="text-3xl font-black tabular-nums">
            {progress.xp} <span className="text-base font-bold text-muted">XP</span>
          </p>
          <div className="progress-track mt-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={toNext}>
            <div className="progress-fill" style={{ width: `${toNext}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">{100 - toNext} XP para la liga {league + 1}</p>
          <p className="mt-1 text-xs text-muted">{progress.sessions} sesiones completadas</p>
        </section>
      </div>

      {recommended && topError && (
        <Link
          href={`/book/${recommended.id}`}
          className="card hover-lift flex items-center gap-3 p-4"
          style={{ borderColor: 'var(--danger)' }}
        >
          <span className="text-3xl" aria-hidden="true">
            {recommended.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--danger)' }}>
              Refuerzo recomendado · {CATEGORY_LABEL[topError]}
            </span>
            <span className="block truncate text-base font-extrabold">{recommended.titulo}</span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      )}

      <ErrorRadar radar={progress.radar} />

      <section aria-label="Libros y micro-lecciones">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-extrabold">Libros y micro-lecciones</h2>
          <div className="hide-scroll ml-auto flex gap-1.5 overflow-x-auto">
            {(['todos', ...LEVEL_ORDER] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`chip shrink-0 cursor-pointer ${filter === f ? '!border-accent !bg-accent !text-[var(--accent-ink)]' : ''}`}
              >
                {f === 'todos' ? 'Todos' : LEVEL_META[f].label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const done = book.lessons.filter((l) => progress.lessonsDone.includes(lessonKey(book.id, l.id))).length;
            const percent = Math.round((done / book.lessons.length) * 100);
            return (
              <Link key={book.id} href={`/book/${book.id}`} className="card hover-lift flex flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card-2 text-2xl"
                    aria-hidden="true"
                  >
                    {book.emoji}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold leading-tight">{book.titulo}</h3>
                    <span className="chip mt-1 !py-0.5">{LEVEL_META[book.nivel].label}</span>
                  </div>
                </div>
                <p className="text-sm text-muted">{book.descripcion}</p>
                <div className="mt-auto">
                  <div className="mb-1 flex justify-between text-xs font-bold text-muted">
                    <span>
                      {done}/{book.lessons.length} lecciones
                    </span>
                    <span>{percent}%</span>
                  </div>
                  <div className="progress-track !h-2">
                    <div className="progress-fill" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
