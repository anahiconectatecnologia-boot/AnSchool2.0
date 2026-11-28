'use client';

import { useEffect, useRef, useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import styles from '../challenge.module.css';
import { requestAiHint } from '../anschoolBridge';
import type { Level } from '../types';

interface Props {

  resetKey: string;
  level: Level;
  tema: string;
  enunciado: string;

  localHints: [string, string, string];
  onUse?: (count: number) => void;
  disabled?: boolean;
}

export default function HintPanel({ resetKey, level, tema, enunciado, localHints, onUse, disabled }: Props) {
  const [shown, setShown] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    setShown([]);
    setBusy(false);
  }, [resetKey]);

  const next = shown.length + 1;
  const full = shown.length >= 3;

  const local = () => {
    if (full) return;
    const list = [...shown, localHints[shown.length]];
    setShown(list);
    onUse?.(list.length);
  };

  const ai = async () => {
    if (full || busy) return;
    setBusy(true);
    const lvl = Math.min(3, next) as 1 | 2 | 3;
    const text = await requestAiHint({ nivel: level, enunciado, hintLevel: lvl, tema });
    if (!alive.current) return;
    setBusy(false);
    const list = [...shown, text ?? localHints[shown.length]];
    setShown(list);
    onUse?.(list.length);
  };

  return (
    <div>
      <div className={styles.hintRow}>
        <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={local} disabled={disabled || full}>
          <Lightbulb size={14} aria-hidden="true" /> Pista {full ? '(máx.)' : next}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={ai} disabled={disabled || full || busy} title="Pista del tutor IA (sin respuestas)">
          <Sparkles size={14} aria-hidden="true" /> {busy ? 'Pensando…' : 'Pista IA'}
        </button>
      </div>
      {shown.length > 0 && (
        <div className={styles.hintBox} role="status" aria-live="polite">
          {shown.map((h, i) => (
            <p key={i} style={{ margin: i ? '.35rem 0 0' : 0 }}>
              <strong>Pista {i + 1}:</strong> {h}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
