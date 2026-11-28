'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  Check,
  FileText,
  Loader2,
  Mic,
  PenTool,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Video
} from 'lucide-react';
import type { Difficulty, Notebook, NotebookEntry, PracticeExercise } from '@/types/notebook';
import MathText from '@/components/MathText';
import { LEVEL_META } from '@/components/LevelSelector';
import { PROVIDER_LABEL } from '@/components/ApiKeyModal';
import { useApp } from '@/lib/appContext';
import { compressImage } from '@/lib/aiAdapter';
import { generateExercises } from '@/lib/exerciseGen';
import {
  addEntry,
  addExercises,
  deleteEntry,
  deleteExercise,
  deleteNotebook,
  getNotebook,
  listEntries,
  listExercises,
  OP_LABEL
} from '@/lib/notebooks';

const DIFF_LABEL: Record<Difficulty, string> = { facil: 'Fácil', medio: 'Medio', reto: 'Reto' };
const STATUS_LABEL: Record<PracticeExercise['status'], string> = {
  nuevo: 'Nuevo',
  en_progreso: 'En progreso',
  dominado: 'Dominado'
};

export default function NotebookDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id ?? '';
  const { refreshMemory, notify, level, online } = useApp();
  const [notebook, setNotebook] = useState<Notebook | null | undefined>(undefined);
  const [entries, setEntries] = useState<NotebookEntry[]>([]);
  const [exercises, setExercises] = useState<PracticeExercise[]>([]);
  const [tab, setTab] = useState<'ejercicios' | 'apuntes'>('ejercicios');
  const [generating, setGenerating] = useState<string | null>(null);
  const [lastSource, setLastSource] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [manualEx, setManualEx] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const nb = await getNotebook(id);
    setNotebook(nb ?? null);
    if (!nb) return;
    const [en, ex] = await Promise.all([listEntries(id), listExercises(id)]);
    setEntries(en);
    setExercises(ex);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const resumable = useMemo(
    () =>
      [...exercises]
        .filter((e) => e.status === 'en_progreso')
        .sort((a, b) => b.updatedAt - a.updatedAt)[0],
    [exercises]
  );

  const after = async () => {
    await load();
    await refreshMemory();
  };

  const generate = async (opts: { entry?: NotebookEntry; label: string }) => {
    if (!notebook || generating) return;
    setGenerating(opts.label);
    const textNotes = entries.filter((e) => e.kind === 'apunte').slice(0, 3);
    const base = opts.entry
      ? opts.entry.kind === 'foto' || opts.entry.kind === 'pizarra'
        ? opts.entry.titulo
        : opts.entry.contenido
      : [
          ...textNotes.map((e) => `${e.titulo}: ${e.contenido}`),
          ...exercises.slice(-2).map((e) => e.enunciado)
        ].join('\n');
    const image = opts.entry && opts.entry.imageUrl ? opts.entry.imageUrl : null;
    const result = await generateExercises({
      nivel: notebook.nivel,
      tema: notebook.titulo,
      base,
      imageDataUrl: image,
      cantidad: 3
    });
    await addExercises(notebook.id, result.exercises, result.source === 'ia' ? 'ia' : 'plantilla', opts.entry?.id);
    const okAttempt = result.attempts.find((a) => a.status === 'ok');
    setLastSource(
      result.source === 'ia'
        ? `Generados por ${okAttempt ? PROVIDER_LABEL[okAttempt.provider] : 'IA'}${okAttempt?.model ? ` · ${okAttempt.model}` : ''}`
        : 'Generados localmente (sin conexión o sin llaves): pega una API key para ejercicios con IA'
    );
    setGenerating(null);
    setTab('ejercicios');
    notify('3 ejercicios nuevos: te guiaré paso a paso, sin darte el resultado');
    await after();
  };

  const saveNote = async () => {
    if (!notebook || !noteText.trim()) return;
    await addEntry({
      notebookId: notebook.id,
      kind: 'apunte',
      titulo: noteTitle.trim() || 'Apunte sin título',
      contenido: noteText.trim()
    });
    setNoteTitle('');
    setNoteText('');
    notify('Apunte guardado en tu cuaderno');
    await after();
  };

  const onPhoto = async (file: File | undefined | null) => {
    if (!file || !notebook) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImage(file);
      await addEntry({
        notebookId: notebook.id,
        kind: 'foto',
        titulo: noteTitle.trim() || `Foto del ${new Date().toLocaleDateString('es-MX')}`,
        contenido: '',
        imageUrl: dataUrl
      });
      setNoteTitle('');
      notify('Foto guardada. Ya puedes pedir ejercicios parecidos');
      await after();
    } catch {
      notify('No pude procesar esa imagen');
    } finally {
      setPhotoBusy(false);
    }
  };

  const addManual = async () => {
    if (!notebook || !manualEx.trim()) return;
    await addExercises(
      notebook.id,
      [{ enunciado: manualEx.trim(), concepto: notebook.titulo, dificultad: 'medio', pista_inicial: '' }],
      'manual'
    );
    setManualEx('');
    await after();
  };

  const removeNotebook = async () => {
    if (!notebook) return;
    if (!window.confirm(`¿Borrar el cuaderno "${notebook.titulo}" con todos sus apuntes y ejercicios?`)) return;
    await deleteNotebook(notebook.id);
    await refreshMemory();
    router.push('/cuaderno');
  };

  if (notebook === undefined) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm font-bold text-muted">
        <Loader2 size={18} aria-hidden="true" className="anim-spin" />
        Abriendo cuaderno…
      </div>
    );
  }
  if (notebook === null) {
    return (
      <div className="card p-6 text-center">
        <p className="font-extrabold">Ese cuaderno no existe.</p>
        <Link href="/cuaderno" className="btn btn-primary mt-3">
          Ver mis cuadernos
        </Link>
      </div>
    );
  }

  const solved = exercises.filter((e) => e.status === 'dominado').length;

  return (
    <div className="space-y-4">
      <div className="card anim-fade-up p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Link href="/cuaderno" className="btn btn-ghost !min-h-9 !w-9 !px-0" aria-label="Volver a cuadernos">
            <ArrowLeft size={17} aria-hidden="true" />
          </Link>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card-2 text-2xl" aria-hidden="true">
            {notebook.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-black leading-tight">{notebook.titulo}</h1>
            <p className="text-xs text-muted">
              {LEVEL_META[notebook.nivel].label} · {entries.length} apunte(s) · {solved}/{exercises.length} ejercicios
              dominados
            </p>
          </div>
          <button type="button" className="btn btn-ghost !min-h-9 !w-9 !px-0" onClick={removeNotebook} aria-label="Borrar cuaderno">
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>

        {resumable && (
          <Link
            href={`/scanner?practice=${resumable.id}`}
            className="mb-3 flex items-center gap-3 rounded-2xl border p-3"
            style={{ borderColor: 'var(--accent)', backgroundColor: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}
          >
            <RotateCcw size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
                Retomar donde te quedaste
              </span>
              <MathText text={resumable.enunciado} className="line-clamp-1 text-sm" />
            </span>
            <Play size={16} aria-hidden="true" />
          </Link>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void generate({ label: 'cuaderno' })}
            disabled={Boolean(generating)}
          >
            {generating === 'cuaderno' ? <Loader2 size={16} aria-hidden="true" className="anim-spin" /> : <Sparkles size={16} aria-hidden="true" />}
            Crear ejercicios parecidos
          </button>
          <Link href={`/pizarra?nb=${notebook.id}`} className="btn btn-ghost">
            <PenTool size={16} aria-hidden="true" />
            Pizarra
          </Link>
          <Link href="/llamada" className="btn btn-ghost">
            <Video size={16} aria-hidden="true" />
            Videollamada
          </Link>
        </div>
        {lastSource && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-muted">
            <Shuffle size={12} aria-hidden="true" />
            {lastSource}
          </p>
        )}
        {!online && <p className="mt-2 text-xs font-bold" style={{ color: 'var(--warn)' }}>Sin conexión: los ejercicios se generan con plantillas locales.</p>}
      </div>

      <div className="flex gap-2" role="tablist" aria-label="Secciones del cuaderno">
        {(['ejercicios', 'apuntes'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`btn flex-1 ${tab === t ? 'btn-primary' : 'btn-ghost'}`}
          >
            {t === 'ejercicios' ? `Ejercicios (${exercises.length})` : `Apuntes (${entries.length})`}
          </button>
        ))}
      </div>

      {tab === 'ejercicios' ? (
        <section className="space-y-3" aria-label="Ejercicios">
          {exercises.length === 0 && (
            <div className="card-flat p-5 text-center text-sm text-muted">
              Aún no hay ejercicios. Toca <strong>Crear ejercicios parecidos</strong> y Anschool inventa práctica a partir de tus apuntes.
            </div>
          )}
          {exercises.map((ex, i) => (
            <article key={ex.id} className="card p-4">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="chip !py-0.5">#{i + 1}</span>
                <span className="chip !py-0.5">{DIFF_LABEL[ex.dificultad]}</span>
                <span
                  className="chip !py-0.5"
                  style={{ color: ex.status === 'dominado' ? 'var(--accent)' : ex.status === 'en_progreso' ? 'var(--warn)' : 'var(--muted)' }}
                >
                  {ex.status === 'dominado' && <Check size={12} aria-hidden="true" />}
                  {STATUS_LABEL[ex.status]}
                </span>
                <span className="chip !py-0.5 !text-[0.65rem]">{ex.concepto}</span>
                {(Object.entries(ex.errores) as Array<[keyof typeof OP_LABEL, number]>).map(([cat, n]) => (
                  <span key={cat} className="chip !py-0.5 !text-[0.65rem]" style={{ color: 'var(--danger)' }}>
                    {OP_LABEL[cat]} ×{n}
                  </span>
                ))}
              </div>
              <MathText text={ex.enunciado} className="text-[0.95rem]" />
              {ex.pistaInicial && <p className="mt-1 text-xs italic text-muted">💡 {ex.pistaInicial}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/scanner?practice=${ex.id}`} className="btn btn-primary !min-h-9 !px-3 text-xs">
                  <Play size={14} aria-hidden="true" />
                  {ex.status === 'en_progreso' ? 'Retomar' : ex.status === 'dominado' ? 'Repasar' : 'Practicar'}
                </Link>
                <Link href={`/pizarra?ex=${ex.id}`} className="btn btn-ghost !min-h-9 !px-3 text-xs">
                  <PenTool size={14} aria-hidden="true" />
                  Pizarra
                </Link>
                <Link href={`/llamada?ex=${ex.id}`} className="btn btn-ghost !min-h-9 !px-3 text-xs">
                  <Mic size={14} aria-hidden="true" />
                  Con voz
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost ml-auto !min-h-9 !w-9 !px-0"
                  aria-label="Borrar ejercicio"
                  onClick={async () => {
                    await deleteExercise(ex.id);
                    await after();
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void addManual();
            }}
          >
            <input
              className="input"
              value={manualEx}
              onChange={(e) => setManualEx(e.target.value)}
              placeholder="Agrega un ejercicio de tu libro o tarea (acepta LaTeX con $…$)"
              aria-label="Enunciado de ejercicio propio"
            />
            <button type="submit" className="btn btn-ghost shrink-0" disabled={!manualEx.trim()}>
              <Plus size={16} aria-hidden="true" />
              Agregar
            </button>
          </form>
        </section>
      ) : (
        <section className="space-y-3" aria-label="Apuntes">
          <div className="card space-y-2 p-4">
            <input
              className="input"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Título del apunte (ej. Sumar fracciones)"
              maxLength={80}
              aria-label="Título del apunte"
            />
            <textarea
              className="input min-h-[7rem] resize-y"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Escribe lo que aprendiste. Puedes usar fórmulas: $\frac{1}{2}+\frac{1}{3}$"
              aria-label="Contenido del apunte"
            />
            {noteText.trim() && (
              <div className="card-flat p-3">
                <div className="mb-1 text-[0.65rem] font-extrabold uppercase tracking-wide text-muted">Vista previa</div>
                <MathText text={noteText} className="text-sm" />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => void saveNote()} disabled={!noteText.trim()}>
                <FileText size={16} aria-hidden="true" />
                Guardar apunte
              </button>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void onPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button type="button" className="btn btn-ghost" onClick={() => photoRef.current?.click()} disabled={photoBusy}>
                {photoBusy ? <Loader2 size={16} aria-hidden="true" className="anim-spin" /> : <Camera size={16} aria-hidden="true" />}
                Subir foto de mi cuaderno
              </button>
            </div>
          </div>

          {entries.length === 0 && (
            <div className="card-flat p-5 text-center text-sm text-muted">
              Guarda tu primer apunte o foto. Después podrás revisarlo y retomarlo cuando quieras.
            </div>
          )}
          {entries.map((en) => (
            <article key={en.id} className="card p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="chip !py-0.5">
                  {en.kind === 'apunte' ? '📝 Apunte' : en.kind === 'foto' ? '📷 Foto' : '🖊️ Pizarra'}
                </span>
                <h3 className="min-w-0 flex-1 truncate text-sm font-extrabold">{en.titulo}</h3>
                <span className="text-xs text-muted">{new Date(en.createdAt).toLocaleDateString('es-MX')}</span>
              </div>
              {en.imageUrl && (

                <img src={en.imageUrl} alt={en.titulo} className="mb-2 max-h-72 w-full rounded-xl bg-white object-contain" />
              )}
              {en.contenido && <MathText text={en.contenido} className="text-sm" />}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-ghost !min-h-9 !px-3 text-xs"
                  onClick={() => void generate({ entry: en, label: en.id })}
                  disabled={Boolean(generating)}
                >
                  {generating === en.id ? <Loader2 size={14} aria-hidden="true" className="anim-spin" /> : <Sparkles size={14} aria-hidden="true" />}
                  Ejercicios parecidos a este apunte
                </button>
                <button
                  type="button"
                  className="btn btn-ghost ml-auto !min-h-9 !w-9 !px-0"
                  aria-label="Borrar apunte"
                  onClick={async () => {
                    await deleteEntry(en.id);
                    await after();
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
      <p className="text-center text-[0.7rem] text-muted">
        Nivel actual del tutor: {LEVEL_META[level].label}. La IA nunca da el resultado completo: guía con pistas.
      </p>
    </div>
  );
}
