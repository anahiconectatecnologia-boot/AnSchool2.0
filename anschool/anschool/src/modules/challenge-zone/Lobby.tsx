'use client';

import Link from 'next/link';
import { Store } from 'lucide-react';
import styles from './challenge.module.css';
import { useGame } from './GameContext';
import { GAMES } from './games/meta';
import { ACHIEVEMENTS, DAILY_MISSIONS, titleFor } from './catalog';
import TopicPicker from './TopicPicker';
import AvatarSvg from './avatar/AvatarSvg';
import { levelProgress } from './avatar/look';

export default function Lobby() {
  const { student, profile } = useGame();
  const lp = levelProgress(profile.total_ganado);
  return (
    <div>
      <Link href="/desafios/garaje" className={`${styles.panel} ${styles.levelBanner}`} style={{ textDecoration: 'none', color: 'inherit', marginBottom: '.75rem' }}>
        <AvatarSvg look={profile.look} size={56} label="Tu piloto" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>
            Nivel {lp.level} · {titleFor(profile.total_ganado)}
          </strong>
          <div className={styles.bar} style={{ marginTop: '.3rem' }} aria-hidden="true">
            <div className={styles.barFill} style={{ width: `${lp.pct}%` }} />
          </div>
          <span className={styles.mini}>{lp.needed ? `${lp.current}/${lp.needed} XP · toca para personalizar a tu piloto y coche y reclamar premios` : 'Nivel máximo'}</span>
        </div>
      </Link>

      <TopicPicker />

      <div className={styles.grid}>
        <Link href="/desafios/carrera" className={styles.gameCard} style={{ borderColor: 'var(--cz-accent)' }}>
          <span className={styles.gameIcon} aria-hidden="true">
            🏎️
          </span>
          <span className={styles.tag}>Modo Carreras</span>
          <span className={styles.gameName}>Carrera Matemática</span>
          <span className={styles.gameDesc}>3 zonas, nitro limitado y rivales CPU. Responde para ganar velocidad.</span>
        </Link>
        {GAMES.map((g) => (
          <Link key={g.id} href={`/desafios/${g.id}`} className={styles.gameCard}>
            <span className={styles.gameIcon} aria-hidden="true">
              {g.emoji}
            </span>
            <span className={styles.tag}>{g.tag}</span>
            <span className={styles.gameName}>{g.name}</span>
            <span className={styles.gameDesc}>{g.desc}</span>
          </Link>
        ))}
        <Link href="/desafios/garaje" className={styles.gameCard}>
          <span className={styles.gameIcon} aria-hidden="true">
            <Store size={28} />
          </span>
          <span className={styles.tag}>Tienda</span>
          <span className={styles.gameName}>Garaje y premios</span>
          <span className={styles.gameDesc}>Personaliza piloto y coche, compra mejoras y reclama premios.</span>
        </Link>
      </div>

      <div className={styles.row2}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Misiones de hoy</h2>
          {DAILY_MISSIONS.map((m) => {
            const done = profile.misiones.hechas.includes(m.id);
            const prog = Math.min(m.target, profile.misiones.progreso[m.id] ?? 0);
            return (
              <div key={m.id} className={styles.mission}>
                <div className={styles.missionTop}>
                  <span>
                    {done ? '✅' : '🎯'} {m.label}
                  </span>
                  <span>
                    {prog}/{m.target} · +{m.reward}💎
                  </span>
                </div>
                <div className={styles.bar} aria-hidden="true">
                  <div className={styles.barFill} style={{ width: `${(prog / m.target) * 100}%` }} />
                </div>
              </div>
            );
          })}
        </section>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Logros</h2>
          <div style={{ display: 'grid', gap: '.35rem' }}>
            {ACHIEVEMENTS.map((a) => {
              const on = profile.logros.includes(a.id);
              return (
                <div key={a.id} style={{ opacity: on ? 1 : 0.45, fontSize: '.8rem', fontWeight: 800 }}>
                  {on ? a.emoji : '🔒'} {a.label}
                </div>
              );
            })}
          </div>
          <p className={styles.mini} style={{ marginTop: '.6rem' }}>
            Rango: <strong>{titleFor(profile.total_ganado)}</strong> · Aciertos totales: {profile.stats.correct} · Carreras ganadas: {profile.stats.wins}
          </p>
        </section>
      </div>
    </div>
  );
}
