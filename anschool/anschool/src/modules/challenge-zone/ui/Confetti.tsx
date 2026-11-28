'use client';

import { useEffect, useMemo, useState } from 'react';
import styles from '../challenge.module.css';

const COLORS = ['#ff2d87', '#ff8cc1', '#22d3ee', '#facc15', '#a78bfa', '#4ade80'];

export default function Confetti({ run }: { run: number }) {
  const [on, setOn] = useState(false);
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 97) % 100,
        delay: (i % 9) * 0.07,
        color: COLORS[i % COLORS.length]
      })),
    []
  );
  useEffect(() => {
    if (!run) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), 2200);
    return () => clearTimeout(t);
  }, [run]);
  if (!on) return null;
  return (
    <div className={styles.confetti} aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} className={styles.confettiBit} style={{ left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s` }} />
      ))}
    </div>
  );
}
