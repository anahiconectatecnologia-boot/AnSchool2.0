'use client';

import { Moon, NotebookPen, Palette } from 'lucide-react';
import type { ThemeMode } from '@/types/anschool';
import { useApp } from '@/lib/appContext';

const OPTIONS: Array<{ id: ThemeMode; label: string; Icon: typeof Moon }> = [
  { id: 'pro-tech', label: 'Pro Tech', Icon: Moon },
  { id: 'pastel-study', label: 'Pastel Study', Icon: Palette },
  { id: 'libreta-clasica', label: 'Libreta Clásica', Icon: NotebookPen }
];

export default function ThemeSwitcher() {
  const { theme, setTheme } = useApp();
  return (
    <div
      role="radiogroup"
      aria-label="Tema visual"
      className="inline-flex items-center gap-1 rounded-2xl border border-line bg-card-2 p-1"
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(id)}
            className={`flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors ${
              active ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
            }`}
          >
            <Icon size={14} aria-hidden="true" />
            <span className="hidden xl:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
