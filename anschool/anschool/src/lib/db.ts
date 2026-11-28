import type { ChatMessage, ErrorCategory } from '@/types/anschool';

export interface ProgressState {
  streak: number;
  lastActiveDate: string;
  activeDays: string[];
  xp: number;
  radar: Record<ErrorCategory, number>;
  lessonsDone: string[];
  sessions: number;
}

export interface ChatMeta {
  intentos: number;
  presetId?: string | null;
}

export interface ChatRecord {
  sessionId: string;
  messages: ChatMessage[];
  meta: ChatMeta;
  updatedAt: number;
}

export interface SyncItem {
  id?: number;
  type: 'tutor_request' | 'progress_event';
  payload: unknown;
  sessionId?: string;
  createdAt: number;
}

export interface CachedExercise {
  id: string;
  titulo: string;
  nivel: string;
  pasos: string[];
  cachedAt: number;
}

export const ERROR_CATEGORIES: ErrorCategory[] = [
  'signos',
  'despeje',
  'fracciones',
  'factorizacion',
  'derivacion',
  'integracion',
  'algebra_lineal',
  'geometria',
  'logica_general'
];

export function emptyRadar(): Record<ErrorCategory, number> {
  return {
    signos: 0,
    despeje: 0,
    fracciones: 0,
    factorizacion: 0,
    derivacion: 0,
    integracion: 0,
    algebra_lineal: 0,
    geometria: 0,
    logica_general: 0
  };
}

export function defaultProgress(): ProgressState {
  return {
    streak: 0,
    lastActiveDate: '',
    activeDays: [],
    xp: 0,
    radar: emptyRadar(),
    lessonsDone: [],
    sessions: 0
  };
}

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function touchStreak(p: ProgressState, now: Date = new Date()): ProgressState {
  const today = dateKey(now);
  if (p.lastActiveDate === today) return p;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = p.lastActiveDate === dateKey(yesterday) ? p.streak + 1 : 1;
  const activeDays = [...p.activeDays.filter((d) => d !== today), today].slice(-60);
  return { ...p, streak, lastActiveDate: today, activeDays };
}

export function effectiveStreak(p: ProgressState, now: Date = new Date()): number {
  if (!p.lastActiveDate) return 0;
  const today = dateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (p.lastActiveDate === today || p.lastActiveDate === dateKey(yesterday)) return p.streak;
  return 0;
}

const DB_NAME = 'anschool-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBDatabase> | null = null;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDB(): Promise<IDBDatabase> {
  if (!hasIndexedDB()) return Promise.reject(new Error('IndexedDB no disponible'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('chat')) {
        db.createObjectStore('chat', { keyPath: 'sessionId' });
      }
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('exercises')) {
        db.createObjectStore('exercises', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('notebooks')) {
        db.createObjectStore('notebooks', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('entries')) {
        db.createObjectStore('entries', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('practice')) {
        db.createObjectStore('practice', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('activity')) {
        db.createObjectStore('activity', { keyPath: 'id', autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('No se pudo abrir IndexedDB'));
    };
    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB bloqueada'));
    };
  });
  return dbPromise;
}

async function run<T>(
  storeName: string,
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = op(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error de IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('Transacción abortada'));
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const row = await run<{ key: string; value: T } | undefined>('kv', 'readonly', (s) => s.get(key));
    return row?.value;
  } catch {
    return undefined;
  }
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  try {
    await run('kv', 'readwrite', (s) => s.put({ key, value }));
  } catch {
    return;
  }
}

export async function getProgress(): Promise<ProgressState> {
  const stored = await kvGet<ProgressState>('progress');
  if (!stored) return defaultProgress();
  const base = defaultProgress();
  return {
    ...base,
    ...stored,
    radar: { ...base.radar, ...(stored.radar ?? {}) },
    activeDays: Array.isArray(stored.activeDays) ? stored.activeDays : [],
    lessonsDone: Array.isArray(stored.lessonsDone) ? stored.lessonsDone : []
  };
}

export async function saveProgress(progress: ProgressState): Promise<void> {
  await kvSet('progress', progress);
}

export async function saveChat(
  sessionId: string,
  messages: ChatMessage[],
  meta: ChatMeta
): Promise<void> {
  const record: ChatRecord = { sessionId, messages, meta, updatedAt: Date.now() };
  try {
    await run('chat', 'readwrite', (s) => s.put(record));
  } catch {
    return;
  }
}

export async function loadChat(sessionId: string): Promise<ChatRecord | undefined> {
  try {
    return await run<ChatRecord | undefined>('chat', 'readonly', (s) => s.get(sessionId));
  } catch {
    return undefined;
  }
}

export async function clearChat(sessionId: string): Promise<void> {
  try {
    await run('chat', 'readwrite', (s) => s.delete(sessionId));
  } catch {
    return;
  }
}

export async function enqueueSync(item: Omit<SyncItem, 'id' | 'createdAt'>): Promise<void> {
  try {
    await run('syncQueue', 'readwrite', (s) => s.add({ ...item, createdAt: Date.now() }));
  } catch {
    return;
  }
}

export async function getSyncQueue(): Promise<SyncItem[]> {
  try {
    return await run<SyncItem[]>('syncQueue', 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function removeSyncItem(id: number): Promise<void> {
  try {
    await run('syncQueue', 'readwrite', (s) => s.delete(id));
  } catch {
    return;
  }
}

export async function cacheExercise(exercise: CachedExercise): Promise<void> {
  try {
    await run('exercises', 'readwrite', (s) => s.put(exercise));
  } catch {
    return;
  }
}

export async function getCachedExercises(): Promise<CachedExercise[]> {
  try {
    return await run<CachedExercise[]>('exercises', 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export type StoreName = 'notebooks' | 'entries' | 'practice' | 'activity';

export async function dbPut<T>(store: StoreName, value: T): Promise<void> {
  try {
    await run(store, 'readwrite', (s) => s.put(value));
  } catch {
    return;
  }
}

export async function dbAdd<T>(store: StoreName, value: T): Promise<void> {
  try {
    await run(store, 'readwrite', (s) => s.add(value));
  } catch {
    return;
  }
}

export async function dbGet<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  try {
    return await run<T | undefined>(store, 'readonly', (s) => s.get(key));
  } catch {
    return undefined;
  }
}

export async function dbGetAll<T>(store: StoreName): Promise<T[]> {
  try {
    return await run<T[]>(store, 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function dbDelete(store: StoreName, key: IDBValidKey): Promise<void> {
  try {
    await run(store, 'readwrite', (s) => s.delete(key));
  } catch {
    return;
  }
}

export async function dbClear(store: StoreName): Promise<void> {
  try {
    await run(store, 'readwrite', (s) => s.clear());
  } catch {
    return;
  }
}

export async function resetAllData(): Promise<void> {
  try {
    await run('kv', 'readwrite', (s) => s.clear());
    await run('chat', 'readwrite', (s) => s.clear());
    await run('syncQueue', 'readwrite', (s) => s.clear());
    await run('exercises', 'readwrite', (s) => s.clear());
    await run('notebooks', 'readwrite', (s) => s.clear());
    await run('entries', 'readwrite', (s) => s.clear());
    await run('practice', 'readwrite', (s) => s.clear());
    await run('activity', 'readwrite', (s) => s.clear());
  } catch {
    return;
  }
}
