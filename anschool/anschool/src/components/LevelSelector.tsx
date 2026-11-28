'use client';

import Link from 'next/link';
import { Backpack, BookOpen, GraduationCap, School } from 'lucide-react';
import type { EducationLevel } from '@/types/anschool';
import { useApp } from '@/lib/appContext';

export const LEVEL_META: Record<
  EducationLevel,
  { label: string; short: string; topics: string; Icon: typeof Backpack }
> = {
  primaria: {
    label: 'Primaria',
    short: 'Prim.',
    topics: 'Operaciones, fracciones, decimales, perímetros y áreas',
    Icon: Backpack
  },
  secundaria: {
    label: 'Secundaria',
    short: 'Sec.',
    topics: 'Proporcionalidad, ecuaciones lineales, álgebra y geometría',
    Icon: BookOpen
  },
  preparatoria: {
    label: 'Preparatoria',
    short: 'Prepa',
    topics: 'Funciones, trigonometría, geometría analítica y cálculo',
    Icon: School
  },
  universidad: {
    label: 'Universidad',
    short: 'Univ.',
    topics: 'Cálculo multivariable, álgebra lineal y demostraciones',
    Icon: GraduationCap
  }
};

export const LEVEL_ORDER: EducationLevel[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];

interface LevelSelectorProps {
  compact?: boolean;
  onChange?: (level: EducationLevel) => void;
}

export default function LevelSelector({ compact = false }: LevelSelectorProps) {
  const { level, profile } = useApp();
  const meta = LEVEL_META[level];
  return (
    <Link
      href="/perfil"
      className={`flex items-center gap-3 rounded-2xl border border-line bg-card-2 px-3 transition-colors hover:border-accent ${
        compact ? 'min-h-[3rem] py-1.5' : 'min-h-[4rem] py-2.5'
      }`}
      aria-label={`Tu nivel: ${meta.label}. Abrir perfil para cambiarlo`}
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl ${compact ? 'h-8 w-8 text-lg' : 'h-10 w-10 text-xl'}`}
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
      >
        {profile?.avatar ? <span aria-hidden="true">{profile.avatar}</span> : <meta.Icon size={compact ? 16 : 20} aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className={`block truncate font-extrabold ${compact ? 'text-xs' : 'text-sm'}`}>
          {profile?.name ? `${profile.name} · ` : ''}
          {meta.label}
          {profile?.grade ? ` · ${profile.grade}` : ''}
        </span>
        {!compact && <span className="block truncate text-xs text-muted">{meta.topics}</span>}
      </span>
      <span className="shrink-0 text-[0.7rem] font-extrabold" style={{ color: 'var(--accent)' }}>
        Mi perfil
      </span>
    </Link>
  );
}
