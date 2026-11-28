'use client';

import { useState } from 'react';
import styles from './challenge.module.css';
import { useGame } from './GameContext';
import { PRIZES, isUnlocked, itemById, unlockText } from './catalog';
import { MAX_PILOT_LEVEL, levelProgress, levelReward, unlocksAtLevel } from './avatar/look';
import { sfx } from './sfx';

export default function Rewards() {
  const { profile, claimPrize, claimLevel } = useGame();
  const [msg, setMsg] = useState('');
  const lp = levelProgress(profile.total_ganado);

  const onPrize = (id: string, label: string) => {
    if (claimPrize(id)) {
      sfx.win();
      setMsg(`¡Premio reclamado: ${label}!`);
    }
  };

  const onLevel = (n: number) => {
    if (claimLevel(n)) {
      sfx.win();
      setMsg(`¡Recompensa del nivel ${n}: +${levelReward(n)} EduPuntos!`);
    }
  };

  return (
    <div>
      <p className={`${styles.msg} ${styles.msgOk}`} role="status" style={{ minHeight: '1.4rem' }}>
        {msg}
      </p>
      <div className={styles.row2} style={{ marginTop: 0 }}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Camino de experiencia</h2>
          {Array.from({ length: MAX_PILOT_LEVEL - 1 }, (_, i) => i + 2).map((n) => {
            const reached = lp.level >= n;
            const done = profile.premios.includes(`lvl-${n}`);
            const unlocks = unlocksAtLevel(n);
            return (
              <div key={n} className={`${styles.rewardRow} ${reached && !done ? styles.rewardRowOn : ''} ${done ? styles.rewardRowDone : ''}`}>
                <div className={styles.rewardInfo}>
                  <strong>
                    Nivel {n} · +{levelReward(n)}💎
                  </strong>
                  {unlocks.length > 0 && <span className={styles.mini}>Desbloquea: {unlocks.join(', ')}</span>}
                </div>
                <button type="button" className={`${styles.btn} ${styles.btnSm} ${reached && !done ? styles.btnPrimary : ''}`} disabled={!reached || done} onClick={() => onLevel(n)}>
                  {done ? '✓' : reached ? 'Reclamar' : '🔒'}
                </button>
              </div>
            );
          })}
        </section>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Premios por logros</h2>
          {PRIZES.map((p) => {
            const ok = isUnlocked(profile, p.need);
            const done = profile.premios.includes(p.id);
            const reward = [p.points ? `+${p.points}💎` : '', p.item ? itemById(p.item)?.name ?? '' : ''].filter(Boolean).join(' · ');
            return (
              <div key={p.id} className={`${styles.rewardRow} ${ok && !done ? styles.rewardRowOn : ''} ${done ? styles.rewardRowDone : ''}`}>
                <div className={styles.rewardInfo}>
                  <strong>
                    {p.emoji} {p.label}
                  </strong>
                  <span className={styles.mini}>
                    {reward} · {unlockText(profile, p.need)}
                  </span>
                </div>
                <button type="button" className={`${styles.btn} ${styles.btnSm} ${ok && !done ? styles.btnPrimary : ''}`} disabled={!ok || done} onClick={() => onPrize(p.id, p.label)}>
                  {done ? '✓' : ok ? 'Reclamar' : '🔒'}
                </button>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
