'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameInventory, GameProfile, StudentContext, UpgradeLevels } from './types';
import { DEFAULT_CONTEXT, getCurrentStudentContext } from './anschoolBridge';
import { baseProfile, getGameProfile, getInventory, saveGameProfile, saveInventory, todayStr } from './store/gameDb';
import { DAILY_MISSIONS, DEFAULT_EQUIP, MAX_UPGRADE, PRIZES, UPGRADES, isUnlocked, itemById } from './catalog';
import {
  ACCESSORIES,
  CAR_COLORS,
  DECALS,
  DECAL_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  OUTFIT_COLORS,
  SKIN_TONES,
  SPOILERS,
  WHEELS,
  defaultAvatarLook,
  isCosmeticUnlocked,
  levelFromXp,
  levelReward,
  sanitizeAvatarLook,
  type AvatarLook,
  type CarLook,
  type Cosmetic
} from './avatar/look';
import type { SourceMode } from './questionSource';
import { closeAudio, loadSfxPref, setSfxEnabled } from './sfx';

const TOPIC_KEY = 'anschool-challenge-topic';
const MODE_KEY = 'anschool-challenge-mode';

type AwardEvent = { correct?: number; game?: boolean; race?: boolean; win?: boolean; architectScore?: number };

interface GameCtx {
  student: StudentContext;
  profile: GameProfile;
  inventory: GameInventory;
  ready: boolean;
  sfxOn: boolean;
  toggleSfx: () => void;
  topic: string;
  setTopic: (t: string) => void;
  mode: SourceMode;
  setMode: (m: SourceMode) => void;
  pilotLevel: number;
  levelUp: number | null;
  clearLevelUp: () => void;
  award: (points: number, event?: AwardEvent) => number;
  unlockAchievement: (id: string) => void;
  buy: (itemId: string) => 'ok' | 'sin-puntos' | 'ya-lo-tienes' | 'bloqueado' | 'no-existe';
  equip: (itemId: string) => void;
  upgrade: (key: keyof UpgradeLevels) => 'ok' | 'sin-puntos' | 'max';
  claimPrize: (id: string) => boolean;
  claimLevel: (level: number) => boolean;
  setLook: (patch: Partial<AvatarLook>) => boolean;
  setCarLook: (patch: Partial<CarLook>) => boolean;
}

const Ctx = createContext<GameCtx | null>(null);

