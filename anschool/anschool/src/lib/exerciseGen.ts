import type { EducationLevel } from '@/types/anschool';
import type { ProviderAttempt, TutorApiResult, TutorRequestBody } from '@/types/api';
import type { Difficulty, GeneratedExercise } from '@/types/notebook';
import { getStoredKeys } from '@/lib/aiAdapter';

export interface GenerateInput {
  nivel: EducationLevel;
  tema: string;
  base: string;
  imageDataUrl?: string | null;
  cantidad?: number;
  dificultad?: Difficulty;
}

export interface GenerateOutput {
  exercises: GeneratedExercise[];
  source: 'ia' | 'plantilla';
  attempts: ProviderAttempt[];
}

function rnd(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(list: T[]): T {
  return list[rnd(0, list.length - 1)];
}

interface Template {
  concepto: string;
  build: () => string;
}

const TEMPLATES: Record<EducationLevel, Template[]> = {
  primaria: [
    { concepto: 'sumar fracciones', build: () => { const d = pick([4, 6, 8]); return `Ana comió $\\frac{${rnd(1, 3)}}{${d}}$ de un pastel y Beto $\\frac{${rnd(1, 3)}}{${d}}$. ¿Qué fracción del pastel se comieron entre los dos?`; } },
    { concepto: 'perímetro de rectángulos', build: () => `Un patio rectangular mide ${rnd(4, 12)} m de largo y ${rnd(2, 8)} m de ancho. ¿Cuántos metros de cinta necesitas para rodearlo?` },
    { concepto: 'operaciones con decimales', build: () => `Compras un cuaderno de $${rnd(12, 40)}.${pick(['50', '25', '75'])}$ pesos y un lápiz de $${rnd(3, 9)}.${pick(['50', '25', '75'])}$ pesos. ¿Cuánto pagas en total?` }
  ],
  secundaria: [
    { concepto: 'ecuaciones lineales', build: () => `Resuelve $${rnd(2, 6)}x ${pick(['+', '-'])} ${rnd(1, 9)} = ${rnd(10, 30)}$ justificando cada paso.` },
    { concepto: 'ecuaciones con x en ambos lados', build: () => `Resuelve $${rnd(4, 8)}x - ${rnd(1, 9)} = ${rnd(1, 3)}x + ${rnd(5, 15)}$.` },
    { concepto: 'proporcionalidad directa', build: () => `Si ${rnd(3, 6)} cuadernos cuestan $${rnd(60, 120)}$ pesos, ¿cuánto costarían ${rnd(7, 12)} cuadernos? Explica la razón de proporcionalidad.` }
  ],
  preparatoria: [
    { concepto: 'regla de la potencia', build: () => `Deriva $f(x)=${rnd(2, 7)}x^${rnd(3, 6)} + ${rnd(2, 9)}x - ${rnd(1, 9)}$.` },
    { concepto: 'ecuación de la parábola', build: () => `Encuentra el vértice de $y = x^2 ${pick(['+', '-'])} ${pick([2, 4, 6, 8])}x + ${rnd(1, 9)}$ y explica qué indica el signo de $a$.` },
    { concepto: 'identidades trigonométricas', build: () => `Si $\\sin\\theta = \\frac{${pick([3, 5, 8])}}{${pick([5, 13, 17])}}$ con $\\theta$ en el primer cuadrante, ¿cómo encuentras $\\cos\\theta$ sin calculadora?` }
  ],
  universidad: [
    { concepto: 'derivadas parciales', build: () => `Calcula $\\frac{\\partial f}{\\partial x}$ y $\\frac{\\partial f}{\\partial y}$ de $f(x,y)=${rnd(2, 5)}x^2y + ${rnd(2, 6)}xy^3$.` },
    { concepto: 'producto de matrices', build: () => `Sea $A=\\begin{pmatrix}${rnd(1, 4)} & ${rnd(0, 3)}\\\\ ${rnd(0, 3)} & ${rnd(1, 4)}\\end{pmatrix}$. ¿Qué condición debe cumplir $B$ para que $AB$ esté definido y cómo calculas la entrada (1,1)?` },
    { concepto: 'ecuaciones diferenciales separables', build: () => `Resuelve por separación de variables $\\frac{dy}{dx} = ${rnd(2, 5)}xy$ planteando primero la integral de cada lado.` }
  ]
};

const OFFLINE_HINT = '¿Qué dato te da el problema y qué te piden encontrar? Escríbelo antes de operar.';

export function generateOffline(input: GenerateInput): GeneratedExercise[] {
  const count = Math.max(1, Math.min(5, input.cantidad ?? 3));
  const out: GeneratedExercise[] = [];
  const base = input.base.replace(/\s+/g, ' ').trim();
  const hasNumbers = /\d/.test(base);
  const difs: Difficulty[] = ['facil', 'medio', 'reto'];
  for (let i = 0; i < count; i++) {
    const dificultad = input.dificultad ?? difs[Math.min(i, 2)];
    if (hasNumbers && base.length > 8 && base.length < 400 && !/\bsoluci[oó]n\b/i.test(base)) {
      const varied = base.replace(/(\d+)/g, (m) => {
        const n = parseInt(m, 10);
        if (!Number.isFinite(n) || m.length > 3) return m;
        const delta = rnd(1, 3) * (Math.random() < 0.5 ? -1 : 1);
        const next = Math.max(1, n + delta + i);
        return String(next);
      });
      out.push({
        enunciado: `Variante ${i + 1}: ${varied}`,
        concepto: input.tema || 'práctica similar',
        dificultad,
        pista_inicial: OFFLINE_HINT
      });
    } else {
      const t = pick(TEMPLATES[input.nivel]);
      out.push({ enunciado: t.build(), concepto: t.concepto, dificultad, pista_inicial: OFFLINE_HINT });
    }
  }
  return out;
}

export async function generateExercises(input: GenerateInput): Promise<GenerateOutput> {
  const offline = (attempts: ProviderAttempt[]): GenerateOutput => ({
    exercises: generateOffline(input),
    source: 'plantilla',
    attempts
  });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return offline([]);
  const body: TutorRequestBody = {
    action: 'generate',
    nivel: input.nivel,
    userText: '',
    history: [],
    hintLevel: 1,
    intentos: 0,
    imageDataUrl: input.imageDataUrl ?? null,
    userKeys: getStoredKeys(),
    generate: {
      nivel: input.nivel,
      tema: input.tema,
      base: input.base,
      cantidad: input.cantidad ?? 3,
      dificultad: input.dificultad
    }
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    if (!res.ok) return offline([]);
    const data = (await res.json()) as TutorApiResult;
    if (data.ok && data.exercises && data.exercises.length > 0) {
      return { exercises: data.exercises, source: 'ia', attempts: data.attempts ?? [] };
    }
    return offline(data.attempts ?? []);
  } catch {
    return offline([]);
  } finally {
    clearTimeout(timer);
  }
}
