'use client';

import { useState } from 'react';
import styles from './challenge.module.css';
import { useGame } from './GameContext';
import { MAX_UPGRADE, SHOP, UPGRADES, emojiFor, isUnlocked, unlockText } from './catalog';
import { sfx } from './sfx';
import type { ShopItem } from './types';

const KIND_LABEL: Record<ShopItem['kind'], string> = { car: 'Modelos de coche', trail: 'Estelas de nitro', avatar: 'Mascotas e insignias' };

export default function Shop() {
  const { profile, inventory, buy, equip, upgrade, student } = useGame();
  const [msg, setMsg] = useState('');

  const onBuy = (item: ShopItem) => {
    const r = buy(item.id);
    if (r === 'ok') {
      sfx.ok();
      setMsg(`¡Compraste ${item.name}!`);
    } else if (r === 'sin-puntos') {
      sfx.bad();
      setMsg('Te faltan EduPuntos. Juega desafíos o resuelve ejercicios para ganar más.');
    } else if (r === 'bloqueado') {
      sfx.bad();
      setMsg('Aún no lo desbloqueas: cumple el requisito indicado.');
    }
  };

  const onUpgrade = (key: (typeof UPGRADES)[number]['id']) => {
    const r = upgrade(key);
    if (r === 'ok') {
      sfx.ok();
      setMsg('¡Mejora instalada!');
    } else if (r === 'sin-puntos') {
      sfx.bad();
      setMsg('Te faltan EduPuntos para esa mejora.');
    }
  };

  return (
    <div>
      <p className={`${styles.msg} ${styles.msgOk}`} role="status" style={{ minHeight: '1.4rem' }}>
        {msg}
      </p>
      <section className={styles.panel} style={{ marginBottom: '.75rem' }}>
        <h2 className={styles.panelTitle}>Mejoras de rendimiento</h2>
        {UPGRADES.map((u) => {
          const lvl = profile.mejoras[u.id] ?? 0;
          const max = lvl >= MAX_UPGRADE;
          return (
            <div key={u.id} className={styles.upRow}>
              <div>
                <strong style={{ fontSize: '.85rem' }}>
                  {u.emoji} {u.name} · nivel {lvl}/{MAX_UPGRADE}
                </strong>
                <div className={styles.mini}>{u.desc}</div>
                <div className={styles.pips} aria-hidden="true">
                  {Array.from({ length: MAX_UPGRADE }, (_, i) => (
                    <span key={i} className={`${styles.pip} ${i < lvl ? styles.pipOn : ''}`} />
                  ))}
                </div>
              </div>
              <button type="button" className={`${styles.btn} ${styles.btnSm}`} disabled={max || profile.edupuntos < u.prices[lvl]} onClick={() => onUpgrade(u.id)}>
                {max ? 'Máx.' : `💎 ${u.prices[lvl]}`}
              </button>
            </div>
          );
        })}
      </section>
      {(['car', 'trail', 'avatar'] as const).map((kind) => (
        <section key={kind} className={styles.panel} style={{ marginBottom: '.75rem' }}>
          <h2 className={styles.panelTitle}>{KIND_LABEL[kind]}</h2>
          <div className={styles.shopGrid}>
            {SHOP.filter((i) => i.kind === kind).map((item) => {
              const owned = inventory.items.includes(item.id);
              const active = profile.equipo_activo[kind] === item.id;
              const open = isUnlocked(profile, item.unlock);
              return (
                <div key={item.id} className={`${styles.item} ${active ? styles.itemOn : ''}`}>
                  <span className={styles.itemEmoji} aria-hidden="true">
                    {emojiFor(item, student.genero)}
                  </span>
                  <strong style={{ fontSize: '.85rem' }}>{item.name}</strong>
                  <span className={styles.swatch} style={{ background: item.color }} />
                  {item.kind === 'car' && (
                    <span className={styles.mini}>
                      Vel {Math.round((item.speed ?? 1) * 100)} · Giro {Math.round((item.handling ?? 1) * 100)} · Nitro {Math.round((item.nitro ?? 1) * 100)}
                    </span>
                  )}
                  {!owned && !open && <span className={styles.mini}>🔒 {unlockText(profile, item.unlock)}</span>}
                  {owned ? (
                    <button type="button" className={`${styles.btn} ${styles.btnSm} ${active ? styles.btnPrimary : ''}`} onClick={() => equip(item.id)} disabled={active}>
                      {active ? 'Equipado' : 'Equipar'}
                    </button>
                  ) : (
                    <button type="button" className={`${styles.btn} ${styles.btnSm}`} onClick={() => onBuy(item)} disabled={!open || profile.edupuntos < item.price}>
                      💎 {item.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