function readLs(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLs(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

const AVATAR_LISTS: Record<keyof AvatarLook, Cosmetic[] | null> = {
  body: null,
  skin: SKIN_TONES,
  hair: HAIR_STYLES,
  hairColor: HAIR_COLORS,
  outfit: OUTFITS,
  outfitColor: OUTFIT_COLORS,
  accessory: ACCESSORIES
};

const CAR_LISTS: Record<keyof CarLook, Cosmetic[]> = {
  color: CAR_COLORS,
  decal: DECALS,
  decalColor: DECAL_COLORS,
  wheels: WHEELS,
  spoiler: SPOILERS
};

export function GameProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<StudentContext>(DEFAULT_CONTEXT);
  const [profile, setProfile] = useState<GameProfile>(baseProfile(DEFAULT_CONTEXT.userId));
  const [inventory, setInventory] = useState<GameInventory>({ user_id: DEFAULT_CONTEXT.userId, items: [], updatedAt: 0 });
  const [ready, setReady] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [topic, setTopicState] = useState('');
  const [mode, setModeState] = useState<SourceMode>('auto');
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const invRef = useRef(inventory);
  invRef.current = inventory;

  useEffect(() => {
    let cancelled = false;
    setSfxOn(loadSfxPref());
    setTopicState((readLs(TOPIC_KEY) ?? '').slice(0, 100));
    setModeState(readLs(MODE_KEY) === 'offline' ? 'offline' : 'auto');
    (async () => {
      const ctx = await getCurrentStudentContext();
      const [p, inv] = await Promise.all([getGameProfile(ctx.userId), getInventory(ctx.userId)]);
      if (cancelled) return;
      const fixed: GameProfile = { ...p, look: p.look_listo ? sanitizeAvatarLook(p.look, ctx.genero) : defaultAvatarLook(ctx.genero) };
      setStudent(ctx);
      setProfile(fixed);
      setInventory(inv);
      setReady(true);
    })().catch(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
      closeAudio();
    };
  }, []);

  const persist = useCallback((p: GameProfile) => {
    profileRef.current = p;
    setProfile(p);
    void saveGameProfile(p);
  }, []);

  const pilotLevel = useMemo(() => levelFromXp(profile.total_ganado), [profile.total_ganado]);

  const award = useCallback<GameCtx['award']>(
    (points, event) => {
      let p = profileRef.current;
      const before = levelFromXp(p.total_ganado);
      const today = todayStr();
      let misiones = p.misiones.fecha === today ? p.misiones : { fecha: today, hechas: [] as string[], progreso: {} as Record<string, number> };
      const progreso = { ...misiones.progreso };
      const hechas = [...misiones.hechas];
      if (event?.correct) progreso.answers = (progreso.answers ?? 0) + event.correct;
      if (event?.game) progreso.games = (progreso.games ?? 0) + 1;
      if (event?.race) progreso.race = (progreso.race ?? 0) + 1;
      let bonus = 0;
      for (const m of DAILY_MISSIONS) {
        if (!hechas.includes(m.id) && (progreso[m.id] ?? 0) >= m.target) {
          hechas.push(m.id);
          bonus += m.reward;
        }
      }
      misiones = { fecha: today, hechas, progreso };
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const racha = p.ultima_fecha === today ? p.racha : p.ultima_fecha === yesterday ? p.racha + 1 : 1;
      const stats = {
        ...p.stats,
        games: p.stats.games + (event?.game ? 1 : 0),
        correct: p.stats.correct + (event?.correct ?? 0),
        races: p.stats.races + (event?.race ? 1 : 0),
        wins: p.stats.wins + (event?.win ? 1 : 0),
        bestArchitect: Math.max(p.stats.bestArchitect, event?.architectScore ?? 0)
      };
      const total = Math.max(0, Math.round(points)) + bonus;
      p = { ...p, edupuntos: p.edupuntos + total, total_ganado: p.total_ganado + total, racha, ultima_fecha: today, misiones, stats };
      const logros = new Set(p.logros);
      if (event?.game || event?.race) logros.add('first-game');
      if (event?.win) logros.add('first-win');
      if (p.edupuntos >= 500) logros.add('rich');
      p = { ...p, logros: Array.from(logros) };
      persist(p);
      const after = levelFromXp(p.total_ganado);
      if (after > before) setLevelUp(after);
      return total;
    },
    [persist]
  );

  const unlockAchievement = useCallback(
    (id: string) => {
      const p = profileRef.current;
      if (p.logros.includes(id)) return;
      persist({ ...p, logros: [...p.logros, id] });
    },
    [persist]
  );

  const addItem = useCallback((itemId: string) => {
    const inv = invRef.current;
    if (inv.items.includes(itemId)) return;
    const next = { ...inv, items: [...inv.items, itemId] };
    invRef.current = next;
    setInventory(next);
    void saveInventory(next);
  }, []);

  const buy = useCallback<GameCtx['buy']>(
    (itemId) => {
      const item = itemById(itemId);
      if (!item) return 'no-existe';
      if (invRef.current.items.includes(itemId)) return 'ya-lo-tienes';
      const p = profileRef.current;
      if (!isUnlocked(p, item.unlock)) return 'bloqueado';
      if (p.edupuntos < item.price) return 'sin-puntos';
      addItem(itemId);
      persist({ ...p, edupuntos: p.edupuntos - item.price });
      return 'ok';
    },
    [persist, addItem]
  );

  const equip = useCallback(
    (itemId: string) => {
      const item = itemById(itemId);
      if (!item || !invRef.current.items.includes(itemId)) return;
      const p = profileRef.current;
      persist({ ...p, equipo_activo: { ...DEFAULT_EQUIP, ...p.equipo_activo, [item.kind]: itemId } });
    },
    [persist]
  );

  const upgrade = useCallback<GameCtx['upgrade']>(
    (key) => {
      const p = profileRef.current;
      const def = UPGRADES.find((u) => u.id === key);
      const lvl = p.mejoras[key] ?? 0;
      if (!def || lvl >= MAX_UPGRADE) return 'max';
      const price = def.prices[lvl];
      if (p.edupuntos < price) return 'sin-puntos';
      persist({ ...p, edupuntos: p.edupuntos - price, mejoras: { ...p.mejoras, [key]: lvl + 1 } });
      return 'ok';
    },
    [persist]
  );

  const claimPrize = useCallback(
    (id: string) => {
      const p = profileRef.current;
      const prize = PRIZES.find((x) => x.id === id);
      if (!prize || p.premios.includes(id) || !isUnlocked(p, prize.need)) return false;
      if (prize.item) addItem(prize.item);
      persist({ ...p, edupuntos: p.edupuntos + (prize.points ?? 0), premios: [...p.premios, id] });
      return true;
    },
    [persist, addItem]
  );

  const claimLevel = useCallback(
    (level: number) => {
      const p = profileRef.current;
      const id = `lvl-${level}`;
      if (levelFromXp(p.total_ganado) < level || p.premios.includes(id) || level < 2) return false;
      persist({ ...p, edupuntos: p.edupuntos + levelReward(level), premios: [...p.premios, id] });
      return true;
    },
    [persist]
  );

  const setLook = useCallback(
    (patch: Partial<AvatarLook>) => {
      const p = profileRef.current;
      const lvl = levelFromXp(p.total_ganado);
      for (const key of Object.keys(patch) as (keyof AvatarLook)[]) {
        const list = AVATAR_LISTS[key];
        if (list && !isCosmeticUnlocked(list, String(patch[key]), lvl)) return false;
      }
      persist({ ...p, look: { ...p.look, ...patch }, look_listo: true });
      return true;
    },
    [persist]
  );

  const setCarLook = useCallback(
    (patch: Partial<CarLook>) => {
      const p = profileRef.current;
      const lvl = levelFromXp(p.total_ganado);
      for (const key of Object.keys(patch) as (keyof CarLook)[]) {
        if (!isCosmeticUnlocked(CAR_LISTS[key], String(patch[key]), lvl)) return false;
      }
      persist({ ...p, carLook: { ...p.carLook, ...patch } });
      return true;
    },
    [persist]
  );

  const toggleSfx = useCallback(() => {
    setSfxOn((v) => {
      setSfxEnabled(!v);
      return !v;
    });
  }, []);

  const setTopic = useCallback((t: string) => {
    const clean = t.slice(0, 100);
    setTopicState(clean);
    writeLs(TOPIC_KEY, clean);
  }, []);

  const setMode = useCallback((m: SourceMode) => {
    setModeState(m);
    writeLs(MODE_KEY, m);
  }, []);

  const clearLevelUp = useCallback(() => setLevelUp(null), []);

  const value = useMemo<GameCtx>(
    () => ({
      student,
      profile,
      inventory,
      ready,
      sfxOn,
      toggleSfx,
      topic,
      setTopic,
      mode,
      setMode,
      pilotLevel,
      levelUp,
      clearLevelUp,
      award,
      unlockAchievement,
      buy,
      equip,
      upgrade,
      claimPrize,
      claimLevel,
      setLook,
      setCarLook
    }),
    [student, profile, inventory, ready, sfxOn, toggleSfx, topic, setTopic, mode, setMode, pilotLevel, levelUp, clearLevelUp, award, unlockAchievement, buy, equip, upgrade, claimPrize, claimLevel, setLook, setCarLook]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame(): GameCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGame debe usarse dentro de GameProvider');
  return c;
}
