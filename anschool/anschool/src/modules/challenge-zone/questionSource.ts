import type { GameId, Level, Question } from './types';
import { generateQuestion } from './math/generators';
import { conceptQuestion, detectTopic, hasTopicGenerator, TOPIC_LABEL, topicQuestion, type TopicKey } from './math/topicGenerators';
import { makeRng, shuffle, type Rng } from './math/rng';
import { getQuestionCache, saveQuestionCache } from './store/gameDb';

export type QuizGameId = Exclude<GameId, 'architect'>;
export type SourceMode = 'auto' | 'offline';
export type SourceKind = 'ia' | 'cache' | 'local' | 'nivel';

export interface Supply {
  questions: Question[];
  source: SourceKind;
  notice: string;
  topicLabel: string;
}

const CACHE_MAX = 60;
const AI_TIMEOUT_MS = 30000;
let uidCounter = 0;
const uid = (): string => `a${Date.now().toString(36)}${(uidCounter++).toString(36)}`;

function cacheId(topic: string, level: Level, game: QuizGameId): string {
  return `${topic.toLowerCase().replace(/\s+/g, ' ').trim()}|${level}|${game}`;
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function dedupe(list: Question[]): Question[] {
  const seen = new Set<string>();
  const out: Question[] = [];
  for (const q of list) {
    const key = q.prompt + (q.detail?.join('|') ?? '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

function localOne(game: QuizGameId, key: TopicKey | null, level: Level, rng: Rng, index: number): Question {
  if (game === 'detective') return generateQuestion('detective', level, rng);
  if (!key) return generateQuestion(game, level, rng);
  if (game === 'concepts' && index < 2) {
    const c = conceptQuestion(key, rng);
    if (c) return c;
  }
  if (game === 'patterns' && key === 'sucesiones') return generateQuestion('patterns', level, rng);
  if (!hasTopicGenerator(key)) return generateQuestion(game, level, rng);
  return topicQuestion(key, level, rng) ?? generateQuestion(game, level, rng);
}

export function localSet(game: QuizGameId, topic: string, level: Level, rng: Rng, n: number): Question[] {
  const key = detectTopic(topic);
  const out: Question[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < n * 20) {
    const q = localOne(game, key, level, rng, guard <= 4 ? out.length : 99);
    const sig = q.prompt + (q.detail?.join('|') ?? '');
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(q);
  }
  return out;
}

interface AiResponse {
  ok?: boolean;
  questions?: { prompt: string; detail?: string[]; options: string[]; answer: number; hints: [string, string, string] }[];
}

async function fetchAi(topic: string, level: Level, game: QuizGameId, n: number): Promise<Question[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const { getStoredKeys } = await import('@/lib/aiAdapter');
    const res = await fetch('/api/desafios/preguntas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ tema: topic, nivel: level, kind: game, cantidad: Math.min(10, Math.max(n, 6)), userKeys: getStoredKeys() })
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AiResponse;
    if (!data.ok || !Array.isArray(data.questions) || data.questions.length < 3) return null;
    return data.questions.map((q) => ({
      id: uid(),
      prompt: q.prompt,
      detail: q.detail,
      options: q.options,
      answer: q.answer,
      hints: q.hints,
      topic
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function remember(topic: string, level: Level, game: QuizGameId, fresh: Question[]): Promise<void> {
  try {
    const id = cacheId(topic, level, game);
    const old = await getQuestionCache(id);
    const merged = dedupe([...fresh, ...(old?.questions ?? [])]).slice(0, CACHE_MAX);
    await saveQuestionCache({ id, questions: merged, updatedAt: Date.now() });
  } catch {
    return;
  }
}

export async function loadQuestions(opts: { game: QuizGameId; topic: string; level: Level; n: number; mode: SourceMode; rng: Rng }): Promise<Supply> {
  const { game, level, n, mode, rng } = opts;
  const topic = opts.topic.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!topic) {
    return { questions: localSet(game, '', level, rng, n), source: 'nivel', notice: '', topicLabel: 'Tu nivel' };
  }
  const key = detectTopic(topic);
  const label = key ? TOPIC_LABEL[key] : topic;
  const wantAi = mode === 'auto' && isOnline();

  if (wantAi) {
    const ai = await fetchAi(topic, level, game, n);
    if (ai && ai.length >= 3) {
      void remember(topic, level, game, ai);
      const extra = ai.length < n ? localSet(game, topic, level, rng, n - ai.length) : [];
      return { questions: dedupe([...shuffle(rng, ai), ...extra]).slice(0, n), source: 'ia', notice: 'Preguntas generadas por IA para tu tema.', topicLabel: label };
    }
  }

  let cached: Question[] = [];
  try {
    cached = (await getQuestionCache(cacheId(topic, level, game)))?.questions ?? [];
  } catch {
    cached = [];
  }
  const local = key || game === 'detective' ? localSet(game, topic, level, rng, n) : [];
  if (cached.length >= 3) {
    const mix = dedupe([...shuffle(rng, cached).slice(0, n), ...local]).slice(0, n);
    return { questions: mix, source: 'cache', notice: 'Sin conexión con la IA: usando preguntas guardadas de este tema.', topicLabel: label };
  }
  if (key && game !== 'detective') {
    const why = mode === 'offline' ? 'Modo sin internet' : 'Sin conexión con la IA';
    return { questions: local, source: 'local', notice: `${why}: banco local de ${label}.`, topicLabel: label };
  }
  const base = localSet(game, '', level, rng, n);
  const note =
    game === 'detective' && key
      ? 'Sin IA, Detective de Errores solo usa ecuaciones y determinantes.'
      : `Sin internet no puedo generar "${topic}". Usé retos de tu nivel; con conexión se crean sobre tu tema.`;
  return { questions: base, source: 'nivel', notice: note, topicLabel: label };
}

export async function loadRaceQuestions(opts: { topic: string; level: Level; mode: SourceMode; seed: number }): Promise<Supply & { perZone: Question[] }> {
  const rng = makeRng(opts.seed);
  const [a, b, c] = await Promise.all([
    loadQuestions({ game: 'lightning', topic: opts.topic, level: opts.level, n: 2, mode: opts.mode, rng }),
    loadQuestions({ game: 'patterns', topic: opts.topic, level: opts.level, n: 2, mode: opts.mode, rng }),
    loadQuestions({ game: 'concepts', topic: opts.topic, level: opts.level, n: 2, mode: opts.mode, rng })
  ]);
  const perZone = [...a.questions.slice(0, 2), ...b.questions.slice(0, 2), ...c.questions.slice(0, 2)];
  const fill = localSet('lightning', opts.topic, opts.level, rng, 6);
  while (perZone.length < 6) perZone.push(fill[perZone.length] ?? fill[0]);
  const sources = [a, b, c];
  const best = sources.find((s) => s.source === 'ia') ?? sources.find((s) => s.source === 'cache') ?? sources[0];
  return { ...best, questions: perZone, perZone };
}
