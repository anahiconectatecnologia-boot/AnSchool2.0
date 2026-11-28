import type { AIProviderName, EducationLevel, TutorResponse, Visual3DConfig } from '@/types/anschool';
import type { GenerateRequest, GeneratedExercise } from '@/types/notebook';

export type ProviderKeyName = Exclude<AIProviderName, 'offline-fallback'>;

export interface HistoryItem {
  role: 'user' | 'tutor';
  content: string;
}

export interface TutorRequestBody {
  action?: 'tutor' | 'test' | 'generate';

  mode?: 'chat' | 'pizarra' | 'llamada';

  exerciseContext?: string | null;

  memoryContext?: string | null;
  generate?: GenerateRequest;
  nivel: EducationLevel;
  userText: string;
  imageDataUrl?: string | null;
  history: HistoryItem[];
  hintLevel: 1 | 2 | 3;
  intentos: number;
  microResult?: 'correct' | 'incorrect' | null;
  lastMicro?: { enunciado: string; respuesta_esperada_patron: string } | null;
  currentVisual?: Visual3DConfig | null;
  userKeys?: Partial<Record<ProviderKeyName, string>>;
  simulateFailNext?: boolean;
  testProvider?: ProviderKeyName;
}

export interface ProviderAttempt {
  provider: ProviderKeyName;
  status: 'ok' | 'error' | 'skipped';
  reason?: string;
  ms?: number;
  model?: string;
}

export interface TutorApiResult {
  ok: boolean;
  response?: TutorResponse;
  exercises?: GeneratedExercise[];
  attempts: ProviderAttempt[];
  configured: ProviderKeyName[];
  error?: string;
}

export interface ProviderStatus {
  provider: ProviderKeyName;
  configuredEnv: boolean;
  cooldownSeconds: number;
}

export interface TestKeyResult {
  ok: boolean;
  ms: number;
  reason?: string;
  model?: string;
}

export interface TtsRequestBody {
  text: string;
  voice: 'female' | 'male';
  userKey?: string;
}

export interface TtsResult {
  ok: boolean;
  audio?: string;
  sampleRate?: number;
  model?: string;
  error?: string;
}
