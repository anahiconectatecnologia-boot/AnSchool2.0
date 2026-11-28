'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsUp, Flag, Zap } from 'lucide-react';
import styles from '../challenge.module.css';
import type { Question, RaceRoom } from '../types';
import { useGame } from '../GameContext';
import { carStatsFor, itemById } from '../catalog';
import { loadRaceQuestions } from '../questionSource';
import { drawBot, drawCar } from './carDraw';
import type { CarLook } from '../avatar/look';
import { makeRng } from '../math/rng';
import { getRoom, saveRoom } from '../store/gameDb';
import { sfx, vibrate } from '../sfx';
import ResultCard from '../ui/ResultCard';
import Confetti from '../ui/Confetti';
import {
  BOT_NAMES,
  GATES,
  H,
  PLAYER_Y,
  ROAD_L,
  ROAD_R,
  SCALE,
  TRACK_LEN,
  W,
  ZONE_NAMES,
  addNitro,
  createSim,
  hashCode,
  liftOf,
  makeCode,
  normalizeCode,
  penalize,
  racePoints,
  rankOf,
  step,
  zoneOf,
  type Sim
} from './raceEngine';

type Phase = 'lobby' | 'loading' | 'countdown' | 'racing' | 'finished';
const GATE_SECONDS = 12;
const ZONE_COLORS = ['#101018', '#0f1b24', '#1d1226', '#26140f'];

function render(ctx: CanvasRenderingContext2D, s: Sim, trailColor: string, carLook: CarLook): void {
  const zone = zoneOf(s.dist);
  ctx.save();
  if (s.shake > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  ctx.fillStyle = ZONE_COLORS[zone];
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#1c1c26';
  ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);
  ctx.fillStyle = trailColor;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(ROAD_L - 3, 0, 3, H);
  ctx.fillRect(ROAD_R, 0, 3, H);
  ctx.globalAlpha = 1;

  const w = (ROAD_R - ROAD_L) / 3;
  const off = (s.dist * SCALE) % 44;
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  for (let y = -44 + off; y < H; y += 44) {
    ctx.fillRect(ROAD_L + w - 1.5, y, 3, 22);
    ctx.fillRect(ROAD_L + 2 * w - 1.5, y, 3, 22);
  }
  const yOf = (d: number): number => PLAYER_Y - (d - s.dist) * SCALE;

  ctx.font = '700 11px sans-serif';
  ctx.textAlign = 'center';
  for (const z of [TRACK_LEN / 3, (TRACK_LEN * 2) / 3]) {
    const y = yOf(z);
    if (y > -20 && y < H + 20) {
      ctx.fillStyle = trailColor;
      ctx.fillRect(ROAD_L, y - 2, ROAD_R - ROAD_L, 4);
      ctx.fillStyle = '#fff';
      ctx.fillText(z < TRACK_LEN / 2 ? 'ZONA 2' : 'ZONA 3', W / 2, y - 8);
    }
  }
  const fy = yOf(TRACK_LEN);
  if (fy > -30 && fy < H + 30) {
    for (let i = 0; i < 13; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#fff' : '#111';
        ctx.fillRect(ROAD_L + i * 20, fy - j * 10, 20, 10);
      }
    }
  }

  for (const o of s.obstacles) {
    const y = yOf(o.d);
    if (y < -20 || y > H + 20 || o.hit) continue;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(o.x, y - 12);
    ctx.lineTo(o.x + 10, y + 10);
    ctx.lineTo(o.x - 10, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(o.x - 5, y + 1, 10, 3);
  }

  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.45);
    ctx.fillStyle = trailColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5 * (p.life / 0.45) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const b of s.bots) {
    const y = yOf(b.dist);
    if (y > -40 && y < H + 40) drawBot(ctx, b.laneX, y, b.color, 0.95);
  }

  if (s.invuln <= 0 || Math.floor(s.t * 12) % 2 === 0) drawCar(ctx, s.x, PLAYER_Y, carLook, 1, liftOf(s));
  if (s.nitroOn) {
    ctx.fillStyle = trailColor;
    ctx.beginPath();
    ctx.moveTo(s.x - 6, PLAYER_Y + 22);
    ctx.lineTo(s.x, PLAYER_Y + 44 + Math.random() * 10);
    ctx.lineTo(s.x + 6, PLAYER_Y + 22);
    ctx.fill();
  }
  ctx.restore();
}

interface Gate {
  index: number;
  zone: 1 | 2 | 3;
  q: Question;
  left: number;
}

