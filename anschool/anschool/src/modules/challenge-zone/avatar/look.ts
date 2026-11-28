import type { Gender } from '@/types/profile';

export interface Cosmetic {
  id: string;
  label: string;
  lvl: number;
}

export type HairId = 'bald' | 'short' | 'long' | 'ponytail' | 'bun' | 'curly' | 'braids' | 'afro' | 'mohawk';
export type OutfitId = 'tee' | 'hoodie' | 'jacket' | 'dress' | 'racing' | 'suit' | 'lab' | 'astro';
export type AccessoryId = 'none' | 'glasses' | 'headphones' | 'cap' | 'headband' | 'sunglasses' | 'scarf' | 'crown';
export type DecalId = 'none' | 'stripes' | 'dots' | 'flame' | 'star';
export type SpoilerId = 'none' | 'small' | 'big';

export interface AvatarLook {
  body: Gender;
  skin: string;
  hair: HairId;
  hairColor: string;
  outfit: OutfitId;
  outfitColor: string;
  accessory: AccessoryId;
}

export interface CarLook {
  color: string;
  decal: DecalId;
  decalColor: string;
  wheels: string;
  spoiler: SpoilerId;
}

const c = (id: string, label: string, lvl: number): Cosmetic => ({ id, label, lvl });

export const SKIN_TONES: Cosmetic[] = [
  c('#fde0c8', 'Claro', 1),
  c('#f3c9a1', 'Beige', 1),
  c('#e0a97c', 'Trigueño', 1),
  c('#c58c5e', 'Canela', 1),
  c('#9a6a45', 'Moreno', 1),
  c('#6b4429', 'Oscuro', 1)
];

export const HAIR_STYLES: Cosmetic[] = [
  c('short', 'Corto', 1),
  c('long', 'Largo', 1),
  c('ponytail', 'Cola de caballo', 1),
  c('bald', 'Rapado', 1),
  c('bun', 'Chongo', 2),
  c('curly', 'Rizado', 3),
  c('braids', 'Trenzas', 4),
  c('afro', 'Afro', 5),
  c('mohawk', 'Mohicano', 6)
];

export const HAIR_COLORS: Cosmetic[] = [
  c('#2b1b12', 'Negro', 1),
  c('#5a3825', 'Castaño', 1),
  c('#b5651d', 'Cobrizo', 1),
  c('#e6c36a', 'Rubio', 1),
  c('#d9d9de', 'Plata', 1),
  c('#ff2d87', 'Rosa', 2),
  c('#22d3ee', 'Cian', 4),
  c('#a855f7', 'Violeta', 6),
  c('#22c55e', 'Verde', 8)
];

export const OUTFITS: Cosmetic[] = [
  c('tee', 'Playera', 1),
  c('hoodie', 'Sudadera', 1),
  c('jacket', 'Chamarra', 2),
  c('dress', 'Vestido', 2),
  c('racing', 'Traje de piloto', 3),
  c('suit', 'Traje formal', 4),
  c('lab', 'Bata de laboratorio', 5),
  c('astro', 'Traje espacial', 7)
];

export const OUTFIT_COLORS: Cosmetic[] = [
  c('#ff2d87', 'Rosa', 1),
  c('#111827', 'Negro', 1),
  c('#2563eb', 'Azul', 1),
  c('#16a34a', 'Verde', 1),
  c('#f59e0b', 'Ámbar', 1),
  c('#a855f7', 'Morado', 2),
  c('#ef4444', 'Rojo', 3),
  c('#e5e7eb', 'Blanco', 3),
  c('#14b8a6', 'Turquesa', 5),
  c('#fbbf24', 'Dorado', 8)
];

export const ACCESSORIES: Cosmetic[] = [
  c('none', 'Ninguno', 1),
  c('glasses', 'Lentes', 1),
  c('headphones', 'Audífonos', 2),
  c('cap', 'Gorra', 2),
  c('headband', 'Diadema', 3),
  c('sunglasses', 'Lentes de sol', 4),
  c('scarf', 'Bufanda', 5),
  c('crown', 'Corona', 9)
];

export const CAR_COLORS: Cosmetic[] = [
  c('#ff2d87', 'Rosa', 1),
  c('#22d3ee', 'Cian', 1),
  c('#facc15', 'Amarillo', 1),
  c('#a78bfa', 'Lila', 1),
  c('#f97316', 'Naranja', 1),
  c('#e2e8f0', 'Blanco perla', 3),
  c('#22c55e', 'Verde', 3),
  c('#111111', 'Negro mate', 5),
  c('#fbbf24', 'Dorado', 7),
  c('#00ffd5', 'Menta neón', 10)
];

export const DECALS: Cosmetic[] = [
  c('none', 'Liso', 1),
  c('stripes', 'Franjas', 2),
  c('dots', 'Puntos', 3),
  c('flame', 'Llamas', 5),
  c('star', 'Estrellas', 7)
];

export const DECAL_COLORS: Cosmetic[] = [
  c('#ffffff', 'Blanco', 1),
  c('#111111', 'Negro', 1),
  c('#ff2d87', 'Rosa', 1),
  c('#fbbf24', 'Dorado', 1)
];

