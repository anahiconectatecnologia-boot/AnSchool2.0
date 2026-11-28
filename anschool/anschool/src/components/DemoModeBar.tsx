'use client';

import { useRouter } from 'next/navigation';
import { Backpack, BookOpen, GraduationCap, PlayCircle, RefreshCw, School, Sparkles } from 'lucide-react';
import type { EducationLevel } from '@/types/anschool';
import { PRESETS } from '@/lib/demoPresets';
import { useApp } from '@/lib/appContext';

const ICONS: Record<EducationLevel, typeof Backpack> = {
  primaria: Backpack,
  secundaria: BookOpen,
  preparatoria: School,
  universidad: GraduationCap
};

const LABELS: Record<EducationLevel, string> = {
  primaria: 'Primaria',
  secundaria: 'Secundaria',
  preparatoria: 'Preparatoria',
  universidad: 'Universidad'
};

interface DemoModeBarProps {
  open: boolean;
  onToggle: () => void;
}

export function DemoModeButton({ open, onToggle }: DemoModeBarProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="btn btn-primary !min-h-9 !px-3"
    >
      <Sparkles size={16} aria-hidden="true" />
      <span>Modo Demo</span>
    </button>
  );
}

export default function DemoModeBar({ open, onToggle }: DemoModeBarProps) {
  const router = useRouter();
  const { setLevel, loadDemoProgress, notify } = useApp();

  if (!open) return null;

  const launch = (id: string, level: EducationLevel) => {
    setLevel(level);
    loadDemoProgress();
    notify('Modo Demo: racha de 7 días y Radar de errores cargados');
    onToggle();
    router.push(`/scanner?demo=${id}&t=${Date.now()}`);
  };

  const onlyProgress = () => {
    loadDemoProgress();
    notify('Racha de 7 días y Radar de errores cargados');
    onToggle();
    router.push('/');
  };

  return (
    <div className="anim-slide-down border-b border-line bg-card" role="region" aria-label="Modo Demo para jueces">
      <div className="mx-auto max-w-6xl px-3 py-3 sm:px-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <PlayCircle size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          <h2 className="text-sm font-extrabold">Escenarios listos para probar · sin configurar nada</h2>
          <button type="button" className="btn btn-ghost ml-auto !min-h-8 !px-3 !py-1 text-xs" onClick={onlyProgress}>
            <RefreshCw size={14} aria-hidden="true" />
            Solo racha y radar
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PRESETS.map((preset) => {
            const Icon = ICONS[preset.nivel];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => launch(preset.id, preset.nivel)}
                className="card-flat hover-lift flex items-center gap-3 p-3 text-left"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-muted">{LABELS[preset.nivel]}</span>
                  <span className="block truncate text-sm font-extrabold">{preset.titulo}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
