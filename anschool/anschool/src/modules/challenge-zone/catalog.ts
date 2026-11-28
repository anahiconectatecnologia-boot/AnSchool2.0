import type { GameProfile, ShopItem, Unlock, UnlockKind, UpgradeLevels } from './types';
import type { Gender } from '@/types/profile';

export const SHOP: ShopItem[] = [
  { id: 'car-rookie', kind: 'car', name: 'Rookie', price: 0, color: '#ff2d87', emoji: '🏎️', speed: 1, handling: 1, nitro: 1, unlock: { kind: 'always', value: 0 } },
  { id: 'car-sigma', kind: 'car', name: 'Sigma GT', price: 220, color: '#22d3ee', emoji: '🚙', speed: 1.1, handling: 1.1, nitro: 1.05, unlock: { kind: 'games', value: 3 } },
  { id: 'car-delta', kind: 'car', name: 'Delta Rush', price: 520, color: '#facc15', emoji: '🚕', speed: 1.2, handling: 1.05, nitro: 1.15, unlock: { kind: 'races', value: 3 } },
  { id: 'car-omega', kind: 'car', name: 'Omega Prime', price: 1100, color: '#a78bfa', emoji: '🚀', speed: 1.3, handling: 1.2, nitro: 1.3, unlock: { kind: 'wins', value: 3 } },
  { id: 'car-phantom', kind: 'car', name: 'Phantom X', price: 2200, color: '#e2e8f0', emoji: '🛸', speed: 1.42, handling: 1.3, nitro: 1.45, unlock: { kind: 'earned', value: 2000 } },
  { id: 'trail-pink', kind: 'trail', name: 'Estela Rosa', price: 0, color: '#ff2d87', emoji: '💗', unlock: { kind: 'always', value: 0 } },
  { id: 'trail-cyan', kind: 'trail', name: 'Estela Cian', price: 120, color: '#22d3ee', emoji: '💧', unlock: { kind: 'correct', value: 10 } },
  { id: 'trail-gold', kind: 'trail', name: 'Estela Dorada', price: 300, color: '#fbbf24', emoji: '✨', unlock: { kind: 'correct', value: 40 } },
  { id: 'trail-lime', kind: 'trail', name: 'Estela Neón', price: 450, color: '#a3e635', emoji: '☢️', unlock: { kind: 'wins', value: 1 } },
  { id: 'trail-violet', kind: 'trail', name: 'Estela Cósmica', price: 650, color: '#c084fc', emoji: '🌌', unlock: { kind: 'races', value: 10 } },
  { id: 'avatar-pilot', kind: 'avatar', name: 'Piloto', price: 0, color: '#ff2d87', emoji: '🧑‍✈️', gendered: { mujer: '👩‍✈️', hombre: '👨‍✈️', neutro: '🧑‍✈️' }, unlock: { kind: 'always', value: 0 } },
  { id: 'avatar-scientist', kind: 'avatar', name: 'Científico', price: 200, color: '#34d399', emoji: '🧑‍🔬', gendered: { mujer: '👩‍🔬', hombre: '👨‍🔬', neutro: '🧑‍🔬' }, unlock: { kind: 'correct', value: 15 } },
  { id: 'avatar-fox', kind: 'avatar', name: 'Zorro', price: 0, color: '#fb923c', emoji: '🦊', unlock: { kind: 'always', value: 0 } },
  { id: 'avatar-robot', kind: 'avatar', name: 'Robo-Mate', price: 90, color: '#94a3b8', emoji: '🤖', unlock: { kind: 'games', value: 1 } },
  { id: 'avatar-owl', kind: 'avatar', name: 'Búho Sabio', price: 160, color: '#a16207', emoji: '🦉', unlock: { kind: 'correct', value: 25 } },
  { id: 'avatar-astro', kind: 'avatar', name: 'Astronauta', price: 250, color: '#38bdf8', emoji: '🧑‍🚀', gendered: { mujer: '👩‍🚀', hombre: '👨‍🚀', neutro: '🧑‍🚀' }, unlock: { kind: 'racha', value: 3 } },
  { id: 'avatar-dragon', kind: 'avatar', name: 'Dragón Pi', price: 400, color: '#ef4444', emoji: '🐉', unlock: { kind: 'wins', value: 2 } }
];

export const DEFAULT_ITEMS = SHOP.filter((i) => i.price === 0).map((i) => i.id);
export const DEFAULT_EQUIP = { car: 'car-rookie', trail: 'trail-pink', avatar: 'avatar-pilot' };

export const emojiFor = (item: ShopItem | undefined, genero: Gender): string => (item ? item.gendered?.[genero] ?? item.emoji : '🙂');
export const DEFAULT_UPGRADES: UpgradeLevels = { speed: 0, handling: 0, nitro: 0, jump: 0 };

export const itemById = (id: string): ShopItem | undefined => SHOP.find((i) => i.id === id);

const UNLOCK_LABEL: Record<UnlockKind, string> = {
  always: '',
  games: 'minijuegos completados',
  races: 'carreras terminadas',
  wins: 'carreras ganadas',
  correct: 'aciertos totales',
  earned: 'EduPuntos ganados en total',
  racha: 'días de racha'
};