export const WHEELS: Cosmetic[] = [
  c('#9ca3af', 'Plata', 1),
  c('#111111', 'Negro', 1),
  c('#fbbf24', 'Oro', 4),
  c('#22d3ee', 'Cian', 6),
  c('#ff2d87', 'Rosa', 8)
];

export const SPOILERS: Cosmetic[] = [
  c('none', 'Sin alerón', 1),
  c('small', 'Alerón pequeño', 3),
  c('big', 'Alerón grande', 6)
];

export function defaultAvatarLook(gender: Gender): AvatarLook {
  if (gender === 'mujer') return { body: 'mujer', skin: '#f3c9a1', hair: 'long', hairColor: '#5a3825', outfit: 'hoodie', outfitColor: '#ff2d87', accessory: 'none' };
  if (gender === 'hombre') return { body: 'hombre', skin: '#f3c9a1', hair: 'short', hairColor: '#2b1b12', outfit: 'tee', outfitColor: '#2563eb', accessory: 'none' };
  return { body: 'neutro', skin: '#e0a97c', hair: 'short', hairColor: '#2b1b12', outfit: 'hoodie', outfitColor: '#ff2d87', accessory: 'none' };
}

export const DEFAULT_CAR_LOOK: CarLook = { color: '#ff2d87', decal: 'none', decalColor: '#ffffff', wheels: '#9ca3af', spoiler: 'none' };

export const XP_STEP = 40;
export const MAX_PILOT_LEVEL = 20;

export const xpForLevel = (level: number): number => (XP_STEP * level * (level - 1)) / 2;

export function levelFromXp(xp: number): number {
  let l = 1;
  while (l < MAX_PILOT_LEVEL && xp >= xpForLevel(l + 1)) l += 1;
  return l;
}

export function levelProgress(xp: number): { level: number; current: number; needed: number; pct: number } {
  const level = levelFromXp(xp);
  if (level >= MAX_PILOT_LEVEL) return { level, current: 0, needed: 0, pct: 100 };
  const base = xpForLevel(level);
  const needed = xpForLevel(level + 1) - base;
  const current = xp - base;
  return { level, current, needed, pct: Math.min(100, (current / needed) * 100) };
}

export const levelReward = (level: number): number => 15 + 5 * level;

export const ALL_COSMETICS: { group: string; list: Cosmetic[] }[] = [
  { group: 'Peinado', list: HAIR_STYLES },
  { group: 'Color de cabello', list: HAIR_COLORS },
  { group: 'Ropa', list: OUTFITS },
  { group: 'Color de ropa', list: OUTFIT_COLORS },
  { group: 'Accesorio', list: ACCESSORIES },
  { group: 'Color del coche', list: CAR_COLORS },
  { group: 'Calcomanía', list: DECALS },
  { group: 'Rines', list: WHEELS },
  { group: 'Alerón', list: SPOILERS }
];

export function unlocksAtLevel(level: number): string[] {
  const out: string[] = [];
  for (const g of ALL_COSMETICS) {
    for (const item of g.list) if (item.lvl === level && level > 1) out.push(`${g.group}: ${item.label}`);
  }
  return out;
}

export const isCosmeticUnlocked = (list: Cosmetic[], id: string, level: number): boolean => {
  const item = list.find((x) => x.id === id);
  return Boolean(item && item.lvl <= level);
};

export function sanitizeAvatarLook(raw: Partial<AvatarLook> | undefined, gender: Gender): AvatarLook {
  const base = defaultAvatarLook(gender);
  const pick = <T extends string>(list: Cosmetic[], v: unknown, fallback: T): T => (typeof v === 'string' && list.some((x) => x.id === v) ? (v as T) : fallback);
  return {
    body: raw?.body === 'mujer' || raw?.body === 'hombre' || raw?.body === 'neutro' ? raw.body : base.body,
    skin: pick(SKIN_TONES, raw?.skin, base.skin),
    hair: pick<HairId>(HAIR_STYLES, raw?.hair, base.hair),
    hairColor: pick(HAIR_COLORS, raw?.hairColor, base.hairColor),
    outfit: pick<OutfitId>(OUTFITS, raw?.outfit, base.outfit),
    outfitColor: pick(OUTFIT_COLORS, raw?.outfitColor, base.outfitColor),
    accessory: pick<AccessoryId>(ACCESSORIES, raw?.accessory, base.accessory)
  };
}

export function sanitizeCarLook(raw: Partial<CarLook> | undefined): CarLook {
  const pick = <T extends string>(list: Cosmetic[], v: unknown, fallback: T): T => (typeof v === 'string' && list.some((x) => x.id === v) ? (v as T) : fallback);
  return {
    color: pick(CAR_COLORS, raw?.color, DEFAULT_CAR_LOOK.color),
    decal: pick<DecalId>(DECALS, raw?.decal, 'none'),
    decalColor: pick(DECAL_COLORS, raw?.decalColor, DEFAULT_CAR_LOOK.decalColor),
    wheels: pick(WHEELS, raw?.wheels, DEFAULT_CAR_LOOK.wheels),
    spoiler: pick<SpoilerId>(SPOILERS, raw?.spoiler, 'none')
  };
}
