import { add, div, eq, frac, isOne, isZero, mul, neg, ONE, ZERO, type Frac } from './fraction';

export type Matrix = Frac[][];

export type RowOp =
  | { type: 'swap'; i: number; j: number }
  | { type: 'scale'; i: number; k: Frac }
  | { type: 'addmul'; i: number; j: number; k: Frac };

export function cloneM(m: Matrix): Matrix {
  return m.map((r) => r.map((x) => ({ ...x })));
}

export function fromInts(rows: number[][]): Matrix {
  return rows.map((r) => r.map((x) => frac(x)));
}

export function applyOp(m: Matrix, op: RowOp): Matrix {
  const out = cloneM(m);
  if (op.type === 'swap') {
    [out[op.i], out[op.j]] = [out[op.j], out[op.i]];
  } else if (op.type === 'scale') {
    if (isZero(op.k)) throw new Error('no se puede multiplicar una fila por 0');
    out[op.i] = out[op.i].map((x) => mul(x, op.k));
  } else {
    if (op.i === op.j) throw new Error('usa dos filas distintas');
    out[op.i] = out[op.i].map((x, c) => add(x, mul(out[op.j][c], op.k)));
  }
  return out;
}

export function isSolved(m: Matrix): boolean {
  const n = m.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!eq(m[r][c], r === c ? ONE : ZERO)) return false;
    }
  }
  return true;
}

export function nextOp(m: Matrix): RowOp | null {
  const n = m.length;
  for (let c = 0; c < n; c++) {

    const done = m.every((row, r) => eq(row[c], r === c ? ONE : ZERO));
    if (done) continue;
    if (isZero(m[c][c])) {
      const r = m.findIndex((row, idx) => idx > c && !isZero(row[c]));
      if (r === -1) return null;
      return { type: 'swap', i: c, j: r };
    }
    if (!isOne(m[c][c])) return { type: 'scale', i: c, k: div(ONE, m[c][c]) };
    for (let r = 0; r < n; r++) {
      if (r !== c && !isZero(m[r][c])) return { type: 'addmul', i: r, j: c, k: neg(m[r][c]) };
    }
  }
  return null;
}

export function parSteps(m: Matrix): number {
  let cur = m;
  let count = 0;
  while (count < 60) {
    const op = nextOp(cur);
    if (!op) break;
    cur = applyOp(cur, op);
    count++;
  }
  return count;
}

export function hintFor(m: Matrix, level: 1 | 2 | 3): string {
  const op = nextOp(m);
  if (!op) return isSolved(m) ? '¡Ya está resuelto!' : 'Revisa si alguna fila quedó con ceros: ese sistema podría no tener solución única.';
  const n = m.length;
  let col = 0;
  for (let c = 0; c < n; c++) {
    if (!m.every((row, r) => eq(row[c], r === c ? ONE : ZERO))) {
      col = c;
      break;
    }
  }
  if (level === 1) return `Trabaja la columna ${col + 1}: queremos un 1 en la diagonal y ceros en el resto de esa columna.`;
  if (level === 2) {
    if (op.type === 'swap') return 'El elemento de la diagonal es 0. Necesitas una operación de tipo INTERCAMBIAR filas.';
    if (op.type === 'scale') return 'El pivote no vale 1. Necesitas una operación de tipo MULTIPLICAR una fila por un número.';
    return 'El pivote ya vale 1. Necesitas una operación de tipo SUMAR a una fila un múltiplo de otra, para crear un cero.';
  }
  if (op.type === 'swap') return `Piensa en las filas F${op.i + 1} y F${op.j + 1}: una de ellas tiene un valor distinto de 0 en la columna ${col + 1}.`;
  if (op.type === 'scale') return `La fila a modificar es F${op.i + 1}. ¿Por qué número la multiplicas para que su pivote sea 1? (pista: piensa en el inverso)`;
  return `Quieres anular un elemento de F${op.i + 1} usando F${op.j + 1}. ¿Qué número, multiplicado por el pivote de F${op.j + 1}, cancela ese elemento al sumar?`;
}

export function opLabel(op: RowOp, f: (x: Frac) => string): string {
  if (op.type === 'swap') return `F${op.i + 1} ↔ F${op.j + 1}`;
  if (op.type === 'scale') return `F${op.i + 1} ← (${f(op.k)})·F${op.i + 1}`;
  return `F${op.i + 1} ← F${op.i + 1} + (${f(op.k)})·F${op.j + 1}`;
}
