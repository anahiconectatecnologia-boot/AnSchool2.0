'use client';

import { useEffect, useRef, useState } from 'react';
import { Flame, Star, WifiOff } from 'lucide-react';
import { useApp } from '@/lib/appContext';

export default function StreakAndXPBar() {
  const { streak, progress, lessonProgress, online } = useApp();
  const [gain, setGain] = useState<number | null>(null);
  const previousXp = useRef<number | null>(null);

  useEffect(() => {
    if (previousXp.current !== null && progress.xp > previousXp.current) {
      setGain(progress.xp - previousXp.current);
      const timer = setTimeout(() => setGain(null), 1400);
      previousXp.current = progress.xp;
      return () => clearTimeout(timer);
    }
    previousXp.current = progress.xp;
    return undefined;
  }, [progress.xp]);

  const percent = Math.round(Math.min(1, Math.max(0, lessonProgress)) * 100);

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3" aria-label="Progreso">
      <div
        className="chip shrink-0"
        title={`Racha de ${streak} día(s)`}
        style={{ borderColor: streak > 0 ? 'var(--warn)' : undefined }}
      >
        <Flame
          size={15}
          aria-hidden="true"
          className={streak > 0 ? 'anim-flame' : ''}
          style={{ color: streak > 0 ? 'var(--warn)' : 'var(--muted)' }}
        />
        <span>{streak}</span>
      </div>
      <div className="chip relative shrink-0" title="Puntos de experiencia">
        <Star size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <span>{progress.xp} XP</span>
        {gain !== null && (
          <span
            className="anim-xp pointer-events-none absolute -top-5 right-0 text-xs font-extrabold"
            style={{ color: 'var(--accent)' }}
          >
            +{gain}
          </span>
        )}
      </div>
      <div className="hidden min-w-[6rem] flex-1 sm:block" title="Progreso de la lección">
        <div
          className="progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Progreso de la lección"
        >
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>
      {!online && (
        <div className="chip shrink-0" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          <WifiOff size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Sin conexión</span>
        </div>
      )}
    </div>
  );
}
