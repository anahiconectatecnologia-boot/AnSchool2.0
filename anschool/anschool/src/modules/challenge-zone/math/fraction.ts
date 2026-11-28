export interface Frac {
  n: number;
  d: number;
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}

export function frac(n: number, d = 1): Frac {
  if (d === 0) throw new Error('denominador cero');
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

export const ZERO = frac(0);
export const ONE = frac(1);

export const add = (a: Frac, b: Frac): Frac => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac): Frac => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Frac, b: Frac): Frac => frac(a.n * b.n, a.d * b.d);
export const div = (a: Frac, b: Frac): Frac => {
  if (b.n === 0) throw new Error('división entre cero');
  return frac(a.n * b.d, a.d * b.n);
};
export const neg = (a: Frac): Frac => frac(-a.n, a.d);
export const isZero = (a: Frac): boolean => a.n === 0;
export const isOne = (a: Frac): boolean => a.n === 1 && a.d === 1;
export const eq = (a: Frac, b: Frac): boolean => a.n === b.n && a.d === b.d;

export function fmt(a: Frac): string {
  return a.d === 1 ? String(a.n) : `${a.n}/${a.d}`;
}

export function parseFrac(raw: string): Frac | null {
  const s = raw.trim().replace('−', '-').replace(',', '.');
  if (!s) return null;
  const m = s.match(/^(-?\d+(?:\.\d+)?)(?:\/(-?\d+))?$/);
  if (!m) return null;
  let n = Number(m[1]);
  let d = m[2] ? Number(m[2]) : 1;
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return null;
  while (!Number.isInteger(n)) {
    n *= 10;
    d *= 10;
    if (d > 1e6) return null;
  }
  return frac(n, d);
}
