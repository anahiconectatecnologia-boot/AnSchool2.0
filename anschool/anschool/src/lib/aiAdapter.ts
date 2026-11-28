import type {
  ChatMessage,
  EducationLevel,
  TutorResponse,
  Visual3DConfig
} from '@/types/anschool';
import type {
  HistoryItem,
  ProviderAttempt,
  ProviderKeyName,
  ProviderStatus,
  TestKeyResult,
  TutorApiResult,
  TutorRequestBody
} from '@/types/api';
import { enqueueSync, getSyncQueue, removeSyncItem, type SyncItem } from '@/lib/db';
import { offlineTutor } from '@/lib/offlineTutor';
import { safeRegexTest } from '@/lib/textUtils';

export const MAX_IMAGE_SIDE = 1024;
export const IMAGE_QUALITY = 0.8;
const KEYS_STORAGE = 'anschool-api-keys';

export type StoredKeys = Partial<Record<ProviderKeyName, string>>;

export function getStoredKeys(): StoredKeys {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(KEYS_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredKeys;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStoredKeys(keys: StoredKeys): void {
  if (typeof window === 'undefined') return;
  try {
    const clean: StoredKeys = {};
    (Object.keys(keys) as ProviderKeyName[]).forEach((name) => {
      const value = (keys[name] ?? '').trim();
      if (value) clean[name] = value;
    });
    window.localStorage.setItem(KEYS_STORAGE, JSON.stringify(clean));
  } catch {
    return;
  }
}

function loadImageElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });
}

export async function compressImage(
  file: Blob,
  maxSide: number = MAX_IMAGE_SIDE,
  quality: number = IMAGE_QUALITY
): Promise<string> {
  let source: CanvasImageSource;
  let width: number;
  let height: number;
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      width = bitmap.width;
      height = bitmap.height;
    } catch {
      const img = await loadImageElement(file);
      source = img;
      width = img.naturalWidth;
      height = img.naturalHeight;
    }
  } else {
    const img = await loadImageElement(file);
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas no disponible');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

export function evaluateMicro(
  lastMicro: { respuesta_esperada_patron: string } | null | undefined,
  text: string
): 'correct' | 'incorrect' | null {
  if (!lastMicro || !text.trim()) return null;
  return safeRegexTest(lastMicro.respuesta_esperada_patron, text.trim().replace(/\$/g, ''))
    ? 'correct'
    : 'incorrect';
}

export function toHistory(messages: ChatMessage[]): HistoryItem[] {
  return messages
    .filter((m) => m.role !== 'system' && m.content.trim().length > 0)
    .map((m) => ({
      role: m.role === 'tutor' ? ('tutor' as const) : ('user' as const),
      content: m.content
    }));
}

let memoryContext = '';

export function setMemoryContext(text: string): void {
  memoryContext = text;
}

export interface AskTutorInput {
  mode?: 'chat' | 'pizarra' | 'llamada';
  exerciseContext?: string | null;
  nivel: EducationLevel;
  userText: string;
  imageDataUrl?: string | null;
  history: ChatMessage[];
  hintLevel: 1 | 2 | 3;
  intentos: number;
  sessionId: string;
  presetId?: string | null;
  microResult?: 'correct' | 'incorrect' | null;
  lastMicro?: { enunciado: string; respuesta_esperada_patron: string } | null;
  currentVisual?: Visual3DConfig | null;
  simulateFailNext?: boolean;
}

export interface AskTutorOutput {
  response: TutorResponse;
  attempts: ProviderAttempt[];
  queued: boolean;
  source: 'online' | 'offline';
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

async function postTutor(body: TutorRequestBody, timeoutMs: number): Promise<TutorApiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as TutorApiResult;
  } finally {
    clearTimeout(timer);
  }
}

export async function askTutor(input: AskTutorInput): Promise<AskTutorOutput> {
  const baseBody: TutorRequestBody = {
    action: 'tutor',
    mode: input.mode ?? 'chat',
    exerciseContext: input.exerciseContext ?? null,
    memoryContext: memoryContext || null,
    nivel: input.nivel,
    userText: input.userText,
    imageDataUrl: input.imageDataUrl ?? null,
    history: toHistory(input.history).slice(-10),
    hintLevel: input.hintLevel,
    intentos: input.intentos,
    microResult: input.microResult ?? null,
    lastMicro: input.lastMicro ?? null,
    currentVisual: input.currentVisual ?? null
  };

  const runOffline = async (attempts: ProviderAttempt[]): Promise<AskTutorOutput> => {
    const response = offlineTutor({
      nivel: input.nivel,
      userText: input.userText,
      hasImage: Boolean(input.imageDataUrl),
      hintLevel: input.hintLevel,
      presetId: input.presetId,
      microResult: input.microResult ?? null
    });
    await enqueueSync({
      type: 'tutor_request',
      payload: baseBody,
      sessionId: input.sessionId
    });
    return { response, attempts, queued: true, source: 'offline' };
  };

  if (!isOnline()) {
    return runOffline([]);
  }

  try {
    const result = await postTutor(
      {
        ...baseBody,
        userKeys: getStoredKeys(),
        simulateFailNext: input.simulateFailNext ?? false
      },
      35000
    );
    if (result.ok && result.response) {
      return { response: result.response, attempts: result.attempts, queued: false, source: 'online' };
    }
    return runOffline(result.attempts ?? []);
  } catch {
    return runOffline([]);
  }
}

export interface SyncedResult {
  item: SyncItem;
  result: TutorApiResult;
}

export async function flushSyncQueue(): Promise<SyncedResult[]> {
  if (!isOnline()) return [];
  const queue = await getSyncQueue();
  const synced: SyncedResult[] = [];
  for (const item of queue) {
    if (item.id === undefined) continue;
    if (item.type === 'progress_event') {
      await removeSyncItem(item.id);
      continue;
    }
    try {
      const payload = item.payload as TutorRequestBody;
      const result = await postTutor({ ...payload, userKeys: getStoredKeys() }, 35000);
      if (result.ok && result.response) {
        await removeSyncItem(item.id);
        synced.push({ item, result });
      }
    } catch {
      break;
    }
  }
  return synced;
}

export async function fetchProviderStatus(): Promise<ProviderStatus[]> {
  try {
    const res = await fetch('/api/tutor', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { providers?: ProviderStatus[] };
    return data.providers ?? [];
  } catch {
    return [];
  }
}

export async function testProviderKey(name: ProviderKeyName, key: string): Promise<TestKeyResult> {
  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'test', testProvider: name, userKeys: { [name]: key } })
    });
    return (await res.json()) as TestKeyResult;
  } catch {
    return { ok: false, ms: 0, reason: 'sin conexión con el servidor' };
  }
}
