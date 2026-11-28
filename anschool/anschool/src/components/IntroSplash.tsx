'use client';

import { useEffect, useRef, useState } from 'react';

const SEEN_KEY = 'anschool-intro-seen';
const TOTAL_MS = 5000;
const GLYPHS = ['∑', 'π', '∫', '√', '÷', '×', '+', '−', '=', 'x²', 'f(x)', '∞', 'Δ', 'θ', '%', '½'];

interface Particle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  glyph: string;
  alpha: number;
  rot: number;
  vr: number;
}

function createParticles(width: number, height: number): Particle[] {
  const count = Math.max(18, Math.min(46, Math.round(width / 34)));
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vy: -(0.25 + Math.random() * 0.8),
    vx: (Math.random() - 0.5) * 0.25,
    size: 14 + Math.random() * 30,
    glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    alpha: 0.06 + Math.random() * 0.22,
    rot: (Math.random() - 0.5) * 0.6,
    vr: (Math.random() - 0.5) * 0.004
  }));
}

export default function IntroSplash() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const finish = () => {
    setLeaving(true);
    try {
      window.sessionStorage.setItem(SEEN_KEY, '1');
      document.documentElement.setAttribute('data-intro', 'seen');
    } catch {

    }
    timers.current.push(setTimeout(() => setVisible(false), 650));
  };

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === '1';
    } catch {
      seen = false;
    }
    if (seen) {
      setVisible(false);
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timers.current.push(setTimeout(finish, reduce ? 1600 : TOTAL_MS));
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };

  }, []);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let particles: Particle[] = [];
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(width, height);
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx;
        p.rot += p.vr;
        if (p.y < -60) {
          p.y = height + 40;
          p.x = Math.random() * width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.font = `700 ${p.size}px Sora, system-ui, sans-serif`;
        ctx.fillStyle = `rgba(255, 45, 135, ${p.alpha})`;
        ctx.shadowColor = 'rgba(255, 45, 135, 0.6)';
        ctx.shadowBlur = 12;
        ctx.fillText(p.glyph, 0, 0);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [visible]);

  if (!visible) return null;

  const title = 'Anschool'.split('');
  const brand = ['A', 'N', 'A', 'H', 'I'];

  return (
    <div
      className="intro-overlay"
      data-leaving={leaving ? 'true' : 'false'}
      role="presentation"
      aria-label="Anschool by A.N.A.H.I."
    >
      <canvas ref={canvasRef} className="intro-canvas" aria-hidden="true" />
      <div className="intro-grid" aria-hidden="true" />
      <div className="intro-halo" aria-hidden="true" />

      <h1 className="intro-title" aria-label="Anschool">
        {title.map((letter, i) => (
          <span
            key={`${letter}-${i}`}
            className={`intro-letter ${i < 2 ? 'pink' : ''}`}
            style={{ ['--i' as string]: i } as React.CSSProperties}
            aria-hidden="true"
          >
            {letter}
          </span>
        ))}
        <span className="intro-shine" aria-hidden="true" />
      </h1>

      <div className="intro-line" aria-hidden="true" />

      <div className="intro-by">
        <span className="intro-by-word">by</span>
        <span className="intro-brand" aria-label="A.N.A.H.I.">
          {brand.map((c, i) => (
            <span key={`${c}-${i}`}>
              {c}
              <span>.</span>
            </span>
          ))}
        </span>
      </div>

      <p className="intro-tag">La IA que te enseña a pensar</p>

      <button type="button" className="intro-skip" onClick={finish}>
        Saltar intro
      </button>
    </div>
  );
}
