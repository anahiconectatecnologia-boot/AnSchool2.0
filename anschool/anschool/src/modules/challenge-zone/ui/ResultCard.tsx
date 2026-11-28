'use client';

import Link from 'next/link';
import { RotateCcw, Store, Home } from 'lucide-react';
import styles from '../challenge.module.css';

interface Props {
  emoji: string;
  title: string;
  message?: string;
  stats: { label: string; value: string | number }[];
  points: number;
  onReplay: () => void;
}

export default function ResultCard({ emoji, title, message, stats, points, onReplay }: Props) {
  return (
    <div className={`${styles.panel} ${styles.result}`}>
      <div className={styles.bigEmoji} aria-hidden="true">
        {emoji}
      </div>
      <h2 className={styles.resTitle}>{title}</h2>
      {message && <p className={styles.sub}>{message}</p>}
      <div className={styles.stats} style={{ gridTemplateColumns: `repeat(${Math.min(stats.length + 1, 4)}, 1fr)` }}>
        {stats.map((s) => (
          <div key={s.label} className={styles.stat}>
            <div className={styles.statNum}>{s.value}</div>
            <div className={styles.statLbl}>{s.label}</div>
          </div>
        ))}
        <div className={styles.stat} style={{ borderColor: 'var(--cz-accent)' }}>
          <div className={styles.statNum}>+{points}</div>
          <div className={styles.statLbl}>EduPuntos</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onReplay}>
          <RotateCcw size={16} aria-hidden="true" /> Jugar de nuevo
        </button>
        <Link href="/desafios/garaje" className={styles.btn}>
          <Store size={16} aria-hidden="true" /> Garaje
        </Link>
        <Link href="/desafios" className={styles.btn}>
          <Home size={16} aria-hidden="true" /> Lobby
        </Link>
      </div>
    </div>
  );
}
