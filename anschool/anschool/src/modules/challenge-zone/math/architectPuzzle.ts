import { frac, type Frac } from './fraction';
import { applyOp, cloneM, fromInts, parSteps, type Matrix, type RowOp } from './matrix';
import { pick, randInt, type Rng } from './rng';
import type { Level } from '../types';

export interface ArchitectPuzzle {
  matrix: Matrix;
  size: number;
  par: number;
  vars: string[];
  title: string;
  story: string;
}

const MAX_ABS = 14;

function withinBounds(m: Matrix): boolean {
  return m.every((r) => r.every((x) => x.d === 1 && Math.abs(x.n) <= MAX_ABS));
}

export function generateArchitect(level: Level, rng: Rng): ArchitectPuzzle {
  const size = level === 'primaria' || level === 'secundaria' ? 2 : 3;
  const scrambles = level === 'primaria' ? 2 : level === 'secundaria' ? 3 : level === 'preparatoria' ? 4 : 6;
  for (let attempt = 0; attempt < 80; attempt++) {
    const sol = Array.from({ length: size }, () => randInt(rng, -4, 6));
    let m: Matrix = fromInts(
      Array.from({ length: size }, (_, r) => [...Array.from({ length: size }, (_, c) => (r === c ? 1 : 0)), sol[r]])
    );
    let ok = true;
    for (let s = 0; s < scrambles; s++) {
      const i = randInt(rng, 0, size - 1);
      let j = randInt(rng, 0, size - 1);
      if (j === i) j = (j + 1) % size;
      const kind = rng();
      let op: RowOp;
      if (kind < 0.12 && level !== 'primaria') op = { type: 'swap', i, j };
      else if (kind < 0.3 && level === 'universidad') op = { type: 'scale', i, k: frac(pick(rng, [2, 3, -1, -2])) };
      else op = { type: 'addmul', i, j, k: frac(pick(rng, [1, 2, -1, -2, 3])) };
      m = applyOp(m, op);
      if (!withinBounds(m)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const identityLike = m.every((r, ri) => r.every((x, ci) => ci >= size || x.n === (ri === ci ? 1 : 0)));
    if (identityLike) continue;
    const par = parSteps(m);
    if (par < 2) continue;
    const vars = size === 2 ? ['x', 'y'] : ['x', 'y', 'z'];
    return {
      matrix: cloneM(m),
      size,
      par,
      vars,
      title: size === 2 ? 'Sistema 2×2' : level === 'universidad' ? 'Gauss-Jordan 3×3' : 'Sistema 3×3',
      story:
        'Un arquitecto necesita encontrar las medidas (' +
        vars.join(', ') +
        ') de su estructura. Convierte la matriz aumentada en [ I | solución ] usando solo operaciones elementales de fila.'
    };
  }

  const fallback = fromInts([
    [2, 1, 0, 5],
    [1, 1, 0, 3]
  ]);
  return { matrix: fallback, size: 2, par: parSteps(fallback), vars: ['x', 'y'], title: 'Sistema 2×2', story: '' };
}

export function solutionOf(m: Matrix): Frac[] {
  return m.map((r) => r[r.length - 1]);
}
