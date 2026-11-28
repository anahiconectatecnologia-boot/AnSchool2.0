import type { GameInventory, GameProfile, RaceRoom } from '../types';
import { DEFAULT_EQUIP, DEFAULT_ITEMS, DEFAULT_UPGRADES } from '../catalog';
import { DEFAULT_CAR_LOOK, defaultAvatarLook, sanitizeAvatarLook, sanitizeCarLook } from '../avatar/look';

const DB_NAME = 'anschool-games';
const DB_VERSION = 2;
export const STORE_PROFILES = 'anschool_game_profiles';
export const STORE_INVENTORY = 'anschool_game_inventory';
export const STORE_ROOMS = 'anschool_race_rooms';
export const STORE_QUESTIONS = 'anschool_question_cache';

type StoreName = typeof STORE_PROFILES | typeof STORE_INVENTORY | typeof STORE_ROOMS | typeof STORE_QUESTIONS;

let dbPromise: Promise<IDBDatabase | null> | null = null;
const mem: Record<StoreName, Map<string, unknown>> = {
  anschool_game_profiles: new Map(),
  anschool_game_inventory: new Map(),
  anschool_race_rooms: new Map(),
  anschool_question_cache: new Map()
};

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROFILES)) db.createObjectStore(STORE_PROFILES, { keyPath: 'user_id' });
        if (!db.objectStoreNames.contains(STORE_INVENTORY)) db.createObjectStore(STORE_INVENTORY, { keyPath: 'user_id' });
        if (!db.objectStoreNames.contains(STORE_QUESTIONS)) db.createObjectStore(STORE_QUESTIONS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_ROOMS)) {
          const rooms = db.createObjectStore(STORE_ROOMS, { keyPath: 'id' });
          rooms.createIndex('user_id', 'user_id', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function getOne<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return mem[store].get(key) as T | undefined;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(store, 'readonly').objectStore(store).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(mem[store].get(key) as T | undefined);
    } catch {
      resolve(mem[store].get(key) as T | undefined);
    }
  });
}

async function putOne<T extends object>(store: StoreName, key: string, value: T): Promise<void> {
  mem[store].set(key, value);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export const todayStr = (): string => new Date().toISOString().slice(0, 10);

export function baseProfile(userId: string): GameProfile {
  return {
    user_id: userId,
    edupuntos: 0,
    racha: 0,
    ultima_fecha: '',
    equipo_activo: { ...DEFAULT_EQUIP },
    stats: { games: 0, correct: 0, races: 0, wins: 0, bestArchitect: 0 },
    misiones: { fecha: todayStr(), hechas: [], progreso: {} },
    logros: [],
    mejoras: { ...DEFAULT_UPGRADES },
    look: defaultAvatarLook('neutro'),
    look_listo: false,
    carLook: { ...DEFAULT_CAR_LOOK },
    premios: [],
    total_ganado: 0,
    updatedAt: Date.now()
  };
}

export async function getGameProfile(userId: string): Promise<GameProfile> {
  const found = await getOne<GameProfile>(STORE_PROFILES, userId);
  const base = baseProfile(userId);
  if (!found) {
    await putOne(STORE_PROFILES, userId, base);
    return base;
  }
  return {
    ...base,
    ...found,
    equipo_activo: { ...base.equipo_activo, ...(found.equipo_activo ?? {}) },
    stats: { ...base.stats, ...(found.stats ?? {}) },
    misiones: found.misiones && found.misiones.fecha === todayStr() ? found.misiones : base.misiones,
    logros: Array.isArray(found.logros) ? found.logros : [],
    mejoras: { ...DEFAULT_UPGRADES, ...(found.mejoras ?? {}) },
    look: sanitizeAvatarLook(found.look, 'neutro'),
    look_listo: found.look_listo === true,
    carLook: sanitizeCarLook(found.carLook),
    premios: Array.isArray(found.premios) ? found.premios : [],
    total_ganado: typeof found.total_ganado === 'number' ? found.total_ganado : found.edupuntos ?? 0
  };
}

export const saveGameProfile = (p: GameProfile): Promise<void> => putOne(STORE_PROFILES, p.user_id, { ...p, updatedAt: Date.now() });

export async function getInventory(userId: string): Promise<GameInventory> {
  const found = await getOne<GameInventory>(STORE_INVENTORY, userId);
  if (found && Array.isArray(found.items)) {
    return { ...found, items: Array.from(new Set([...DEFAULT_ITEMS, ...found.items])) };
  }
  const base: GameInventory = { user_id: userId, items: [...DEFAULT_ITEMS], updatedAt: Date.now() };
  await putOne(STORE_INVENTORY, userId, base);
  return base;
}

export const saveInventory = (inv: GameInventory): Promise<void> => putOne(STORE_INVENTORY, inv.user_id, { ...inv, updatedAt: Date.now() });

export const saveRoom = (room: RaceRoom): Promise<void> => putOne(STORE_ROOMS, room.id, { ...room, updatedAt: Date.now() });
export const getRoom = (id: string): Promise<RaceRoom | undefined> => getOne<RaceRoom>(STORE_ROOMS, id);

export interface QuestionCacheEntry {
  id: string;
  questions: import('../types').Question[];
  updatedAt: number;
}

export const getQuestionCache = (id: string): Promise<QuestionCacheEntry | undefined> => getOne<QuestionCacheEntry>(STORE_QUESTIONS, id);
export const saveQuestionCache = (entry: QuestionCacheEntry): Promise<void> => putOne(STORE_QUESTIONS, entry.id, entry);
