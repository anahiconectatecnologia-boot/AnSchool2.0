import type { EducationLevel } from '@/types/anschool';
import type { StudentContext } from './types';
import { getGameProfile, saveGameProfile } from './store/gameDb';

const USER_ID_KEY = 'anschool-challenge-user-id';
const PROFILE_KEY = 'anschool-profile';
const LEVEL_KEY = 'anschool-level';
const LEVELS: EducationLevel[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];

function ls(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getUserId(): string {
  if (typeof window === 'undefined') return 'local-user';
  const saved = ls(USER_ID_KEY);
  if (saved) return saved;
  const id = `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    window.localStorage.setItem(USER_ID_KEY, id);
  } catch {

  }
  return id;
}

export const DEFAULT_CONTEXT: StudentContext = {
  userId: 'local-user',
  nombre: '',
  genero: 'neutro',
  avatar: '🧑‍✈️',
  tema_actual: 'Matrices',
  nivel_academico: 'universidad',
  xp: 0,
  racha: 0
};

export async function getCurrentStudentContext(): Promise<StudentContext> {
  try {
    if (typeof window === 'undefined') return DEFAULT_CONTEXT;
    let nivel: EducationLevel = 'secundaria';
    let nombre = '';
    let avatar = '🧑‍✈️';
    let genero: StudentContext['genero'] = 'neutro';
    try {
      const raw = ls(PROFILE_KEY);
      const p = raw ? (JSON.parse(raw) as { name?: string; avatar?: string; gender?: string; level?: EducationLevel }) : null;
      if (p?.level && LEVELS.includes(p.level)) nivel = p.level;
      if (typeof p?.name === 'string') nombre = p.name;
      if (typeof p?.avatar === 'string') avatar = p.avatar;
      if (p?.gender === 'mujer' || p?.gender === 'hombre') genero = p.gender;
    } catch {

    }
    const savedLevel = ls(LEVEL_KEY) as EducationLevel | null;
    if (!ls(PROFILE_KEY) && savedLevel && LEVELS.includes(savedLevel)) nivel = savedLevel;

    let xp = 0;
    let racha = 0;
    let tema = nivel === 'universidad' ? 'Matrices' : 'Álgebra';
    try {
      const { getProgress, effectiveStreak } = await import('@/lib/db');
      const p = await getProgress();
      xp = p.xp;
      racha = effectiveStreak(p);
    } catch {

    }
    try {
      const { loadMemory } = await import('@/lib/notebooks');
      const m = await loadMemory();
      if (m.toReinforce[0]) tema = m.toReinforce[0];
      else if (m.topics[0]?.titulo) tema = m.topics[0].titulo;
    } catch {

    }
    return { userId: getUserId(), nombre, genero, avatar, tema_actual: tema, nivel_academico: nivel, xp, racha };
  } catch {
    return DEFAULT_CONTEXT;
  }
}

const REWARD: Record<string, number> = { facil: 10, medio: 20, reto: 35 };

export async function onLessonCompletedAwardPoints(userId: string | undefined, lessonDifficulty: string): Promise<number> {
  try {
    const id = userId || getUserId();
    const pts = REWARD[lessonDifficulty] ?? 10;
    const profile = await getGameProfile(id);
    await saveGameProfile({ ...profile, edupuntos: profile.edupuntos + pts });
    return pts;
  } catch {
    return 0;
  }
}

export async function requestAiHint(input: {
  nivel: EducationLevel;
  enunciado: string;
  hintLevel: 1 | 2 | 3;
  tema: string;
}): Promise<string | null> {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    const { getStoredKeys } = await import('@/lib/aiAdapter');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          action: 'tutor',
          mode: 'chat',
          exerciseContext: input.enunciado.slice(0, 600),
          memoryContext: null,
          nivel: input.nivel,
          userText: `Dame una pista de nivel ${input.hintLevel} para este desafío de ${input.tema}. No des el resultado ni el procedimiento completo, solo orienta con una pregunta.`,
          imageDataUrl: null,
          history: [],
          hintLevel: input.hintLevel,
          intentos: input.hintLevel,
          userKeys: getStoredKeys()
        })
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { ok?: boolean; response?: { mensaje_socratico?: string } };
      const msg = data?.response?.mensaje_socratico;
      return data.ok && typeof msg === 'string' && msg.trim() ? msg.trim().slice(0, 400) : null;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}
