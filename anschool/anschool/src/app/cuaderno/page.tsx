'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookMarked, Plus, Sparkles } from 'lucide-react';
import type { Notebook } from '@/types/notebook';
import LevelSelector, { LEVEL_META } from '@/components/LevelSelector';
import MemoryCard from '@/components/MemoryCard';
import { useApp } from '@/lib/appContext';
import { createNotebook, listNotebooks, TOPIC_SUGGESTIONS } from '@/lib/notebooks';

export default function NotebooksPage() {
  const router = useRouter();
  const { level, memory, refreshMemory, notify } = useApp();
  const [notebooks, setNotebooks] = useState<Notebook[] | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setNotebooks(await listNotebooks());
  }, []);

  useEffect(() => {
    void load();
  }, [load, memory]);

  const topicById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof memory>['topics'][number]>();
    memory?.topics.forEach((t) => map.set(t.notebookId, t));
    return map;
  }, [memory]);

  const create = async (titulo: string, emoji?: string) => {
    const clean = titulo.trim();
    if (!clean || busy) return;
    setBusy(true);
    const nb = await createNotebook({ titulo: clean, nivel: level, emoji });
    await refreshMemory();
    notify(`Cuaderno "${nb.titulo}" creado`);
    router.push(`/cuaderno/${nb.id}`);
  };

  return (
    <div className="space-y-5">
      <section className="card anim-fade-up p-4 sm:p-6">
        <div className="mb-1 flex items-center gap-2">
          <BookMarked size={20} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          <h1 className="text-xl font-black tracking-tight sm:text-2xl">Mis cuadernos de apuntes</h1>
        </div>
        <p className="text-sm text-muted">
          Un cuaderno por tema. Guarda tus apuntes y fotos, revísalos cuando quieras y pídele a Anschool ejercicios
          parecidos para practicar: te guía paso a paso con pistas, <strong>nunca te da el resultado completo</strong>.
        </p>

        <div className="mt-4 space-y-3">
          <LevelSelector compact />
          <div className="flex flex-wrap gap-2">
            {TOPIC_SUGGESTIONS[level].map((s) => (
              <button
                key={s.titulo}
                type="button"
                className="chip cursor-pointer hover:border-accent"
                onClick={() => void create(s.titulo, s.emoji)}
                disabled={busy}
              >
                <span aria-hidden="true">{s.emoji}</span> {s.titulo}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void create(title);
            }}
          >
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Nuevo cuaderno de ${LEVEL_META[level].label.toLowerCase()}: ej. ${TOPIC_SUGGESTIONS[level][0].titulo}`}
              maxLength={60}
              aria-label="Nombre del cuaderno"
            />
            <button type="submit" className="btn btn-primary shrink-0" disabled={!title.trim() || busy}>
              <Plus size={16} aria-hidden="true" />
              Crear
            </button>
          </form>
        </div>
      </section>

      <MemoryCard />

      <section aria-label="Cuadernos">
        <h2 className="mb-3 text-lg font-extrabold">Tus cuadernos</h2>
        {notebooks === null ? (
          <div className="card h-24 animate-pulse" aria-hidden="true" />
        ) : notebooks.length === 0 ? (
          <div className="card-flat p-5 text-center text-sm text-muted">
            <Sparkles size={22} aria-hidden="true" className="mx-auto mb-2" style={{ color: 'var(--accent)' }} />
            Aún no tienes cuadernos. Toca un tema de arriba para crear el primero (o usa el Modo Demo para ver ejemplos).
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {notebooks.map((nb) => {
              const t = topicById.get(nb.id);
              return (
                <Link key={nb.id} href={`/cuaderno/${nb.id}`} className="card hover-lift flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card-2 text-2xl" aria-hidden="true">
                      {nb.emoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-extrabold leading-tight">{nb.titulo}</h3>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="chip !py-0.5">{LEVEL_META[nb.nivel].label}</span>
                        {t && t.status !== 'nuevo' && (
                          <span
                            className="chip !py-0.5"
                            style={{ color: t.status === 'refuerza' ? 'var(--danger)' : 'var(--accent)' }}
                          >
                            {t.status === 'domina' ? 'Lo dominas' : t.status === 'refuerza' ? 'Reforzar' : 'Avanzando'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-auto">
                    <div className="mb-1 flex justify-between text-xs font-bold text-muted">
                      <span>
                        {t?.exercisesSolved ?? 0}/{t?.exercisesTotal ?? 0} ejercicios
                      </span>
                      <span>{t?.mastery ?? 0}%</span>
                    </div>
                    <div className="progress-track !h-2">
                      <div className="progress-fill" style={{ width: `${t?.mastery ?? 0}%` }} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
