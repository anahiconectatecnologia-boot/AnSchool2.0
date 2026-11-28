'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, RotateCcw } from 'lucide-react';
import styles from '../challenge.module.css';
import { applyOp, hintFor, isSolved, opLabel, type Matrix, type RowOp } from '../math/matrix';
import { fmt, frac, isZero, parseFrac, type Frac } from '../math/fraction';
import { generateArchitect, type ArchitectPuzzle } from '../math/architectPuzzle';
import { makeRng, newSeed } from '../math/rng';
import { useGame } from '../GameContext';
import { sfx, vibrate } from '../sfx';
import HintPanel from '../ui/HintPanel';
import ResultCard from '../ui/ResultCard';
import Confetti from '../ui/Confetti';

type Mode = 'addmul' | 'scale' | 'swap';

const K_PRESETS = ['-3', '-2', '-1', '-1/2', '1/2', '2', '3'];

function equation(row: Frac[], vars: string[]): string {
  const parts: string[] = [];
  vars.forEach((v, c) => {
    const k = row[c];
    if (isZero(k)) return;
    const abs = k.n < 0 ? frac(-k.n, k.d) : k;
    const coef = abs.n === 1 && abs.d === 1 ? '' : fmt(abs);
    parts.push(`${parts.length ? (k.n < 0 ? ' − ' : ' + ') : k.n < 0 ? '−' : ''}${coef}${v}`);
  });
  return `${parts.join('') || '0'} = ${fmt(row[row.length - 1])}`;
}

