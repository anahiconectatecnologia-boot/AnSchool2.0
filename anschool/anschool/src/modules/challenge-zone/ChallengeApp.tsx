'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import styles from './challenge.module.css';
import { GameProvider, useGame } from './GameContext';
import { gameById } from './games/meta';
import { titleFor } from './catalog';
import HowToPlay from './games/HowToPlay';
import { levelProgress } from './avatar/look';

const Loading = () => <p className={styles.sub}>Cargando…</p>;
const Lobby = dynamic(() => import('./Lobby'), { ssr: false, loading: Loading });
const Garage = dynamic(() => import('./Garage'), { ssr: false, loading: Loading });
const ArchitectGame = dynamic(() => import('./games/ArchitectGame'), { ssr: false, loading: Loading });
const QuizGame = dynamic(() => import('./games/QuizGame'), { ssr: false, loading: Loading });
const RaceGame = dynamic(() => import('./race/RaceGame'), { ssr: false, loading: Loading });

export type ChallengeView = 'lobby' | 'carrera' | 'garaje' | 'architect' | 'lightning' | 'detective' | 'patterns' | 'concepts';

function Shell({ view }: { view: ChallengeView }) {
  const { profile, sfxOn, toggleSfx, student, levelUp, clearLevelUp } = useGame();
  const meta = gameById(view);
  const title = view === 'lobby' ? 'Zona de Desafíos' : view === 'carrera' ? 'Carrera Matemática' : view === 'garaje' ? 'Garaje y premios' : meta?.name ?? 'Desafío';
  const howto = view === 'architect' ? 'architect' : view === 'carrera' ? 'race' : view === 'lobby' || view === 'garaje' ? null : 'quiz';

  let body: React.ReactNode;
  switch (view) {
    case 'lobby':
      body = <Lobby />;
      break;
    case 'garaje':
      body = <Garage />;
      break;
    case 'carrera':
      body = <RaceGame />;
      break;
    case 'architect':
      body = <ArchitectGame />;
      break;
    default:
      body = <QuizGame game={view} />;
  }

  return (
    <div className={`anschool-challenge-root ${styles.root}`}>
      <div className={styles.head}>
        <div>
          {view !== 'lobby' && (
            <Link href="/desafios" className={`${styles.btn} ${styles.btnSm}`} style={{ marginBottom: '.5rem' }}>
              <ArrowLeft size={14} aria-hidden="true" /> Lobby
            </Link>
          )}
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.sub}>
            {student.nombre || 'Jugador'} · {titleFor(profile.total_ganado)} · Nv {levelProgress(profile.total_ganado).level}
          </p>
        </div>
        <div className={styles.pills}>
          <span className={`${styles.pill} ${styles.pillAccent}`} aria-label={`${profile.edupuntos} EduPuntos`}>
            💎 {profile.edupuntos}
          </span>
          <span className={styles.pill}>🔥 {profile.racha}d</span>
          {howto && <HowToPlay kind={howto} storageKey={`anschool-howto-${howto}`} />}
          <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={toggleSfx} aria-label={sfxOn ? 'Silenciar sonidos' : 'Activar sonidos'} aria-pressed={sfxOn}>
            {sfxOn ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {levelUp && (
        <div className={styles.levelToast} role="alert">
          🎉 ¡Subiste al nivel {levelUp}!
          <div className={styles.mini}>Reclama tu recompensa y estrena lo nuevo en el garaje.</div>
          <button type="button" className={`${styles.btn} ${styles.btnSm}`} style={{ marginTop: '.4rem' }} onClick={clearLevelUp}>
            Genial
          </button>
        </div>
      )}
      {body}
    </div>
  );
}

export default function ChallengeApp({ view }: { view: ChallengeView }) {
  return (
    <GameProvider>
      <Shell view={view} />
    </GameProvider>
  );
}
