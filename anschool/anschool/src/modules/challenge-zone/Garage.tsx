'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import styles from './challenge.module.css';
import { useGame } from './GameContext';
import { levelProgress } from './avatar/look';
import AvatarSvg from './avatar/AvatarSvg';

const Loading = () => <p className={styles.sub}>Cargando…</p>;
const PilotCustomizer = dynamic(() => import('./PilotCustomizer'), { ssr: false, loading: Loading });
const CarCustomizer = dynamic(() => import('./CarCustomizer'), { ssr: false, loading: Loading });
const Shop = dynamic(() => import('./Shop'), { ssr: false, loading: Loading });
const Rewards = dynamic(() => import('./Rewards'), { ssr: false, loading: Loading });

type Tab = 'piloto' | 'coche' | 'tienda' | 'premios';
const TABS: [Tab, string][] = [
  ['piloto', '🧑‍✈️ Mi piloto'],
  ['coche', '🏎️ Mi coche'],
  ['tienda', '🛒 Tienda y mejoras'],
  ['premios', '🎁 Premios']
];

export default function Garage({ initialTab = 'piloto' }: { initialTab?: Tab }) {
  const { profile, student } = useGame();
  const [tab, setTab] = useState<Tab>(initialTab);
  const lp = levelProgress(profile.total_ganado);

  return (
    <div>
      <div className={`${styles.panel} ${styles.levelBanner}`}>
        <AvatarSvg look={profile.look} size={52} label="Tu piloto" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>
            {student.nombre || 'Piloto'} · Nivel {lp.level}
          </strong>
          <div className={styles.bar} style={{ marginTop: '.3rem' }} aria-hidden="true">
            <div className={styles.barFill} style={{ width: `${lp.pct}%` }} />
          </div>
          <span className={styles.mini}>{lp.needed ? `${lp.current}/${lp.needed} XP para el nivel ${lp.level + 1}` : 'Nivel máximo'}</span>
        </div>
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Garaje">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`${styles.tab} ${tab === id ? styles.tabOn : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'piloto' && <PilotCustomizer />}
      {tab === 'coche' && <CarCustomizer />}
      {tab === 'tienda' && <Shop />}
      {tab === 'premios' && <Rewards />}
    </div>
  );
}
