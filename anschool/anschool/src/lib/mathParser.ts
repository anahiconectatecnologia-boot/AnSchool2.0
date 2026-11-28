import type { ErrorCategory } from '@/types/anschool';

export interface Linear {
  a: number;
  b: number;
}

export type Solution = { kind: 'unique'; x: number } | { kind: 'identity' } | { kind: 'none' };

const EPS = 1e-9;

function normalize(src: string): string {
  return src
    .replace(/[−–—]/g, '-')
    .replace(/[×·⋅]/g, '*')
    .replace(/÷/g, '/')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/\\cdot/g, '*')
    .replace(/\\left|\\right/g, '')
    .replace(/\s+/g, '')
    .replace(/(\d),(\d)/g, '$1.$2')
    .toLowerCase();
}

function add(l: Linear, r: Linear): Linear {
  return { a: l.a + r.a, b: l.b + r.b };
}

function sub(l: Linear, r: Linear): Linear {
  return { a: l.a - r.a, b: l.b - r.b };
}

function neg(l: Linear): Linear {
  return { a: -l.a, b: -l.b };
}

function mul(l: Linear, r: Linear): Linear {
  if (Math.abs(l.a) > EPS && Math.abs(r.a) > EPS) throw new Error('no lineal');
  return { a: l.a * r.b + r.a * l.b, b: l.b * r.b };
}

function div(l: Linear, r: Linear): Linear {
  if (Math.abs(r.a) > EPS || Math.abs(r.b) < EPS) throw new Error('division no valida');
  return { a: l.a / r.b, b: l.b / r.b };
}

function isDigit(c: string | undefined): boolean {
  return c !== undefined && c >= '0' && c <= '9';
}

class LinearParser {
  private i = 0;

  constructor(private readonly s: string) {}

  parse(): Linear {
    const result = this.expr();
    if (this.i < this.s.length) throw new Error('sobran caracteres');
    return result;
  }

  private peek(): string | undefined {
    return this.s[this.i];
  }

  private expr(): Linear {
    let result = this.term();
    for (;;) {
      const c = this.peek();
      if (c === '+') {
        this.i++;
        result = add(result, this.term());
      } else if (c === '-') {
        this.i++;
        result = sub(result, this.term());
      } else {
        break;
      }
    }
    return result;
  }

  private term(): Linear {
    let result = this.unary();
    for (;;) {
      const c = this.peek();
      if (c === '*') {
        this.i++;
        result = mul(result, this.unary());
      } else if (c === '/') {
        this.i++;
        result = div(result, this.unary());
      } else if (c === 'x' || c === '(') {
        result = mul(result, this.unary());
      } else {
        break;
      }
    }
    return result;
  }

  private unary(): Linear {
    const c = this.peek();
    if (c === '-') {
      this.i++;
      return neg(this.unary());
    }
    if (c === '+') {
      this.i++;
      return this.unary();
    }
    return this.power();
  }

  private power(): Linear {
    const base = this.atom();
    if (this.peek() === '^') {
      this.i++;
      const exponent = this.atom();
      if (Math.abs(exponent.a) > EPS) throw new Error('exponente variable');
      const e = exponent.b;
      if (Math.abs(base.a) < EPS) return { a: 0, b: Math.pow(base.b, e) };
      if (Math.abs(e - 1) < EPS) return base;
      if (Math.abs(e) < EPS) return { a: 0, b: 1 };
      throw new Error('no lineal');
    }
    return base;
  }

  private atom(): Linear {
    const c = this.peek();
    if (c === '(') {
      this.i++;
      const inner = this.expr();
      if (this.peek() !== ')') throw new Error('parentesis sin cerrar');
      this.i++;
      return inner;
    }
    if (c === 'x') {
      this.i++;
      return { a: 1, b: 0 };
    }
    if (isDigit(c) || c === '.') {
      const start = this.i;
      while (isDigit(this.peek()) || this.peek() === '.') this.i++;
      const value = parseFloat(this.s.slice(start, this.i));
      if (Number.isNaN(value)) throw new Error('numero invalido');
      return { a: 0, b: value };
    }
    throw new Error('simbolo inesperado');
  }
}

