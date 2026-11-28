'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Timer } from 'lucide-react';
import styles from '../challenge.module.css';
import type { GameId, Question } from '../types';
import { loadQuestions, type Supply } from '../questionSource';
import { makeRng, newSeed } from '../math/rng';
import { useGame } from '../GameContext';
import { sfx, vibrate } from '../sfx';
import HintPanel from '../ui/HintPanel';
import ResultCard from '../ui/ResultCard';
import Confetti from '../ui/Confetti';
import { gameById } from './meta';

type QuizId = Exclude<GameId, 'architect'>;

const CONFIG: Record<QuizId, { rounds: number; seconds: number; lives: number }> = {
  lightning: { rounds: 10, seconds: 12, lives: 0 },
  detective: { rounds: 8, seconds: 0, lives: 3 },
  patterns: { rounds: 8, seconds: 0, lives: 3 },
  concepts: { rounds: 8, seconds: 0, lives: 0 }
};

export default function QuizGame({ game }: { game: QuizId }) {
  const { student, award, unlockAchievement, ready, topic, mode } = useGame();
  const cfg = CONFIG[game];
  const meta = gameById(game);
  const level = student.nivel_academico;

  const [run, setRun] = useState(0);
  const [supply, setSupply] = useState<Supply | null>(null);
  const questions = useMemo<Question[]>(() => supply?.questions ?? [], [supply]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [lives, setLives] = useState(cfg.lives);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hints, setHints] = useState(0);
  const [left, setLeft] = useState(cfg.seconds);
  const [done, setDone] = useState(false);
  const [earned, setEarned] = useState(0);
  const [confetti, setConfetti] = useState(0);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finished = useRef(false);

  const q = questions[idx];

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setSupply(null);
    loadQuestions({ game, topic, level, n: cfg.rounds, mode, rng: makeRng(newSeed()) }).then((r) => {
      if (!cancelled) {
        setSupply(r);
        setLeft(cfg.seconds);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [game, topic, level, mode, cfg.rounds, run, ready]);

  const finish = useCallback(
    (finalScore: number, finalCorrect: number, best: number) => {
      if (finished.current) return;
      finished.current = true;
      const pts = award(finalScore, { correct: finalCorrect, game: true });
      setEarned(pts);
      setDone(true);
      if (best >= 5) unlockAchievement('streak-5');
      if (finalCorrect >= Math.ceil(cfg.rounds * 0.7)) {
        setConfetti((c) => c + 1);
        sfx.win();
      }
    },
    [award, unlockAchievement, cfg.rounds]
  );

  const next = useCallback(
    (nextScore: number, nextCorrect: number, nextLives: number, best: number) => {
      const last = idx + 1 >= questions.length;
      if (last || (cfg.lives > 0 && nextLives <= 0)) {
        finish(nextScore, nextCorrect, best);
        return;
      }
      setIdx((i) => i + 1);
      setPicked(null);
      setHints(0);
      setLeft(cfg.seconds);
    },
    [idx, questions.length, cfg.lives, cfg.seconds, finish]
  );

  const answer = useCallback(
    (choice: number) => {
      if (!q || picked !== null || done) return;
      setPicked(choice);
      const ok = choice === q.answer;
      let nScore = score;
      let nCorrect = correct;
      let nLives = lives;
      let nStreak = streak;
      if (ok) {
        const base = Math.max(3, 10 - hints * 3);
        const mult = game === 'lightning' ? 1 + Math.min(streak, 4) * 0.25 : 1;
        nScore += Math.round(base * mult);
        nCorrect += 1;
        nStreak += 1;
        sfx.ok();
      } else {
        nStreak = 0;
        if (cfg.lives > 0) nLives -= 1;
        sfx.bad();
        vibrate(120);
      }
      const best = Math.max(bestStreak, nStreak);
      setScore(nScore);
      setCorrect(nCorrect);
      setLives(nLives);
      setStreak(nStreak);
      setBestStreak(best);
      advance.current = setTimeout(() => next(nScore, nCorrect, nLives, best), ok ? 800 : 1500);
    },
    [q, picked, done, score, correct, lives, streak, hints, game, cfg.lives, bestStreak, next]
  );

  useEffect(() => {
    if (!cfg.seconds || done || picked !== null || !ready || !supply) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [cfg.seconds, done, picked, idx, ready, supply]);

  useEffect(() => {
    if (cfg.seconds && supply && left <= 0 && picked === null && !done) answer(-1);
  }, [left, cfg.seconds, picked, done, answer, supply]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && q && n - 1 < q.options.length) answer(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, q]);

  useEffect(
    () => () => {
      if (advance.current) clearTimeout(advance.current);
    },
    []
  );

  const replay = () => {
    if (advance.current) clearTimeout(advance.current);
    finished.current = false;
    setRun((r) => r + 1);
    setIdx(0);
    setPicked(null);
    setLives(cfg.lives);
    setScore(0);
    setCorrect(0);
    setStreak(0);
    setBestStreak(0);
    setHints(0);
    setLeft(cfg.seconds);
    setDone(false);
    setEarned(0);
  };

  if (done) {
    const good = correct >= Math.ceil(cfg.rounds * 0.7);
    return (
      <>
        <Confetti run={confetti} />
        <ResultCard
          emoji={good ? '🏆' : '💪'}
          title={good ? '¡Excelente!' : '¡Sigue practicando!'}
          message={good ? 'Dominas este reto. Prueba otro o ve al modo carrera.' : 'Los errores son pasos del aprendizaje. Usa las pistas para guiarte.'}
          stats={[
            { label: 'Aciertos', value: `${correct}/${questions.length}` },
            { label: 'Mejor racha', value: bestStreak }
          ]}
          points={earned}
          onReplay={replay}
        />
      </>
    );
  }
  if (!supply || !q) {
    return (
      <div className={`${styles.panel} ${styles.result}`} role="status" aria-live="polite">
        <div className={styles.bigEmoji} aria-hidden="true">
          ⏳
        </div>
        <p className={styles.sub}>{topic && mode === 'auto' ? `Preparando preguntas sobre "${topic}"…` : 'Preparando preguntas…'}</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.hud}>
        <div className={styles.pills}>
          <span className={styles.pill}>
            {meta?.emoji} {idx + 1}/{questions.length}
          </span>
          <span className={`${styles.pill} ${styles.pillAccent}`}>⭐ {score}</span>
          {streak >= 2 && <span className={styles.pill}>🔥 x{streak}</span>}
        </div>
        <div className={styles.pills}>
          {cfg.seconds > 0 && (
            <span className={styles.pill} style={left <= 3 ? { color: '#f87171' } : undefined}>
              <Timer size={13} aria-hidden="true" /> {Math.max(0, left)}s
            </span>
          )}
          {cfg.lives > 0 && (
            <span className={styles.pill} aria-label={`${lives} vidas`}>
              {Array.from({ length: cfg.lives }, (_, i) => (
                <Heart key={i} size={13} aria-hidden="true" fill={i < lives ? '#f43f5e' : 'none'} color="#f43f5e" />
              ))}
            </span>
          )}
        </div>
      </div>
      <div className={styles.bar} aria-hidden="true">
        <div className={styles.barFill} style={{ width: `${(idx / questions.length) * 100}%` }} />
      </div>

      <p className={styles.mini} style={{ textAlign: 'center', marginTop: '.4rem' }}>
        <span className={styles.sourceBadge}>
          {supply.source === 'ia' ? '🤖 IA' : supply.source === 'cache' ? '💾 Guardadas' : supply.source === 'local' ? '📴 Banco local' : '🎓 Tu nivel'} · {supply.topicLabel}
        </span>
        {supply.notice ? ` ${supply.notice}` : ''}
      </p>

      <div className={`${styles.panel} ${styles.qBox}`} style={{ marginTop: '.5rem' }}>
        <p className={styles.sub} style={{ marginBottom: '.25rem' }}>
          {q.topic}
        </p>
        <h2 className={styles.qPrompt}>{q.prompt}</h2>
        {q.detail && (
          <div className={styles.steps}>
            {q.detail.map((d, i) => (
              <div key={i} className={styles.step}>
                <strong>Paso {i + 1}:</strong> {d}
              </div>
            ))}
          </div>
        )}
        <div className={styles.opts} role="group" aria-label="Opciones">
          {q.options.map((o, i) => {
            const cls =
              picked === null ? styles.opt : i === q.answer ? `${styles.opt} ${styles.optOk}` : i === picked ? `${styles.opt} ${styles.optBad}` : styles.opt;
            return (
              <button key={i} type="button" className={cls} onClick={() => answer(i)} disabled={picked !== null}>
                <span className={styles.optKey}>{i + 1}</span>
                {o}
              </button>
            );
          })}
        </div>
        <HintPanel
          resetKey={q.id}
          level={level}
          tema={q.topic}
          enunciado={[q.prompt, ...(q.detail ?? [])].join(' | ')}
          localHints={q.hints}
          onUse={setHints}
          disabled={picked !== null}
        />
      </div>
    </div>
  );
}
