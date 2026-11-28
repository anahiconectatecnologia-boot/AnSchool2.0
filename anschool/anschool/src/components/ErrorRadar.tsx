'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Crosshair, Target } from 'lucide-react';
import type { ErrorCategory } from '@/types/anschool';
import { ERROR_CATEGORIES, type ProgressState } from '@/lib/db';

export const CATEGORY_LABEL: Record<ErrorCategory, string> = {
  signos: 'Signos',
  despeje: 'Despeje',
  fracciones: 'Fracciones',
  factorizacion: 'Factorización',
  derivacion: 'Derivación',
  integracion: 'Integración',
  algebra_lineal: 'Álgebra lineal',
  geometria: 'Geometría',
  logica_general: 'Lógica general'
};

export const CATEGORY_BOOK: Record<ErrorCategory, string> = {
  signos: 'algebra-signos',
  despeje: 'ecuaciones',
  fracciones: 'fracciones',
  factorizacion: 'algebra-signos',
  derivacion: 'calculo',
  integracion: 'calculo',
  algebra_lineal: 'algebra-lineal',
  geometria: 'geometria',
  logica_general: 'ecuaciones'
};

interface ErrorRadarProps {
  radar: ProgressState['radar'];
}

const SIZE = 260;
const CENTER = SIZE / 2;
const RADIUS = 92;

function polar(index: number, total: number, value: number): [number, number] {
  const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
  return [CENTER + Math.cos(angle) * RADIUS * value, CENTER + Math.sin(angle) * RADIUS * value];
}

export default function ErrorRadar({ radar }: ErrorRadarProps) {
  const entries = useMemo(
    () => ERROR_CATEGORIES.map((c) => ({ category: c, count: radar[c] ?? 0 })),
    [radar]
  );
  const max = Math.max(1, ...entries.map((e) => e.count));
  const total = entries.reduce((sum, e) => sum + e.count, 0);
  const sorted = [...entries].sort((a, b) => b.count - a.count);
  const top = sorted[0];

  const polygon = entries
    .map((e, i) => polar(i, entries.length, Math.max(0.06, e.count / max)).join(','))
    .join(' ');

  return (
    <section className="card p-4 sm:p-5" aria-label="Radar de errores">
      <div className="mb-3 flex items-center gap-2">
        <Crosshair size={18} aria-hidden="true" style={{ color: 'var(--danger)' }} />
        <h2 className="text-base font-extrabold">Radar de errores</h2>
        <span className="chip ml-auto">{total} detectados</span>
      </div>

      <div className="flex flex-col items-center gap-4 md:flex-row md:items-start">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-60 w-60 shrink-0"
          role="img"
          aria-label="Gráfica de radar con tus patrones de error"
        >
          {[0.25, 0.5, 0.75, 1].map((ring) => (
            <polygon
              key={ring}
              points={entries.map((_, i) => polar(i, entries.length, ring).join(',')).join(' ')}
              fill="none"
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}
          {entries.map((e, i) => {
            const [x, y] = polar(i, entries.length, 1);
            const [lx, ly] = polar(i, entries.length, 1.2);
            return (
              <g key={e.category}>
                <line x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="var(--line)" strokeWidth={1} />
                <text
                  x={lx}
                  y={ly}
                  fontSize={8.5}
                  fontWeight={700}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--muted)"
                >
                  {CATEGORY_LABEL[e.category]}
                </text>
              </g>
            );
          })}
          <polygon
            points={polygon}
            fill="var(--danger)"
            fillOpacity={0.22}
            stroke="var(--danger)"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {entries.map((e, i) => {
            const [x, y] = polar(i, entries.length, Math.max(0.06, e.count / max));
            return <circle key={e.category} cx={x} cy={y} r={3.2} fill="var(--danger)" />;
          })}
        </svg>

        <div className="w-full flex-1 space-y-2">
          {sorted.map((e) => (
            <div key={e.category} className="flex items-center gap-2 text-sm">
              <span className="w-28 shrink-0 font-semibold">{CATEGORY_LABEL[e.category]}</span>
              <div className="progress-track h-2.5 flex-1">
                <div
                  className="h-full rounded-full anim-bar"
                  style={{
                    width: `${(e.count / max) * 100}%`,
                    backgroundColor: 'var(--danger)'
                  }}
                />
              </div>
              <span className="w-6 text-right font-bold tabular-nums">{e.count}</span>
            </div>
          ))}
          {top && top.count > 0 && (
            <Link
              href={`/book/${CATEGORY_BOOK[top.category]}`}
              className="btn btn-ghost mt-3 w-full justify-start"
            >
              <Target size={16} aria-hidden="true" style={{ color: 'var(--danger)' }} />
              Reforzar {CATEGORY_LABEL[top.category].toLowerCase()}: micro-lección recomendada
            </Link>
          )}
          {total === 0 && (
            <p className="text-sm text-muted">
              Aún no hay errores registrados. Sube un apunte o activa el Modo Demo para poblar tu radar.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
