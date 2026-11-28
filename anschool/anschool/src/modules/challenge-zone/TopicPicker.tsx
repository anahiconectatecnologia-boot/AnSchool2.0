'use client';

import { useEffect, useState } from 'react';
import styles from './challenge.module.css';
import { useGame } from './GameContext';
import { TOPIC_LABEL, detectTopic } from './math/topicGenerators';

const PRESETS = ['Fracciones', 'Ecuaciones', 'Geometría', 'Trigonometría', 'Derivadas', 'Integrales', 'Matrices', 'Probabilidad', 'Estadística', 'Límites', 'Vectores', 'Combinatoria'];

export default function TopicPicker() {
  const { topic, setTopic, mode, setMode, student } = useGame();
  const [draft, setDraft] = useState(topic);

  useEffect(() => {
    setDraft(topic);
  }, [topic]);

  const apply = (t: string) => {
    setDraft(t);
    setTopic(t.trim());
  };

  const key = detectTopic(draft);
  const chips = Array.from(new Set([student.tema_actual, ...PRESETS].filter(Boolean)));

  return (
    <section className={`${styles.panel} ${styles.topicBox}`} style={{ marginBottom: '.75rem' }}>
      <h2 className={styles.panelTitle} style={{ margin: 0 }}>
        ¿Sobre qué tema quieres jugar?
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply(draft);
        }}
        style={{ display: 'flex', gap: '.5rem' }}
      >
        <input className={styles.topicInput} value={draft} maxLength={100} onChange={(e) => setDraft(e.target.value)} placeholder="Escribe cualquier tema de matemáticas…" aria-label="Tema de matemáticas" />
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          Usar
        </button>
      </form>
      <div className={styles.chips}>
        {chips.map((c) => (
          <button key={c} type="button" className={`${styles.chip} ${topic.toLowerCase() === c.toLowerCase() ? styles.chipOn : ''}`} onClick={() => apply(c)}>
            {c}
          </button>
        ))}
        {topic && (
          <button type="button" className={styles.chip} onClick={() => apply('')}>
            ✕ Quitar tema
          </button>
        )}
      </div>
      <div className={styles.tabs} role="radiogroup" aria-label="Modo de preguntas" style={{ marginBottom: 0 }}>
        <button type="button" role="radio" aria-checked={mode === 'auto'} className={`${styles.tab} ${mode === 'auto' ? styles.tabOn : ''}`} onClick={() => setMode('auto')}>
          🌐 En línea (IA crea preguntas)
        </button>
        <button type="button" role="radio" aria-checked={mode === 'offline'} className={`${styles.tab} ${mode === 'offline' ? styles.tabOn : ''}`} onClick={() => setMode('offline')}>
          📴 Sin internet (banco local)
        </button>
      </div>
      <p className={styles.mini} style={{ margin: 0 }}>
        {draft.trim()
          ? key
            ? `Tema reconocido: ${TOPIC_LABEL[key]}. Funciona con y sin internet.`
            : 'Tema libre: con internet la IA genera las preguntas (se guardan para jugar después sin conexión). Sin internet usará retos de tu nivel.'
          : `Sin tema: retos de tu nivel (${student.nivel_academico}).`}{' '}
        Siempre juegas contra la CPU; el multijugador en vivo no está incluido.
      </p>
    </section>
  );
}