export default function RaceGame() {
  const { student, profile, award, ready, topic, mode } = useGame();
  const level = student.nivel_academico;
  const car = useMemo(() => {
    const it = itemById(profile.equipo_activo.car);
    return { item: it, stats: carStatsFor(profile.equipo_activo.car, profile.mejoras) };
  }, [profile.equipo_activo.car, profile.mejoras]);
  const trail = itemById(profile.equipo_activo.trail);
  const trailColor = trail?.color ?? '#ff2d87';
  const carLook = profile.carLook;

  const [phase, setPhase] = useState<Phase>('lobby');
  const [codeInput, setCodeInput] = useState('');
  const [code, setCode] = useState('');
  const [count, setCount] = useState(3);
  const [hud, setHud] = useState({ pos: 4, zone: 1, speed: 0, nitro: 25, pct: 0, nitroOn: false });
  const [gate, setGate] = useState<Gate | null>(null);
  const [gateFlash, setGateFlash] = useState<'ok' | 'bad' | null>(null);
  const [result, setResult] = useState<{ pos: number; time: number; points: number; correct: number; hits: number; board: { name: string; pct: number; me: boolean }[] } | null>(null);
  const [confetti, setConfetti] = useState(0);
  const [info, setInfo] = useState('');
  const [autoGas, setAutoGas] = useState(false);
  const [notice, setNotice] = useState('');
  const questionsRef = useRef<Question[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim | null>(null);
  const rngRef = useRef<() => number>(Math.random);
  const gateRef = useRef<Gate | null>(null);
  const correctRef = useRef(0);
  const roomRef = useRef<RaceRoom | null>(null);
  const phaseRef = useRef<Phase>('lobby');
  phaseRef.current = phase;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const autoRef = useRef(false);
  autoRef.current = autoGas;

  useEffect(() => {
    try {
      setAutoGas(window.matchMedia('(pointer: coarse)').matches);
    } catch {
      setAutoGas(false);
    }
  }, []);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const startRace = useCallback(
    async (rawCode?: string) => {
      const c = normalizeCode(rawCode ?? '') || makeCode();
      const seed = hashCode(c);
      const rng = makeRng(seed);
      rngRef.current = makeRng(seed ^ 0x9e3779b9);
      simRef.current = createSim(level, rng, car.stats);
      if (simRef.current) simRef.current.auto = autoRef.current;
      correctRef.current = 0;
      gateRef.current = null;
      setGate(null);
      setResult(null);
      setCode(c);

      try {
        const existing = await getRoom(`${student.userId}-${c}`);
        const room: RaceRoom = {
          id: `${student.userId}-${c}`,
          user_id: student.userId,
          codigo: c,
          modo: 'cpu',
          estado: 'en_curso',
          zonas: [1, 2, 3].map((z) => ({ zona: z, tema: ZONE_NAMES[z], resuelta: false })),
          posiciones: [{ name: 'Tú', progreso: 0, bot: false }, ...BOT_NAMES.map((n) => ({ name: n, progreso: 0, bot: true }))].map((p) => ({ nombre: p.name, progreso: p.progreso, bot: p.bot })),
          createdAt: existing?.createdAt ?? Date.now(),
          updatedAt: Date.now()
        };
        roomRef.current = room;
        void saveRoom(room);
      } catch {
        roomRef.current = null;
      }
      clearTimers();
      setPhase('loading');
      const supply = await loadRaceQuestions({ topic, level, mode, seed });
      questionsRef.current = supply.perZone;
      setNotice(`${supply.source === 'ia' ? '🤖 IA' : supply.source === 'cache' ? '💾 Guardadas' : supply.source === 'local' ? '📴 Banco local' : '🎓 Tu nivel'} · ${supply.topicLabel}. ${supply.notice}`.trim());
      setPhase('countdown');
      setCount(3);
      sfx.click();
      timers.current.push(setTimeout(() => setCount(2), 800));
      timers.current.push(setTimeout(() => setCount(1), 1600));
      timers.current.push(
        setTimeout(() => {
          setCount(0);
          setPhase('racing');
        }, 2400)
      );
    },
    [level, car.stats, student.userId, topic, mode]
  );

  const answerGate = useCallback((choice: number) => {
    const g = gateRef.current;
    const s = simRef.current;
    if (!g || !s) return;
    const ok = choice === g.q.answer;
    if (ok) {
      correctRef.current += 1;
      addNitro(s, 38);
      sfx.ok();
      sfx.nitro();
    } else {
      penalize(s);
      sfx.bad();
      vibrate(100);
    }
    if (roomRef.current && ok) {
      roomRef.current = { ...roomRef.current, zonas: roomRef.current.zonas.map((z) => (z.zona === g.zone && g.index % 2 === 1 ? { ...z, resuelta: true } : z)) };
    }
    gateRef.current = null;
    setGate(null);
    setGateFlash(ok ? 'ok' : 'bad');
    timers.current.push(setTimeout(() => setGateFlash(null), 450));
  }, []);

  useEffect(() => {
    if (phase !== 'countdown') return;
    const ctx = canvasRef.current?.getContext('2d');
    const sim = simRef.current;
    if (!ctx || !sim) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    render(ctx, sim, trailColor, carLook);
  }, [phase, trailColor, carLook]);

  useEffect(() => {
    if (phase !== 'racing') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const sim = simRef.current;
    if (!canvas || !ctx || !sim) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    let alive = true;

    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(sim, dt, rngRef.current);

      if (!gateRef.current && sim.gatesTriggered < GATES.length && sim.dist >= GATES[sim.gatesTriggered].at) {
        const idx = sim.gatesTriggered;
        const gt = GATES[idx];
        sim.gatesTriggered += 1;
        const q = questionsRef.current[idx];
        if (q) {
          const g: Gate = { index: idx, zone: gt.zone, q, left: GATE_SECONDS };
          gateRef.current = g;
          setGate(g);
        }
      }
      if (gateRef.current) {
        gateRef.current.left -= dt;
        if (gateRef.current.left <= 0) answerGate(-1);
      }
      render(ctx, sim, trailColor, carLook);
      if (now - hudAt > 110) {
        hudAt = now;
        setHud({ pos: rankOf(sim), zone: zoneOf(sim.dist), speed: Math.round(sim.speed), nitro: Math.round(sim.nitro), pct: Math.min(100, (sim.dist / TRACK_LEN) * 100), nitroOn: sim.nitroOn });
        if (gateRef.current) setGate((g) => (g ? { ...g, left: gateRef.current ? gateRef.current.left : g.left } : g));
      }
      if (sim.finished) {
        alive = false;
        const pos = rankOf(sim);
        const pts = racePoints(pos, correctRef.current, sim.hits);
        const got = award(pts, { race: true, win: pos === 1, correct: correctRef.current });
        const board = [
          { name: 'Tú', pct: 100, me: true },
          ...sim.bots.map((b) => ({ name: b.name, pct: Math.min(100, Math.round((b.dist / TRACK_LEN) * 100)), me: false }))
        ].sort((a, b) => b.pct - a.pct);
        setResult({ pos, time: sim.finishTime, points: got, correct: correctRef.current, hits: sim.hits, board });
        if (pos === 1) {
          setConfetti((c) => c + 1);
          sfx.win();
        }
        if (roomRef.current) {
          void saveRoom({ ...roomRef.current, estado: 'terminada', posiciones: board.map((b) => ({ nombre: b.name, progreso: b.pct, bot: !b.me })) });
        }
        gateRef.current = null;
        setGate(null);
        setPhase('finished');
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [phase, level, code, trailColor, carLook, award, answerGate]);

  useEffect(() => {
    const set = (e: KeyboardEvent, down: boolean) => {
      const s = simRef.current;
      if (!s || phaseRef.current !== 'racing') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        s.left = down;
        e.preventDefault();
      } else if (k === 'arrowright' || k === 'd') {
        s.right = down;
        e.preventDefault();
      } else if (k === 'arrowup' || k === 'w') {
        s.up = down;
        e.preventDefault();
      } else if (k === 'arrowdown' || k === 's') {
        s.down = down;
        e.preventDefault();
      } else if (k === ' ' || k === 'spacebar') {
        s.wantJump = down;
        e.preventDefault();
      } else if (k === 'shift' || k === 'n') {
        s.wantNitro = down;
        e.preventDefault();
      } else if (down && gateRef.current) {
        const n = Number(k);
        if (n >= 1 && n <= 4 && n - 1 < gateRef.current.q.options.length) answerGate(n - 1);
      }
    };
    const kd = (e: KeyboardEvent) => set(e, true);
    const ku = (e: KeyboardEvent) => set(e, false);
    const release = () => {
      const s = simRef.current;
      if (s) {
        s.left = false;
        s.right = false;
        s.up = false;
        s.down = false;
        s.wantNitro = false;
        s.wantJump = false;
      }
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', release);
    };
  }, [answerGate]);

  useEffect(
    () => () => {
      clearTimers();
      const s = simRef.current;
      if (s) {
        s.left = s.right = s.up = s.down = s.wantNitro = s.wantJump = false;
      }
    },
    []
  );

  const hold = (key: 'left' | 'right' | 'up' | 'down' | 'wantNitro' | 'wantJump', v: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    const s = simRef.current;
    if (s) s[key] = v;
  };

  const replay = () => {
    clearTimers();
    setPhase('lobby');
    setResult(null);
    setInfo('');
  };

  const joinCode = () => {
    const c = normalizeCode(codeInput);
    if (c.length < 5) {
      setInfo('El código tiene 5 caracteres (letras y números).');
      return;
    }
    void startRace(c);
  };

  if (phase === 'finished' && result) {
    return (
      <>
        <Confetti run={confetti} />
        <ResultCard
          emoji={result.pos === 1 ? '🏆' : result.pos <= 2 ? '🥈' : '🏁'}
          title={result.pos === 1 ? '¡Ganaste la carrera!' : `Terminaste en el lugar ${result.pos}`}
          message={`Código del circuito: ${code}. Con el mismo código y el mismo tema sin internet se repite la pista y las preguntas.${notice ? ` ${notice}` : ''}`}
          stats={[
            { label: 'Posición', value: `${result.pos}º` },
            { label: 'Zonas ✓', value: `${result.correct}/${GATES.length}` },
            { label: 'Choques', value: result.hits }
          ]}
          points={result.points}
          onReplay={replay}
        />
        <div className={styles.board} style={{ maxWidth: 460, margin: '.75rem auto 0' }}>
          {result.board.map((b) => (
            <div key={b.name} className={`${styles.boardRow} ${b.me ? styles.boardMe : ''}`}>
              <span>{b.me ? '⭐ Tú' : `🤖 ${b.name}`}</span>
              <span>{b.pct}%</span>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div>
      {phase === 'lobby' && (
        <div className={styles.panel} style={{ maxWidth: 460, margin: '0 auto' }}>
          <h2 className={styles.qPrompt} style={{ textAlign: 'center' }}>
            🏎️ Carrera Matemática
          </h2>
          <p className={styles.sub} style={{ textAlign: 'center' }}>
            3 zonas, 6 preguntas, nitro limitado, saltos y 3 rivales CPU. Tu coche: <strong>{car.item?.name ?? 'Rookie'}</strong>
          </p>
          <p className={styles.mini} style={{ textAlign: 'center' }}>
            Tema: <strong>{topic || 'tu nivel'}</strong> · {mode === 'offline' ? '📴 sin internet (banco local)' : '🌐 en línea con IA si hay conexión'}
          </p>
          <label className={styles.mini} style={{ display: 'flex', gap: '.4rem', alignItems: 'center', justifyContent: 'center', margin: '.5rem 0' }}>
            <input type="checkbox" checked={autoGas} onChange={(e) => setAutoGas(e.target.checked)} /> Acelerador automático (recomendado en celular)
          </label>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnWide}`} style={{ marginTop: '.5rem' }} onClick={() => void startRace()} disabled={!ready}>
            <Flag size={16} aria-hidden="true" /> ¡A correr!
          </button>
          <p className={styles.panelTitle} style={{ marginTop: '1rem' }}>
            Sala por código (mismo circuito y preguntas)
          </p>
          <div style={{ display: 'flex', gap: '.5rem' }}>
            <input
              className={styles.kInput}
              style={{ flex: 1, width: 'auto', textTransform: 'uppercase', letterSpacing: '.2em' }}
              value={codeInput}
              maxLength={5}
              onChange={(e) => setCodeInput(normalizeCode(e.target.value))}
              placeholder="CÓDIGO"
              aria-label="Código de sala"
            />
            <button type="button" className={styles.btn} onClick={joinCode} disabled={!ready}>
              Entrar
            </button>
          </div>
          <p className={`${styles.msg} ${styles.msgBad}`}>{info}</p>
          <p className={styles.mini}>
            Las salas son locales: cada jugador corre en su dispositivo contra bots, y con el mismo código ven la misma pista. (Multijugador en vivo no está incluido en esta versión.)
          </p>
        </div>
      )}

      {phase === 'loading' && (
        <div className={`${styles.panel} ${styles.result}`} role="status" aria-live="polite" style={{ maxWidth: 460, margin: '0 auto' }}>
          <div className={styles.bigEmoji} aria-hidden="true">
            ⏳
          </div>
          <p className={styles.sub}>{topic && mode === 'auto' ? `Preparando preguntas sobre "${topic}"…` : 'Preparando la pista…'}</p>
        </div>
      )}

      {phase !== 'lobby' && phase !== 'loading' && (
        <div className={`${styles.canvasWrap} ${gateFlash === 'bad' ? styles.flash : ''}`}>
          <canvas ref={canvasRef} className={styles.canvas} width={W * 2} height={H * 2} aria-label="Pista de carreras" />
          <div className={styles.raceHud}>
            <span className={styles.raceChip}>🏁 {hud.pos}º/4</span>
            <span className={styles.raceChip}>{ZONE_NAMES[hud.zone]}</span>
            <span className={styles.raceChip}>{Math.round(hud.pct)}%</span>
          </div>
          {phase === 'countdown' && <div className={styles.countdown}>{count > 0 ? count : '¡YA!'}</div>}
          {phase === 'racing' && hud.pct < 3 && !autoGas && <div className={styles.startHint}>Mantén ↑ para acelerar</div>}
          {gate && (
            <div className={styles.gate} role="dialog" aria-label="Pregunta de zona">
              <p className={styles.gateTitle}>
                <span>{ZONE_NAMES[gate.zone]}</span>
                <span>{Math.max(0, Math.ceil(gate.left))}s</span>
              </p>
              <p className={styles.gatePrompt}>{gate.q.prompt}</p>
              <div className={styles.gateOpts}>
                {gate.q.options.map((o, i) => (
                  <button key={i} type="button" className={styles.gateOpt} onClick={() => answerGate(i)}>
                    {i + 1}. {o}
                  </button>
                ))}
              </div>
            </div>
          )}
          {phase === 'racing' && (
            <div className={styles.touchPad}>
              <div className={styles.padRow}>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm}`} aria-label="Izquierda" onPointerDown={hold('left', true)} onPointerUp={hold('left', false)} onPointerLeave={hold('left', false)} onPointerCancel={hold('left', false)} onContextMenu={(e) => e.preventDefault()}>
                  <ArrowLeft aria-hidden="true" />
                </button>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm}`} aria-label="Derecha" onPointerDown={hold('right', true)} onPointerUp={hold('right', false)} onPointerLeave={hold('right', false)} onPointerCancel={hold('right', false)} onContextMenu={(e) => e.preventDefault()}>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              <div className={styles.padCol}>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm}`} aria-label="Saltar" onPointerDown={hold('wantJump', true)} onPointerUp={hold('wantJump', false)} onPointerLeave={hold('wantJump', false)} onPointerCancel={hold('wantJump', false)} onContextMenu={(e) => e.preventDefault()}>
                  <ChevronsUp aria-hidden="true" />
                </button>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm} ${styles.touchBtnNitro}`} aria-label="Nitro" onPointerDown={hold('wantNitro', true)} onPointerUp={hold('wantNitro', false)} onPointerLeave={hold('wantNitro', false)} onPointerCancel={hold('wantNitro', false)} onContextMenu={(e) => e.preventDefault()}>
                  <Zap aria-hidden="true" />
                </button>
              </div>
              <div className={styles.padRow}>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm}`} aria-label="Reversa o freno" onPointerDown={hold('down', true)} onPointerUp={hold('down', false)} onPointerLeave={hold('down', false)} onPointerCancel={hold('down', false)} onContextMenu={(e) => e.preventDefault()}>
                  <ArrowDown aria-hidden="true" />
                </button>
                <button type="button" className={`${styles.touchBtn} ${styles.touchSm}`} aria-label="Acelerar" onPointerDown={hold('up', true)} onPointerUp={hold('up', false)} onPointerLeave={hold('up', false)} onPointerCancel={hold('up', false)} onContextMenu={(e) => e.preventDefault()}>
                  <ArrowUp aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          <div className={styles.nitroWrap}>
            <div className={styles.nitroBar} role="progressbar" aria-label="Nitro" aria-valuenow={hud.nitro} aria-valuemin={0} aria-valuemax={100}>
              <div className={`${styles.nitroFill} ${hud.nitroOn ? styles.nitroOn : ''}`} style={{ width: `${hud.nitro}%` }} />
            </div>
          </div>
        </div>
      )}
      {phase === 'racing' && (
        <p className={styles.mini} style={{ textAlign: 'center', marginTop: '.5rem' }}>
          ↑ acelera · ↓ frena y retrocede · ← → giran · Espacio salta · Shift = nitro · 1-4 responden
        </p>
      )}
    </div>
  );
}