export default function ArchitectGame() {
  const { student, award, unlockAchievement } = useGame();
  const level = student.nivel_academico;
  const [run, setRun] = useState(0);
  const puzzle = useMemo<ArchitectPuzzle>(() => generateArchitect(level, makeRng(newSeed())), [level, run]);
  const [history, setHistory] = useState<{ m: Matrix; label: string }[]>([]);
  const [mode, setMode] = useState<Mode>('addmul');
  const [kText, setKText] = useState('-2');
  const [first, setFirst] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [done, setDone] = useState(false);
  const [earned, setEarned] = useState(0);
  const [confetti, setConfetti] = useState(0);

  const current = history.length ? history[history.length - 1].m : puzzle.matrix;
  const moves = history.length;
  const dragRef = useRef<number | null>(null);
  const applyRef = useRef<(i: number, j: number) => void>(() => undefined);

  const k = parseFrac(kText);

  const apply = useCallback(
    (i: number, j: number) => {
      setMsg(null);
      let op: RowOp;
      if (mode === 'swap') {
        if (i === j) return setMsg({ text: 'Elige dos filas distintas para intercambiar.', ok: false });
        op = { type: 'swap', i, j };
      } else if (mode === 'scale') {
        if (!k) return setMsg({ text: 'Escribe un número válido (por ejemplo 2, -1 o 1/2).', ok: false });
        if (isZero(k)) return setMsg({ text: 'No puedes multiplicar una fila por 0: perderías información.', ok: false });
        op = { type: 'scale', i, k };
      } else {
        if (i === j) return setMsg({ text: 'Usa dos filas distintas: una cambia y otra te ayuda.', ok: false });
        if (!k) return setMsg({ text: 'Escribe un número válido (por ejemplo 2, -1 o 1/2).', ok: false });
        if (isZero(k)) return setMsg({ text: 'Sumar 0·fila no cambia nada. Prueba otro número.', ok: false });
        op = { type: 'addmul', i, j, k };
      }
      try {
        const nextM = applyOp(current, op);
        const nextHist = [...history, { m: nextM, label: opLabel(op, fmt) }];
        setHistory(nextHist);
        sfx.click();
        if (isSolved(nextM)) {
          const over = Math.max(0, nextHist.length - puzzle.par);
          const pts = Math.max(10, 60 - over * 6 - hintsUsed * 4);
          const got = award(pts, { game: true, architectScore: pts });
          setEarned(got);
          setDone(true);
          setConfetti((c) => c + 1);
          sfx.win();
          if (nextHist.length <= puzzle.par) unlockAchievement('architect-par');
        }
      } catch (e) {
        setMsg({ text: e instanceof Error ? e.message : 'Operación no válida', ok: false });
        sfx.bad();
        vibrate(80);
      }
    },
    [mode, k, current, history, puzzle.par, hintsUsed, award, unlockAchievement]
  );
  applyRef.current = apply;

  const onRowClick = (i: number) => {
    if (done) return;
    if (mode === 'scale') return apply(i, i);
    if (first === null) {
      setFirst(i);
      return;
    }
    if (first === i) {
      setFirst(null);
      return;
    }

    const target = first;
    setFirst(null);
    apply(target, i);
  };

  const startDrag = (e: React.PointerEvent, i: number) => {
    if (done || mode === 'scale' || e.button > 0) return;
    dragRef.current = i;
    setDragFrom(i);
  };

  useEffect(() => {
    if (dragFrom === null) return;
    const rowAt = (x: number, y: number): number | null => {
      const el = document.elementFromPoint(x, y)?.closest('[data-arch-row]') as HTMLElement | null;
      if (!el) return null;
      const n = Number(el.dataset.archRow);
      return Number.isInteger(n) ? n : null;
    };
    const move = (e: PointerEvent) => setDragOver(rowAt(e.clientX, e.clientY));
    const up = (e: PointerEvent) => {
      const from = dragRef.current;
      const to = rowAt(e.clientX, e.clientY);
      dragRef.current = null;
      setDragFrom(null);
      setDragOver(null);
      if (from !== null && to !== null && to !== from) {
        setFirst(null);
        applyRef.current(to, from);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragFrom]);

  const undo = () => {
    setHistory((h) => h.slice(0, -1));
    setFirst(null);
    setMsg(null);
  };
  const reset = () => {
    setHistory([]);
    setFirst(null);
    setMsg(null);
  };
  const replay = () => {
    setRun((r) => r + 1);
    setHistory([]);
    setFirst(null);
    setMsg(null);
    setHintsUsed(0);
    setDone(false);
    setEarned(0);
  };

  if (done) {
    return (
      <>
        <Confetti run={confetti} />
        <ResultCard
          emoji="📐"
          title="¡Estructura resuelta!"
          message={`Solución: ${puzzle.vars.map((v, i) => `${v} = ${fmt(current[i][current[i].length - 1])}`).join(', ')}`}
          stats={[
            { label: 'Movimientos', value: moves },
            { label: 'Par', value: puzzle.par },
            { label: 'Pistas', value: hintsUsed }
          ]}
          points={earned}
          onReplay={replay}
        />
      </>
    );
  }

  const n = puzzle.size;
  const cols = `1.8rem repeat(${n + 1}, minmax(2.6rem, 1fr))`;
  const prompts: Record<Mode, string> = {
    addmul: '1) Toca la fila que va a CAMBIAR · o arrastra la fila ayudante sobre ella',
    scale: 'Toca la fila que quieres multiplicar por k',
    swap: first === null ? '1) Toca la primera fila a intercambiar' : '2) Toca la segunda fila'
  };
  const addmulSecond = mode === 'addmul' && first !== null ? `2) Toca la fila AYUDANTE: F${first + 1} ← F${first + 1} + k·(esa fila)` : prompts[mode];

  return (
    <div>
      <div className={styles.hud}>
        <div className={styles.pills}>
          <span className={styles.pill}>📐 {puzzle.title}</span>
          <span className={`${styles.pill} ${styles.pillAccent}`}>Movimientos {moves} / par {puzzle.par}</span>
        </div>
        <div className={styles.pills}>
          <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={undo} disabled={!moves}>
            <Undo2 size={14} aria-hidden="true" /> Deshacer
          </button>
          <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={reset} disabled={!moves}>
            <RotateCcw size={14} aria-hidden="true" /> Reiniciar
          </button>
        </div>
      </div>

      <div className={styles.panel}>
        <p className={styles.sub} style={{ textAlign: 'center', marginBottom: '.6rem' }}>
          {puzzle.story}
        </p>
        <div className={styles.matrixWrap}>
          <div className={styles.matrix} role="group" aria-label="Matriz aumentada">
            {current.map((row, r) => {
              const cls = [styles.row];
              if (first === r) cls.push(styles.rowSel);
              if (dragFrom === r) cls.push(styles.rowDrag);
              if (dragOver === r && dragFrom !== r) cls.push(styles.rowDrop);
              return (
                <div
                  key={r}
                  data-arch-row={r}
                  className={cls.join(' ')}
                  style={{ gridTemplateColumns: cols }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Fila ${r + 1}: ${equation(row, puzzle.vars)}`}
                  aria-pressed={first === r}
                  onClick={() => onRowClick(r)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onRowClick(r);
                    }
                  }}
                  onPointerDown={(e) => startDrag(e, r)}
                >
                  <span className={styles.rowLabel}>F{r + 1}</span>
                  {row.map((x, c) => (
                    <span key={c} className={`${styles.cell} ${c === r ? styles.cellPivot : ''} ${c === n ? styles.cellAug : ''}`}>
                      {fmt(x)}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
        <div className={styles.log} aria-label="Ecuaciones actuales" style={{ maxHeight: 'none', marginTop: '.6rem', textAlign: 'center' }}>
          {current.map((row, r) => (
            <span key={r}>{equation(row, puzzle.vars)}</span>
          ))}
        </div>
      </div>

      <div className={styles.panel} style={{ marginTop: '.75rem' }}>
        <div className={styles.ops} role="radiogroup" aria-label="Tipo de operación">
          {(
            [
              ['addmul', 'Fi ← Fi + k·Fj'],
              ['scale', 'Fi ← k·Fi'],
              ['swap', 'Fi ↔ Fj']
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              className={`${styles.btn} ${mode === m ? styles.btnPrimary : ''}`}
              onClick={() => {
                setMode(m);
                setFirst(null);
                setMsg(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {mode !== 'swap' && (
          <div className={styles.kRow}>
            <span className={styles.sub}>k =</span>
            {K_PRESETS.map((p) => (
              <button key={p} type="button" className={`${styles.kBtn} ${kText === p ? styles.kBtnOn : ''}`} onClick={() => setKText(p)}>
                {p}
              </button>
            ))}
            <input
              className={styles.kInput}
              value={kText}
              onChange={(e) => setKText(e.target.value)}
              inputMode="text"
              aria-label="Valor de k (entero o fracción)"
              placeholder="k"
            />
          </div>
        )}
        <p className={styles.sub} style={{ textAlign: 'center' }}>
          {addmulSecond}
        </p>
        <p className={`${styles.msg} ${msg ? (msg.ok ? styles.msgOk : styles.msgBad) : ''}`} role="status">
          {msg?.text ?? ''}
        </p>
        <HintPanel
          resetKey={`${run}-${moves}`}
          level={level}
          tema="Matrices y Gauss-Jordan"
          enunciado={`Sistema por Gauss-Jordan: ${current.map((r) => equation(r, puzzle.vars)).join('; ')}`}
          localHints={[hintFor(current, 1), hintFor(current, 2), hintFor(current, 3)]}
          onUse={() => setHintsUsed((h) => h + 1)}
        />
        {history.length > 0 && (
          <div className={styles.log}>
            {history.map((h, i) => (
              <span key={i}>
                {i + 1}. {h.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