export function statValue(profile: GameProfile, kind: UnlockKind): number {
  switch (kind) {
    case 'games':
      return profile.stats.games;
    case 'races':
      return profile.stats.races;
    case 'wins':
      return profile.stats.wins;
    case 'correct':
      return profile.stats.correct;
    case 'earned':
      return profile.total_ganado;
    case 'racha':
      return profile.racha;
    default:
      return 0;
  }
}

export const isUnlocked = (profile: GameProfile, u: Unlock): boolean => u.kind === 'always' || statValue(profile, u.kind) >= u.value;

export function unlockText(profile: GameProfile, u: Unlock): string {
  if (u.kind === 'always') return '';
  return `${Math.min(statValue(profile, u.kind), u.value)}/${u.value} ${UNLOCK_LABEL[u.kind]}`;
}

export interface UpgradeDef {
  id: keyof UpgradeLevels;
  name: string;
  emoji: string;
  desc: string;
  prices: number[];
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'speed', name: 'Motor', emoji: '⚙️', desc: '+4% de velocidad por nivel', prices: [80, 160, 280, 450, 700] },
  { id: 'handling', name: 'Dirección', emoji: '🎯', desc: '+4% de giro por nivel', prices: [70, 140, 240, 380, 600] },
  { id: 'nitro', name: 'Tanque de nitro', emoji: '🔋', desc: '+6% de carga por acierto', prices: [90, 180, 300, 480, 760] },
  { id: 'jump', name: 'Suspensión', emoji: '🦘', desc: 'Salto más largo (+8% por nivel)', prices: [60, 120, 220, 360, 560] }
];

export const MAX_UPGRADE = 5;

export interface CarStats {
  speed: number;
  handling: number;
  nitro: number;
  jump: number;
}

export function carStatsFor(carId: string, up: UpgradeLevels): CarStats {
  const it = itemById(carId);
  return {
    speed: (it?.speed ?? 1) * (1 + 0.04 * up.speed),
    handling: (it?.handling ?? 1) * (1 + 0.04 * up.handling),
    nitro: (it?.nitro ?? 1) * (1 + 0.06 * up.nitro),
    jump: 1 + 0.08 * up.jump
  };
}

export interface PrizeDef {
  id: string;
  label: string;
  emoji: string;
  need: Unlock;
  points?: number;
  item?: string;
}

export const PRIZES: PrizeDef[] = [
  { id: 'p-first-game', label: 'Primer desafío', emoji: '🎯', need: { kind: 'games', value: 1 }, points: 30 },
  { id: 'p-10-correct', label: '10 aciertos', emoji: '✅', need: { kind: 'correct', value: 10 }, points: 40 },
  { id: 'p-first-win', label: 'Primera victoria', emoji: '🏁', need: { kind: 'wins', value: 1 }, points: 80 },
  { id: 'p-streak-3', label: 'Racha de 3 días', emoji: '🔥', need: { kind: 'racha', value: 3 }, points: 60 },
  { id: 'p-3-races', label: '3 carreras terminadas', emoji: '🚦', need: { kind: 'races', value: 3 }, item: 'car-sigma' },
  { id: 'p-50-correct', label: '50 aciertos', emoji: '🧠', need: { kind: 'correct', value: 50 }, item: 'trail-gold' },
  { id: 'p-5-wins', label: '5 carreras ganadas', emoji: '🏆', need: { kind: 'wins', value: 5 }, item: 'car-omega' },
  { id: 'p-100-correct', label: '100 aciertos', emoji: '💯', need: { kind: 'correct', value: 100 }, item: 'avatar-dragon' },
  { id: 'p-earned-1000', label: '1000 EduPuntos ganados', emoji: '💎', need: { kind: 'earned', value: 1000 }, points: 250 }
];

export interface MissionDef {
  id: string;
  label: string;
  target: number;
  reward: number;
}

export const DAILY_MISSIONS: MissionDef[] = [
  { id: 'answers', label: 'Acierta 10 preguntas', target: 10, reward: 30 },
  { id: 'games', label: 'Completa 2 minijuegos', target: 2, reward: 25 },
  { id: 'race', label: 'Termina 1 carrera', target: 1, reward: 40 }
];

export const TITLES: { min: number; title: string }[] = [
  { min: 0, title: 'Aprendiz' },
  { min: 150, title: 'Explorador' },
  { min: 500, title: 'Estratega' },
  { min: 1200, title: 'Arquitecto' },
  { min: 2500, title: 'Maestro Anschool' }
];

export function titleFor(points: number): string {
  let t = TITLES[0].title;
  for (const x of TITLES) if (points >= x.min) t = x.title;
  return t;
}

export const ACHIEVEMENTS: { id: string; label: string; emoji: string }[] = [
  { id: 'first-game', label: 'Primer desafío', emoji: '🎯' },
  { id: 'architect-par', label: 'Arquitecto perfecto (par o menos)', emoji: '📐' },
  { id: 'first-win', label: 'Primera victoria en carrera', emoji: '🏁' },
  { id: 'streak-5', label: 'Racha de 5 aciertos', emoji: '🔥' },
  { id: 'rich', label: '500 EduPuntos', emoji: '💎' }
];