export function parseLinear(src: string): Linear | null {
  const cleaned = normalize(src);
  if (!cleaned) return null;
  try {
    return new LinearParser(cleaned).parse();
  } catch {
    return null;
  }
}

export interface Equation {
  left: Linear;
  right: Linear;
}

export function parseEquation(src: string): Equation | null {
  const parts = src.split('=');
  if (parts.length !== 2) return null;
  const left = parseLinear(parts[0]);
  const right = parseLinear(parts[1]);
  if (!left || !right) return null;
  return { left, right };
}

export function solveEquation(eq: Equation): Solution {
  const a = eq.left.a - eq.right.a;
  const b = eq.right.b - eq.left.b;
  if (Math.abs(a) < EPS) {
    return Math.abs(b) < EPS ? { kind: 'identity' } : { kind: 'none' };
  }
  return { kind: 'unique', x: b / a };
}

export function sameSolution(s1: Solution, s2: Solution): boolean {
  if (s1.kind !== s2.kind) return false;
  if (s1.kind === 'unique' && s2.kind === 'unique') return Math.abs(s1.x - s2.x) < 1e-6;
  return true;
}

export function evalLinear(l: Linear, x: number): number {
  return l.a * x + l.b;
}

export function extractEquationLines(text: string): string[] {
  return text
    .split(/\n|;/)
    .map((line) =>
      line
        .replace(/^\s*(paso\s*\d+\s*[:.)-]?|\d+\s*[.)]|[→⇒>-]+)\s*/i, '')
        .replace(/^\s*[=]\s*(?=.*=)/, '')
        .replace(/\$/g, '')
        .trim()
    )
    .filter((line) => line.includes('='));
}

export interface BrokenStep {
  index: number;
  previous: string;
  current: string;
  studentX: number | null;
  firstEquation: Equation;
}

export function findFirstBrokenStep(lines: string[]): BrokenStep | null {
  const parsed = lines.map((line) => ({ line, eq: parseEquation(line) }));
  let lastValid: { line: string; eq: Equation; index: number } | null = null;
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i];
    if (!item.eq) continue;
    if (lastValid) {
      const prevSolution = solveEquation(lastValid.eq);
      const curSolution = solveEquation(item.eq);
      if (!sameSolution(prevSolution, curSolution)) {
        const firstItem = parsed.find((p) => p.eq !== null);
        const firstEquation = (firstItem?.eq ?? lastValid.eq) as Equation;
        return {
          index: i,
          previous: lastValid.line,
          current: item.line,
          studentX: curSolution.kind === 'unique' ? curSolution.x : null,
          firstEquation
        };
      }
    }
    lastValid = { line: item.line, eq: item.eq, index: i };
  }
  return null;
}

export function hasParsableEquations(lines: string[]): boolean {
  return lines.some((line) => parseEquation(line) !== null);
}

export function classifyLinearError(previous: string, current: string): ErrorCategory {
  if (/-\s*\(/.test(previous) || /-\s*\(/.test(current)) return 'signos';
  if (/\//.test(previous) || /\//.test(current)) return 'fracciones';
  return 'despeje';
}

export function parsePolynomial(src: string): number[] | null {
  let cleaned = normalize(src).replace(/^(y|f\(x\)|z)=/, '');
  if (!cleaned || /[^0-9x+\-.^]/.test(cleaned)) return null;
  if (cleaned[0] !== '+' && cleaned[0] !== '-') cleaned = `+${cleaned}`;
  const terms = cleaned.match(/[+-][^+-]+/g);
  if (!terms) return null;
  const coeffs = [0, 0, 0, 0];
  for (const term of terms) {
    const m = /^([+-])(\d*\.?\d*)(x(?:\^(\d))?)?$/.exec(term);
    if (!m) return null;
    const sign = m[1] === '-' ? -1 : 1;
    const hasX = m[3] !== undefined;
    const numText = m[2];
    const coef = numText === '' ? (hasX ? 1 : NaN) : parseFloat(numText);
    if (Number.isNaN(coef)) return null;
    const power = hasX ? (m[4] !== undefined ? parseInt(m[4], 10) : 1) : 0;
    if (power > 3) return null;
    coeffs[power] += sign * coef;
  }
  return coeffs;
}
