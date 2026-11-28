'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import styles from '../challenge.module.css';
import s from './howto.module.css';

interface Slide {
  title: string;
  text: string;
  anim: 'rows' | 'keys' | 'answer' | 'nitro' | 'hint' | 'jump' | 'topic';
}

const SLIDES: Record<string, Slide[]> = {
  architect: [
    { title: 'El objetivo', text: 'Convierte la matriz en [ I | solución ]: unos en la diagonal y ceros en el resto. Las últimas columnas serán tus x, y, z.', anim: 'rows' },
    { title: 'Tres operaciones', text: 'Fi ← Fi + k·Fj suma un múltiplo de otra fila. Fi ← k·Fi multiplica una fila. Fi ↔ Fj las intercambia. Elige k abajo.', anim: 'keys' },
    { title: 'Toca o arrastra', text: 'Toca la fila que cambia y luego la ayudante. También puedes arrastrar la fila ayudante sobre la que cambia (ratón o dedo).', anim: 'rows' },
    { title: 'Pistas sin trampa', text: 'Las pistas te orientan (columna, tipo de operación, filas) pero nunca te dan el número final. Menos pistas = más puntos.', anim: 'hint' }
  ],
  quiz: [
    { title: 'Elige la respuesta', text: 'Haz clic o toca una opción. En el teclado usa las teclas 1, 2, 3 y 4.', anim: 'answer' },
    { title: 'Racha y vidas', text: 'Los aciertos seguidos suben tu multiplicador. En algunos juegos tienes 3 vidas ❤️ y en Relámpago hay un reloj.', anim: 'keys' },
    { title: 'Usa las pistas', text: 'El botón Pista y Pista IA te guían paso a paso sin darte el resultado. Cada pista resta un poco de puntaje.', anim: 'hint' },
    { title: 'Elige tu tema', text: 'En el lobby escribe cualquier tema de matemáticas. En línea la IA crea las preguntas; sin internet se usa el banco local o lo que guardaste.', anim: 'topic' }
  ],
  race: [
    { title: 'Maneja con las flechas', text: '↑ acelera, ↓ frena y retrocede, ← → giran. También sirven W A S D. En el celular usa los botones de la pantalla.', anim: 'keys' },
    { title: 'Salta los conos', text: 'Pulsa Espacio para saltar. Mientras estás en el aire no chocas con los conos naranjas. Tiene una pequeña espera entre saltos.', anim: 'jump' },
    { title: 'Responde en las zonas', text: 'Al entrar a cada zona aparece una pregunta (1-4 para responder). Acertar llena tu nitro; fallar te frena.', anim: 'answer' },
    { title: 'Nitro limitado', text: 'Mantén Shift (o el botón de rayo) para usar nitro. Se gasta rápido y baja si chocas: úsalo en las rectas.', anim: 'nitro' }
  ]
};

export default function HowToPlay({ kind, storageKey }: { kind: 'architect' | 'quiz' | 'race'; storageKey: string }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const slides = SLIDES[kind];

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) !== '1') setOpen(true);
    } catch {
      setOpen(true);
    }
  }, [storageKey]);

  const close = () => {
    setOpen(false);
    setI(0);
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {

    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setI((n) => Math.min(slides.length - 1, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);

  }, [open, slides.length]);

  const slide = slides[i];
  return (
    <>
      <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setOpen(true)}>
        ❓ Cómo jugar
      </button>
      {open && (
        <div className={s.backdrop} role="dialog" aria-modal="true" aria-label="Cómo jugar">
          <div className={s.card}>
            <button type="button" className={s.close} onClick={close} aria-label="Cerrar">
              <X size={18} aria-hidden="true" />
            </button>
            <div className={s.stage} aria-hidden="true">
              <Anim kind={slide.anim} />
            </div>
            <h3 className={s.title}>{slide.title}</h3>
            <p className={s.text}>{slide.text}</p>
            <div className={s.dots}>
              {slides.map((_, n) => (
                <span key={n} className={`${s.dot} ${n === i ? s.dotOn : ''}`} />
              ))}
            </div>
            <div className={s.nav}>
              <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>
                <ChevronLeft size={14} aria-hidden="true" /> Atrás
              </button>
              {i < slides.length - 1 ? (
                <button type="button" className={`${styles.btn} ${styles.btnSm} ${styles.btnPrimary}`} onClick={() => setI((n) => n + 1)}>
                  Siguiente <ChevronRight size={14} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className={`${styles.btn} ${styles.btnSm} ${styles.btnPrimary}`} onClick={close}>
                  ¡Entendido!
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Anim({ kind }: { kind: Slide['anim'] }) {
  if (kind === 'rows')
    return (
      <div className={s.rows}>
        <div className={`${s.rowA}`}>F1 · 2 1 | 5</div>
        <div className={`${s.rowB}`}>F2 · 1 1 | 3</div>
        <div className={s.finger}>👆</div>
      </div>
    );
  if (kind === 'keys')
    return (
      <div className={s.keys}>
        <span className={`${s.key} ${s.k1}`}>←</span>
        <span className={`${s.key} ${s.k2}`}>→</span>
        <span className={`${s.key} ${s.k3}`}>1</span>
        <span className={`${s.key} ${s.k4}`}>2</span>
      </div>
    );
  if (kind === 'answer')
    return (
      <div className={s.opts}>
        <span className={s.opt}>12</span>
        <span className={`${s.opt} ${s.optGood}`}>15</span>
        <span className={s.opt}>18</span>
        <div className={s.finger2}>👆</div>
      </div>
    );
  if (kind === 'jump')
    return (
      <div className={s.jump}>
        <span className={s.cone}>🔶</span>
        <span className={s.hopper}>🏎️</span>
        <span className={`${s.key} ${s.spaceKey}`}>Espacio</span>
      </div>
    );
  if (kind === 'topic')
    return (
      <div className={s.topic}>
        <span className={s.typing}>Derivadas</span>
        <span className={s.sparkle}>✨</span>
      </div>
    );
  if (kind === 'nitro')
    return (
      <div className={s.nitro}>
        <div className={s.nitroFill} />
        <span className={s.flame}>🔥</span>
      </div>
    );
  return (
    <div className={s.bulb}>
      <span className={s.bulbIcon}>💡</span>
      <span className={s.bubble}>Piensa en la columna 1…</span>
    </div>
  );
}
