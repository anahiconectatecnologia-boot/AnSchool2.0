'use client';

import styles from '../challenge.module.css';
import type { Cosmetic } from '../avatar/look';

interface Props {
  title: string;
  list: Cosmetic[];
  value: string;
  level: number;
  onPick: (id: string) => void;
}

export default function OptionGroup({ title, list, value, level, onPick }: Props) {
  return (
    <div className={styles.group}>
      <p className={styles.groupTitle}>{title}</p>
      <div className={styles.chips} role="radiogroup" aria-label={title}>
        {list.map((item) => {
          const locked = item.lvl > level;
          const on = item.id === value;
          const isColor = item.id.startsWith('#');
          const label = locked ? `${item.label} (se desbloquea en el nivel ${item.lvl})` : item.label;
          if (isColor) {
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={label}
                title={label}
                disabled={locked}
                className={`${styles.swatchBtn} ${on ? styles.swatchOn : ''}`}
                style={{ background: item.id }}
                onClick={() => onPick(item.id)}
              >
                {locked && <span className={styles.lock}>Nv{item.lvl}</span>}
              </button>
            );
          }
          return (
            <button key={item.id} type="button" role="radio" aria-checked={on} title={label} disabled={locked} className={`${styles.chip} ${on ? styles.chipOn : ''}`} onClick={() => onPick(item.id)}>
              {locked ? `🔒 Nv${item.lvl} · ` : ''}
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
