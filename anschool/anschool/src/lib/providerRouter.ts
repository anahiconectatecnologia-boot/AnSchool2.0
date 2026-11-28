import type {
  AIProviderName,
  EducationLevel,
  ErrorCategory,
  TutorResponse,
  Visual3DConfig
} from '@/types/anschool';
import type {
  ProviderAttempt,
  ProviderKeyName,
  ProviderStatus,
  TestKeyResult,
  TutorApiResult,
  TutorRequestBody
} from '@/types/api';
import type { Difficulty, GeneratedExercise } from '@/types/notebook';
import { clamp } from '@/lib/textUtils';

interface ProviderConfig {
  name: ProviderKeyName;
  url: string;
  envKey: string;
  textModels: string[];
  visionModels: string[];
  jsonMode: boolean;
  maxTokens: number;
  extraBody?: Record<string, unknown>;
  extraHeaders?: Record<string, string>;
}

export const GEMINI_FREE_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite'
];

function envList(name: string, fallback: string[]): string[] {
  const raw = (process.env[name] ?? '').trim();
  if (!raw) return fallback;
  const list = raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return list.length > 0 ? list : fallback;
}

function geminiModels(): string[] {
  const raw = (process.env.GEMINI_MODELS ?? '').trim();
  if (!raw) return GEMINI_FREE_MODELS;
  const list = raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return list.length > 0 ? list : GEMINI_FREE_MODELS;
}

const GEMINI_CFG: ProviderConfig = {
  name: 'google-ai-studio',
  url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  envKey: 'GEMINI_API_KEY',
  textModels: GEMINI_FREE_MODELS,
  visionModels: GEMINI_FREE_MODELS,
  jsonMode: true,
  maxTokens: 3000,
  extraBody: { reasoning_effort: 'low' }
};

export const PROVIDER_RING: ProviderConfig[] = [
  GEMINI_CFG,
  {
    name: 'groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    envKey: 'GROQ_API_KEY',
    textModels: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
    visionModels: ['qwen/qwen3.8-27b'],
    jsonMode: true,
    maxTokens: 1100
  },
  {
    name: 'nvidia-nim',
    url: 'https://integrate.api.nvidia.com/v1/chat/completions',
    envKey: 'NVIDIA_NIM_API_KEY',
    textModels: ['meta/llama-3.3-70b-instruct', 'openai/gpt-oss-120b', 'google/gemma-4-31b-it'],
    visionModels: ['meta/llama-3.2-90b-vision-instruct', 'google/gemma-4-31b-it'],
    jsonMode: false,
    maxTokens: 1100
  },
  {
    name: 'openrouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    envKey: 'OPENROUTER_API_KEY',
    textModels: ['google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free'],
    visionModels: ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-26b-a4b-it:free', 'openrouter/free'],
    jsonMode: false,
    maxTokens: 1100,
    extraHeaders: { 'HTTP-Referer': 'http://localhost:3000', 'X-Title': 'Anschool' }
  }
];

function modelsFor(cfg: ProviderConfig, vision: boolean): string[] {
  if (cfg.name === 'google-ai-studio') return geminiModels();
  const prefix = cfg.envKey.replace(/_API_KEY$/, '');
  return vision
    ? envList(`${prefix}_VISION_MODELS`, cfg.visionModels)
    : envList(`${prefix}_MODELS`, cfg.textModels);
}

export const COOLDOWN_MS = 60_000;
export const TIMEOUT_MS = 8000;
const GLOBAL_DEADLINE_MS = 28_000;
const MAX_MODELS_PER_PROVIDER = 3;

interface RouterState {
  currentIndex: number;
  cooldowns: Record<string, number>;
}

const globalRef = globalThis as unknown as { __anschoolRouter?: RouterState };
if (!globalRef.__anschoolRouter) {
  globalRef.__anschoolRouter = { currentIndex: 0, cooldowns: {} };
}
const state: RouterState = globalRef.__anschoolRouter;

function readEnvKey(envKey: string): string {
  return (process.env[envKey] ?? '').trim();
}

function resolveKeys(userKeys?: Partial<Record<ProviderKeyName, string>>): Record<ProviderKeyName, string> {
  const result = {} as Record<ProviderKeyName, string>;
  for (const cfg of PROVIDER_RING) {
    const fromUser = (userKeys?.[cfg.name] ?? '').trim();
    result[cfg.name] = fromUser || readEnvKey(cfg.envKey);
  }
  return result;
}

export function getProviderStatus(): ProviderStatus[] {
  const now = Date.now();
  return PROVIDER_RING.map((cfg) => ({
    provider: cfg.name,
    configuredEnv: readEnvKey(cfg.envKey).length > 0,
    cooldownSeconds: Math.max(0, Math.ceil(((state.cooldowns[cfg.name] ?? 0) - now) / 1000))
  }));
}

const LEVEL_GUIDE: Record<EducationLevel, string> = {
  primaria:
    'Alumno de primaria (6 a 12 años). Usa palabras sencillas, ejemplos cotidianos (pizzas, canicas, barras de chocolate), frases cortas y un tono cálido. Temas: operaciones, fracciones, decimales, perímetros, áreas.',
  secundaria:
    'Alumno de secundaria (12 a 15 años). Vocabulario claro con términos formales introducidos con calma: proporcionalidad, ecuaciones lineales, expresiones algebraicas, geometría y estadística básica.',
  preparatoria:
    'Alumno de preparatoria (15 a 18 años). Usa terminología matemática formal: álgebra avanzada, funciones, trigonometría, geometría analítica y cálculo introductorio. Pide justificar cada paso.',
  universidad:
    'Estudiante universitario. Máximo rigor: cálculo multivariable, álgebra lineal, ecuaciones diferenciales y demostraciones formales. Exige justificaciones con teoremas, definiciones y notación precisa.'
};

const HINT_GUIDE: Record<1 | 2 | 3, string> = {
  1: 'NIVEL 1 · Pista conceptual: nombra la propiedad, regla o teorema involucrado SIN señalar el número, término o línea exacta.',
  2: 'NIVEL 2 · Pista focalizada: señala la línea o el término exacto donde ocurre la desviación y pregunta qué debería ocurrir ahí. No des el valor correcto.',
  3: 'NIVEL 3 · Andamiaje: divide ese paso en una micro-pregunta muy guiada (completar un solo coeficiente o elegir entre 2 o 3 opciones razonadas). Incluye obligatoriamente "micro_pregunta".'
};

function buildModeBlock(body: TutorRequestBody): string {
  const parts: string[] = [];
  if (body.mode === 'pizarra') {
    parts.push(
      'CONTEXTO · PIZARRA: la imagen es una pizarra dibujada a mano por el alumno (trazos de colores sobre fondo blanco). Haz reconocimiento de escritura a mano con cuidado: transcribe cada renglón en "transcripcion" respetando lo que el alumno realmente escribió (incluidos errores), localiza el PRIMER paso donde se rompe la lógica y guía solo sobre ese paso. Si la letra es ilegible en alguna parte, dilo con amabilidad y pide que la reescriba más grande.'
    );
  }
  if (body.mode === 'llamada') {
    parts.push(
      'CONTEXTO · VIDEOLLAMADA POR VOZ: tu mensaje se leerá en voz alta. "mensaje_socratico" debe sonar natural al hablar: máximo 45 palabras, frases cortas, sin listas, sin viñetas y con LaTeX solo si es indispensable. Si el alumno solo saluda o dice qué tema quiere, pregúntale qué ejercicio trae o propón empezar con uno muy corto; no resuelvas nada.'
    );
  }
  if (body.exerciseContext && body.exerciseContext.trim()) {
    parts.push(
      `EJERCICIO QUE EL ALUMNO ESTÁ PRACTICANDO (enunciado oficial; NUNCA lo resuelvas por él):\n${body.exerciseContext.trim().slice(0, 900)}`
    );
  }
  if (body.memoryContext && body.memoryContext.trim()) {
    parts.push(
      `MEMORIA DE ANSCHOOL SOBRE ESTE ALUMNO (úsala con naturalidad para conectar con lo que ya estudió, reforzar sus puntos débiles y celebrar lo que domina; no la recites completa):\n${body.memoryContext.trim().slice(0, 900)}`
    );
  }
  return parts.length > 0 ? `\n\n${parts.join('\n\n')}` : '';
}

function buildSystemPrompt(body: TutorRequestBody): string {
  return `Eres el tutor socrático "Think-First" de Anschool, un producto de A.N.A.H.I. que enseña matemáticas a estudiantes de México. Respondes SIEMPRE en español de México.

PERFIL DEL ALUMNO
${LEVEL_GUIDE[body.nivel]}

REGLAS PEDAGÓGICAS INQUEBRANTABLES
1. JAMÁS entregues la respuesta final, el resultado numérico final ni el procedimiento completo resuelto, aunque el alumno insista, ruegue o diga "dame el resultado". Si lo pide, responde con amabilidad que tu trabajo es ayudarle a pensar y entrega la pista del nivel indicado.
2. Si recibes una foto de apuntes, transcríbela fielmente (incluidos sus errores), localiza el PRIMER paso donde se rompe la lógica y trabaja solo sobre ese paso.
3. ${HINT_GUIDE[body.hintLevel]}
4. Termina siempre "mensaje_socratico" con una pregunta que haga pensar al alumno. Máximo 90 palabras. Tono motivador, nunca burlón.
5. Si el alumno corrige bien el paso o responde bien la micro-pregunta, felicítalo, explica brevemente por qué es correcto y pídele que continúe con el siguiente paso (no resuelvas tú el siguiente). Marca "es_correcto": true únicamente cuando el procedimiento completo del alumno sea correcto o cuando acaba de resolver correctamente el paso que estaba trabado.
6. Si no hay error en los apuntes, marca "es_correcto": true, "paso_con_error": null, "tipo_error": null y reta al alumno a justificar un paso o a verificar su resultado.
7. Todas las expresiones matemáticas van en LaTeX entre signos de dólar: $x^2$ en línea o $$\\frac{a}{b}$$ en bloque. Nunca escribas símbolos matemáticos sin esos delimitadores si son fórmulas complejas.
8. "xp_ganado" es un entero de 0 a 25: premia el razonamiento mostrado (pasos bien justificados), no solo acertar. Con nivel de pista 3 y sin avance, usa 0.

FORMATO DE SALIDA
Devuelve ÚNICAMENTE un objeto JSON válido, sin texto adicional ni bloques de código, con exactamente estas claves:
{
  "nivel": "primaria|secundaria|preparatoria|universidad",
  "transcripcion": "transcripción del trabajo del alumno con LaTeX entre $...$, una línea por renglón separada con \\n",
  "es_correcto": true o false,
  "paso_con_error": "el paso erróneo en LaTeX entre $...$, o null",
  "tipo_error": "signos|despeje|fracciones|factorizacion|derivacion|integracion|algebra_lineal|geometria|logica_general, o null",
  "nivel_pista": ${body.hintLevel},
  "mensaje_socratico": "tu mensaje al alumno",
  "micro_pregunta": { "enunciado": "...", "opciones": ["...", "..."], "respuesta_esperada_patron": "expresión regular que acepta la respuesta correcta" },
  "xp_ganado": 0,
  "visual_3d_config": { ... }
}
"micro_pregunta" solo se incluye con nivel de pista 3. "visual_3d_config" es opcional pero muy recomendado cuando una gráfica o figura ayude a ver el error; también cuando el alumno pida visualizar algo o cambie un parámetro (actualiza la escena actual).

ESCENAS 3D (visual_3d_config)
Estructura: { "sceneType": "...", "title": "texto corto", "formula": "LaTeX sin $", "parameters": { números }, "highlightErrorPoint": [x,y,z], "labelError": "texto corto" }
- "cartesian_plot": parameters.kind = 0 recta y=a·x+b (usa a, b y opcional level para dibujar la recta horizontal y=level); 1 parábola y=a·x²+b·x+c (a, b, c); 2 seno y=a·sin(b·x) (a, b); 3 superficie z=a·x²+b·y² (a, b); 4 cúbica y=a·x³+b·x²+c·x+d (a, b, c, d). Incluye range (mitad del dominio visible, por defecto 6). highlightErrorPoint=[x,y,0] marca el punto donde falló el alumno (en kind 3 usa [x,z,y]).
- "geometric_solid": parameters.kind = 0 cubo (side), 1 cilindro (radius, height), 2 esfera (radius), 3 cono (radius, height), 4 prisma rectangular (width, height, depth). highlightErrorPoint marca un vértice o punto del sólido.
- "vector_space": ax, ay, az (vector a), bx, by, bz (vector b), wx, wy, wz (vector del alumno u otro resultado), showPlane (1 dibuja el plano generado por a y b).
- "fraction_blocks": num1, den1, num2, den2 (dos fracciones) y wrongNum, wrongDen (la fracción errónea del alumno, opcional).
Si no aplica una escena, omite "visual_3d_config".${buildModeBlock(body)}`;
}

function buildUserText(body: TutorRequestBody): string {
  const lines: string[] = [];
  lines.push(`Nivel educativo: ${body.nivel}`);
  lines.push(`Nivel de pista a usar en este turno: ${body.hintLevel} (intentos fallidos previos en este paso: ${body.intentos})`);
  if (body.microResult && body.lastMicro) {
    lines.push(
      `Micro-pregunta anterior: "${body.lastMicro.enunciado}" (patrón correcto: ${body.lastMicro.respuesta_esperada_patron}). Evaluación automática de la respuesta del alumno: ${
        body.microResult === 'correct' ? 'CORRECTA' : 'INCORRECTA'
      }.`
    );
  }
  if (body.currentVisual) {
    lines.push(`Escena 3D actual: ${JSON.stringify(body.currentVisual)}`);
  }
  const text = body.userText.trim();
  if (body.imageDataUrl && !text) {
    lines.push('El alumno subió una foto de sus apuntes. Transcríbela, encuentra el primer paso erróneo y guíalo.');
  } else if (body.imageDataUrl) {
    lines.push(`El alumno subió una foto de sus apuntes y escribió: ${text}`);
  } else {
    lines.push(`Mensaje del alumno: ${text}`);
  }
  return lines.join('\n');
}

interface OpenAIContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
}

interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | OpenAIContentPart[];
}

function buildMessages(body: TutorRequestBody): OpenAIMessage[] {
  const messages: OpenAIMessage[] = [{ role: 'system', content: buildSystemPrompt(body) }];
  const history = (body.history ?? []).slice(-8);
  const merged: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const item of history) {
    const role = item.role === 'tutor' ? 'assistant' : 'user';
    const content = String(item.content ?? '').slice(0, 1500);
    if (!content) continue;
    if (merged.length === 0 && role === 'assistant') continue;
    const last = merged[merged.length - 1];
    if (last && last.role === role) {
      last.content += `\n${content}`;
    } else {
      merged.push({ role, content });
    }
  }
  while (merged.length > 0 && merged[merged.length - 1].role === 'user') {
    merged.pop();
  }
  for (const m of merged) messages.push({ role: m.role, content: m.content });
  const userText = buildUserText(body);
  if (body.imageDataUrl) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: body.imageDataUrl } }
      ]
    });
  } else {
    messages.push({ role: 'user', content: userText });
  }
  return messages;
}

class ProviderError extends Error {}

interface CallOptions {
  json: boolean;
  maxTokens?: number;
  vision: boolean;
}

async function callProvider(
  cfg: ProviderConfig,
  key: string,
  model: string,
  messages: OpenAIMessage[],
  options: CallOptions,
  timeoutMs: number = TIMEOUT_MS
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const buildPayload = (withExtra: boolean): Record<string, unknown> => {
      const payload: Record<string, unknown> = {
        model,
        messages,
        temperature: 0.4,
        max_tokens: options.maxTokens ?? cfg.maxTokens,
        stream: false,
        ...(withExtra ? cfg.extraBody ?? {} : {})
      };
      if (options.json && cfg.jsonMode) {
        payload.response_format = { type: 'json_object' };
      }
      return payload;
    };
    const send = (payload: Record<string, unknown>) =>
      fetch(cfg.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          ...(cfg.extraHeaders ?? {})
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
        cache: 'no-store'
      });
    let response = await send(buildPayload(true));
    if (response.status === 400 && (cfg.extraBody || (options.json && cfg.jsonMode))) {

      const plain = buildPayload(false);
      delete plain.response_format;
      response = await send(plain);
    }
    if (!response.ok) {
      throw new ProviderError(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new ProviderError('respuesta vacía');
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

function describeError(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'AbortError') return `timeout mayor a ${TIMEOUT_MS}ms`;
    return err.message.slice(0, 120);
  }
  return 'error desconocido';
}

const LATEX_WORDS_WITH_JSON_LETTER = new Set([
  'frac', 'dfrac', 'tfrac', 'times', 'theta', 'text', 'textbf', 'tan', 'to', 'top', 'tau',
  'triangle', 'therefore', 'tilde', 'beta', 'bar', 'binom', 'begin', 'boldsymbol', 'bigl',
  'bigr', 'big', 'bmatrix', 'bullet', 'bot', 'right', 'rho', 'rightarrow', 'rangle', 'rceil',
  'rfloor', 'rbrace', 'neq', 'nabla', 'neg', 'notin', 'not', 'nu', 'ne', 'ni', 'nsubseteq',
  'forall', 'phi', 'frown', 'flat'
]);

function repairLatexEscapes(text: string): string {
  return text.replace(/\\(u[0-9a-fA-F]{4}|[A-Za-z]+|[\s\S])/g, (full, group: string) => {
    if (group === '\\' || group === '"' || group === '/') return full;
    if (/^u[0-9a-fA-F]{4}$/.test(group)) return full;
    if (/^[A-Za-z]+$/.test(group)) {
      const first = group[0];
      const jsonLetter = 'nrtbf'.includes(first);
      if (!jsonLetter) return `\\\\${group}`;
      if (group.length === 1) return full;
      if (LATEX_WORDS_WITH_JSON_LETTER.has(group)) return `\\\\${group}`;
      return full;
    }
    return `\\\\${group}`;
  });
}

function extractJson(raw: string): unknown {
  let text = raw.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fence) text = fence[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new ProviderError('JSON no encontrado');
  const slice = text.slice(start, end + 1);
  try {
    return JSON.parse(repairLatexEscapes(slice));
  } catch {
    try {
      return JSON.parse(slice);
    } catch {
      throw new ProviderError('JSON inválido');
    }
  }
}

const LEVELS: EducationLevel[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];
const CATEGORIES: ErrorCategory[] = [
  'signos', 'despeje', 'fracciones', 'factorizacion', 'derivacion', 'integracion',
  'algebra_lineal', 'geometria', 'logica_general'
];
const SCENES: Visual3DConfig['sceneType'][] = [
  'cartesian_plot', 'geometric_solid', 'vector_space', 'fraction_blocks'
];

const LEAK_PATTERN =
  /(la respuesta (final )?(correcta )?es|el resultado (final )?(correcto )?es|la soluci[oó]n (final )?(correcta )?es|por lo tanto,?\s*\$?x\s*=\s*-?\d)/i;

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function sanitizeVisual(value: unknown): Visual3DConfig | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  const sceneType = v.sceneType as Visual3DConfig['sceneType'];
  if (!SCENES.includes(sceneType)) return undefined;
  const parameters: Record<string, number> = {};
  if (v.parameters && typeof v.parameters === 'object') {
    for (const [k, raw] of Object.entries(v.parameters as Record<string, unknown>)) {
      const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? parseFloat(raw) : NaN;
      if (Number.isFinite(n)) parameters[k] = clamp(n, -1000, 1000);
    }
  }
  const config: Visual3DConfig = {
    sceneType,
    title: asString(v.title) ?? 'Modelo 3D',
    parameters
  };
  const formula = asString(v.formula);
  if (formula) config.formula = formula.replace(/\$/g, '');
  if (Array.isArray(v.highlightErrorPoint) && v.highlightErrorPoint.length >= 2) {
    const nums = v.highlightErrorPoint.slice(0, 3).map((n) => Number(n));
    while (nums.length < 3) nums.push(0);
    if (nums.every((n) => Number.isFinite(n))) {
      config.highlightErrorPoint = [nums[0], nums[1], nums[2]];
    }
  }
  const label = asString(v.labelError);
  if (label) config.labelError = label;
  return config;
}

function sanitizeResponse(
  data: unknown,
  body: TutorRequestBody,
  provider: AIProviderName
): TutorResponse {
  if (!data || typeof data !== 'object') throw new ProviderError('estructura inválida');
  const d = data as Record<string, unknown>;
  const message = asString(d.mensaje_socratico);
  if (!message) throw new ProviderError('sin mensaje socrático');
  const esCorrecto = d.es_correcto === true;
  if (!esCorrecto && LEAK_PATTERN.test(message)) {
    throw new ProviderError('reveló la respuesta final');
  }
  const tipo = CATEGORIES.includes(d.tipo_error as ErrorCategory) ? (d.tipo_error as ErrorCategory) : null;
  const xpRaw = typeof d.xp_ganado === 'number' ? d.xp_ganado : parseFloat(String(d.xp_ganado ?? '0'));
  const response: TutorResponse = {
    nivel: LEVELS.includes(d.nivel as EducationLevel) ? (d.nivel as EducationLevel) : body.nivel,
    transcripcion: typeof d.transcripcion === 'string' ? d.transcripcion : '',
    es_correcto: esCorrecto,
    paso_con_error: esCorrecto ? null : asString(d.paso_con_error),
    tipo_error: esCorrecto ? null : tipo,
    nivel_pista: body.hintLevel,
    mensaje_socratico: message,
    xp_ganado: Number.isFinite(xpRaw) ? Math.round(clamp(xpRaw, 0, 25)) : 0,
    provider_used: provider
  };
  if (body.hintLevel === 3 && d.micro_pregunta && typeof d.micro_pregunta === 'object') {
    const mp = d.micro_pregunta as Record<string, unknown>;
    const enunciado = asString(mp.enunciado);
    const patron = asString(mp.respuesta_esperada_patron);
    if (enunciado && patron) {
      let validPattern = patron;
      try {
        new RegExp(patron, 'i');
      } catch {
        validPattern = patron.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }
      const opciones = Array.isArray(mp.opciones)
        ? mp.opciones.filter((o): o is string => typeof o === 'string').slice(0, 4)
        : undefined;
      response.micro_pregunta = {
        enunciado,
        respuesta_esperada_patron: validPattern,
        ...(opciones && opciones.length >= 2 ? { opciones } : {})
      };
    }
  }
  const visual = sanitizeVisual(d.visual_3d_config);
  if (visual) response.visual_3d_config = visual;
  return response;
}

interface RingOptions<T> {
  userKeys?: Partial<Record<ProviderKeyName, string>>;
  messages: OpenAIMessage[];
  vision: boolean;
  maxTokens?: number;
  simulateFailNext?: boolean;
  parse: (raw: string, provider: ProviderKeyName, model: string) => T;
}

interface RingResult<T> {
  ok: boolean;
  value?: T;
  attempts: ProviderAttempt[];
  configured: ProviderKeyName[];
}

function modelCooldownKey(provider: ProviderKeyName, model: string): string {
  return `${provider}:${model}`;
}

async function runRing<T>(opts: RingOptions<T>): Promise<RingResult<T>> {
  const keys = resolveKeys(opts.userKeys);
  const configured = PROVIDER_RING.filter((p) => keys[p.name]).map((p) => p.name);
  const attempts: ProviderAttempt[] = [];
  const ringSize = PROVIDER_RING.length;
  const startIndex = state.currentIndex % ringSize;
  const startedAt = Date.now();
  const allCooling =
    configured.length > 0 && configured.every((name) => (state.cooldowns[name] ?? 0) > startedAt);
  let pendingSimulation = Boolean(opts.simulateFailNext);

  for (let offset = 0; offset < ringSize; offset++) {
    const idx = (startIndex + offset) % ringSize;
    const cfg = PROVIDER_RING[idx];
    const key = keys[cfg.name];
    if (!key) {
      attempts.push({ provider: cfg.name, status: 'skipped', reason: 'sin API key' });
      continue;
    }
    const cooldownLeft = (state.cooldowns[cfg.name] ?? 0) - Date.now();
    if (cooldownLeft > 0 && !allCooling) {
      attempts.push({
        provider: cfg.name,
        status: 'skipped',
        reason: `en cooldown ${Math.ceil(cooldownLeft / 1000)}s`
      });
      continue;
    }
    if (pendingSimulation) {
      pendingSimulation = false;
      state.cooldowns[cfg.name] = Date.now() + COOLDOWN_MS;
      attempts.push({ provider: cfg.name, status: 'error', reason: 'fallo simulado (demo)', ms: 0 });
      continue;
    }

    const allModels = modelsFor(cfg, opts.vision);
    const ready = allModels.filter(
      (m) => (state.cooldowns[modelCooldownKey(cfg.name, m)] ?? 0) <= Date.now()
    );
    const candidates = (ready.length > 0 ? ready : allCooling ? allModels : []).slice(
      0,
      MAX_MODELS_PER_PROVIDER
    );
    if (candidates.length === 0) {
      attempts.push({ provider: cfg.name, status: 'skipped', reason: 'todos sus modelos en cooldown' });
      continue;
    }

    let providerDone = false;
    for (const model of candidates) {
      const remaining = GLOBAL_DEADLINE_MS - (Date.now() - startedAt);
      if (remaining < 1500) break;
      const t0 = Date.now();
      try {
        const raw = await callProvider(
          cfg,
          key,
          model,
          opts.messages,
          { json: true, vision: opts.vision, maxTokens: opts.maxTokens },
          Math.min(TIMEOUT_MS, remaining)
        );
        const value = opts.parse(raw, cfg.name, model);
        attempts.push({ provider: cfg.name, status: 'ok', ms: Date.now() - t0, model });
        state.currentIndex = (idx + 1) % ringSize;
        return { ok: true, value, attempts, configured };
      } catch (err) {
        state.cooldowns[modelCooldownKey(cfg.name, model)] = Date.now() + COOLDOWN_MS;
        attempts.push({
          provider: cfg.name,
          status: 'error',
          reason: describeError(err),
          ms: Date.now() - t0,
          model
        });
        providerDone = true;
      }
    }
    if (providerDone) {
      state.cooldowns[cfg.name] = Date.now() + COOLDOWN_MS;
    }
    if (GLOBAL_DEADLINE_MS - (Date.now() - startedAt) < 1500) break;
  }
  return { ok: false, attempts, configured };
}

export async function routeTutor(body: TutorRequestBody): Promise<TutorApiResult> {
  const ring = await runRing<TutorResponse>({
    userKeys: body.userKeys,
    messages: buildMessages(body),
    vision: Boolean(body.imageDataUrl),
    simulateFailNext: body.simulateFailNext,
    parse: (raw, provider, model) => {
      const response = sanitizeResponse(extractJson(raw), body, provider);
      response.model_used = model;
      return response;
    }
  });
  if (ring.ok && ring.value) {
    return { ok: true, response: ring.value, attempts: ring.attempts, configured: ring.configured };
  }
  return { ok: false, attempts: ring.attempts, configured: ring.configured, error: 'Ningún proveedor respondió' };
}

const DIFFICULTIES: Difficulty[] = ['facil', 'medio', 'reto'];

function sanitizeExercises(data: unknown, wanted: number, fallback: Difficulty): GeneratedExercise[] {
  if (!data || typeof data !== 'object') throw new ProviderError('estructura inválida');
  const list = (data as Record<string, unknown>).ejercicios;
  if (!Array.isArray(list)) throw new ProviderError('sin ejercicios');
  const result: GeneratedExercise[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    const enunciado = asString(e.enunciado);
    if (!enunciado) continue;
    if (/(soluci[oó]n|resultado|respuesta)\s*(final)?\s*[:=]/i.test(enunciado)) continue;
    const dificultad = DIFFICULTIES.includes(e.dificultad as Difficulty)
      ? (e.dificultad as Difficulty)
      : fallback;
    result.push({
      enunciado: enunciado.slice(0, 600),
      concepto: (asString(e.concepto) ?? 'práctica general').slice(0, 90),
      dificultad,
      pista_inicial: (asString(e.pista_inicial) ?? '').slice(0, 300)
    });
  }
  if (result.length === 0) throw new ProviderError('ejercicios vacíos');
  return result.slice(0, wanted);
}

function buildGenerateMessages(body: TutorRequestBody): OpenAIMessage[] {
  const req = body.generate;
  const nivel = req?.nivel ?? body.nivel;
  const cantidad = clamp(Math.round(req?.cantidad ?? 3), 1, 5);
  const system = `Eres el generador de práctica de Anschool, un producto de A.N.A.H.I. que enseña matemáticas a estudiantes de México. Respondes en español de México.

PERFIL DEL ALUMNO
${LEVEL_GUIDE[nivel]}

TAREA
Crea ${cantidad} ejercicios NUEVOS y PARECIDOS al material base (mismo concepto y mismo tipo de procedimiento, pero con números, contexto o forma distintos). Ordénalos de menor a mayor dificultad.

REGLAS INQUEBRANTABLES
1. Solo escribe ENUNCIADOS. JAMÁS incluyas la solución, el resultado, los pasos resueltos ni la respuesta, ni dentro del enunciado ni en la pista.
2. "pista_inicial" es una pregunta orientadora corta que invita a empezar (por ejemplo "¿Qué operación necesitas hacer primero y por qué?"), sin revelar el resultado.
3. Los ejercicios deben tener una única respuesta bien definida y ser resolubles a mano.
4. Las expresiones matemáticas van en LaTeX entre signos de dólar: $\\frac{a}{b}$.
5. "dificultad" es "facil", "medio" o "reto".

FORMATO DE SALIDA
Devuelve ÚNICAMENTE un objeto JSON válido, sin texto extra ni bloques de código:
{ "ejercicios": [ { "enunciado": "...", "concepto": "procedimiento que se practica, en pocas palabras", "dificultad": "facil|medio|reto", "pista_inicial": "..." } ] }`;
  const lines = [
    `Tema del cuaderno: ${req?.tema ?? 'matemáticas'}`,
    `Nivel: ${nivel}`,
    req?.dificultad ? `Dificultad preferida: ${req.dificultad}` : 'Dificultad: progresiva',
    body.imageDataUrl
      ? `Material base: la imagen adjunta (apuntes o ejercicio del alumno). ${req?.base ? `Texto extra: ${req.base}` : ''}`
      : `Material base:\n${(req?.base ?? '').slice(0, 1800) || 'Genera práctica típica de este tema.'}`
  ];
  const text = lines.join('\n');
  if (body.imageDataUrl) {
    return [
      { role: 'system', content: system },
      {
        role: 'user',
        content: [
          { type: 'text', text },
          { type: 'image_url', image_url: { url: body.imageDataUrl } }
        ]
      }
    ];
  }
  return [
    { role: 'system', content: system },
    { role: 'user', content: text }
  ];
}

export async function routeGenerate(body: TutorRequestBody): Promise<TutorApiResult> {
  const wanted = clamp(Math.round(body.generate?.cantidad ?? 3), 1, 5);
  const fallback = body.generate?.dificultad ?? 'medio';
  const ring = await runRing<GeneratedExercise[]>({
    userKeys: body.userKeys,
    messages: buildGenerateMessages(body),
    vision: Boolean(body.imageDataUrl),
    maxTokens: 1800,
    parse: (raw) => sanitizeExercises(extractJson(raw), wanted, fallback)
  });
  if (ring.ok && ring.value) {
    return { ok: true, exercises: ring.value, attempts: ring.attempts, configured: ring.configured };
  }
  return { ok: false, attempts: ring.attempts, configured: ring.configured, error: 'Ningún proveedor respondió' };
}

export async function testProviderKey(
  name: ProviderKeyName,
  userKey?: string
): Promise<TestKeyResult> {
  const cfg = PROVIDER_RING.find((p) => p.name === name);
  if (!cfg) return { ok: false, ms: 0, reason: 'proveedor desconocido' };
  const key = (userKey ?? '').trim() || readEnvKey(cfg.envKey);
  if (!key) return { ok: false, ms: 0, reason: 'sin API key' };
  const t0 = Date.now();
  let lastReason = 'sin respuesta';
  for (const model of modelsFor(cfg, false).slice(0, 5)) {
    try {
      const content = await callProvider(
        cfg,
        key,
        model,
        [{ role: 'user', content: 'Responde solamente con la palabra OK.' }],
        { json: false, maxTokens: cfg.name === 'google-ai-studio' ? 512 : 20, vision: false }
      );
      if (state.cooldowns[name]) delete state.cooldowns[name];
      delete state.cooldowns[modelCooldownKey(name, model)];
      return { ok: content.length > 0, ms: Date.now() - t0, model };
    } catch (err) {
      lastReason = `${model}: ${describeError(err)}`;
    }
  }
  return { ok: false, ms: Date.now() - t0, reason: lastReason };
}

export type QuizKind = 'lightning' | 'concepts' | 'detective' | 'patterns';

export interface QuizItem {
  prompt: string;
  detail?: string[];
  options: string[];
  answer: number;
  hints: [string, string, string];
}

export interface QuizRequest {
  tema: string;
  nivel: EducationLevel;
  kind: QuizKind;
  cantidad: number;
  userKeys?: Partial<Record<ProviderKeyName, string>>;
}

export interface QuizResult {
  ok: boolean;
  questions?: QuizItem[];
  attempts: ProviderAttempt[];
  configured: ProviderKeyName[];
  error?: string;
}

const QUIZ_KIND_RULES: Record<QuizKind, string> = {
  lightning:
    'Problemas cortos que se resuelven en menos de un minuto con cálculo o procedimiento sobre el tema. Cada uno con UNA respuesta numérica o simbólica corta.',
  concepts:
    'Preguntas conceptuales (definiciones, propiedades, cuándo aplicar un método) sobre el tema, con una sola opción verdadera.',
  patterns:
    'Preguntas de "descubre la regla": una secuencia, tabla o patrón relacionado con el tema y se pide el siguiente valor o el elemento que falta.',
  detective:
    'Una solución resuelta paso a paso con EXACTAMENTE un paso incorrecto. Se pide encontrar ese paso.'
};

function buildQuizMessages(req: QuizRequest): OpenAIMessage[] {
  const detective = req.kind === 'detective';
  const format = detective
    ? '{"preguntas":[{"enunciado":"Encuentra el paso con error","pasos":["paso 1","paso 2","paso 3","paso 4"],"paso_erroneo":2,"pistas":["pista suave","pista media","pista fuerte"]}]}'
    : '{"preguntas":[{"enunciado":"...","opciones":["A","B","C","D"],"correcta":0,"pistas":["pista suave","pista media","pista fuerte"]}]}';
  const system = [
    'Eres un generador de retos de matemáticas para estudiantes.',
    `Nivel educativo: ${req.nivel}. Tema: ${req.tema}.`,
    QUIZ_KIND_RULES[req.kind],
    `Genera exactamente ${req.cantidad} preguntas distintas, correctas y adecuadas al nivel.`,
    'Usa texto plano con símbolos unicode (², √, ×, ÷, π, ≤). Sin LaTeX, sin markdown.',
    detective
      ? 'Entre 3 y 5 pasos. Solo un paso tiene el error y los demás son correctos. paso_erroneo empieza en 1.'
      : 'Exactamente 4 opciones distintas, solo una correcta. "correcta" es el índice (0 a 3). Reparte la posición correcta.',
    'Las 3 pistas orientan de menos a más, pero NUNCA contienen la respuesta ni el resultado final.',
    `Responde SOLO con JSON válido con este formato: ${format}`
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: `Tema: ${req.tema}. Cantidad: ${req.cantidad}.` }
  ];
}

function cleanText(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function sanitizeQuiz(data: unknown, kind: QuizKind, wanted: number): QuizItem[] {
  const list = (data as { preguntas?: unknown })?.preguntas;
  if (!Array.isArray(list)) throw new ProviderError('formato inválido');
  const out: QuizItem[] = [];
  const generic: [string, string, string] = [
    'Relee el enunciado e identifica qué te piden.',
    'Piensa qué definición o método del tema se aplica.',
    'Aplica el método paso a paso y compara con las opciones.'
  ];
  for (const raw of list) {
    const r = raw as Record<string, unknown>;
    const prompt = cleanText(r.enunciado, 280);
    if (!prompt) continue;
    const hintsRaw = Array.isArray(r.pistas) ? r.pistas.map((h) => cleanText(h, 200)).filter(Boolean) : [];
    let options: string[] = [];
    let answer = -1;
    let detail: string[] | undefined;
    if (kind === 'detective') {
      const pasos = Array.isArray(r.pasos) ? r.pasos.map((p) => cleanText(p, 160)).filter(Boolean) : [];
      const bad = Number(r.paso_erroneo);
      if (pasos.length < 3 || pasos.length > 6 || !Number.isInteger(bad) || bad < 1 || bad > pasos.length) continue;
      detail = pasos;
      options = pasos.map((_, i) => `Paso ${i + 1}`);
      answer = bad - 1;
    } else {
      options = Array.isArray(r.opciones) ? r.opciones.map((o) => cleanText(o, 90)).filter(Boolean) : [];
      answer = Number(r.correcta);
      if (options.length < 3 || options.length > 4 || new Set(options).size !== options.length) continue;
      if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) continue;
    }
    const correctText = options[answer];
    const hints = [0, 1, 2].map((i) => {
      const h = hintsRaw[i] ?? generic[i];
      return kind !== 'detective' && correctText.length > 1 && h.includes(correctText) ? generic[i] : h;
    }) as [string, string, string];
    out.push({ prompt, detail, options, answer, hints });
    if (out.length >= wanted) break;
  }
  if (out.length < Math.min(3, wanted)) throw new ProviderError('muy pocas preguntas válidas');
  return out;
}

export async function routeQuiz(req: QuizRequest): Promise<QuizResult> {
  const wanted = clamp(Math.round(req.cantidad), 3, 10);
  const ring = await runRing<QuizItem[]>({
    userKeys: req.userKeys,
    messages: buildQuizMessages({ ...req, cantidad: wanted }),
    vision: false,
    maxTokens: 2600,
    parse: (raw) => sanitizeQuiz(extractJson(raw), req.kind, wanted)
  });
  if (ring.ok && ring.value) {
    return { ok: true, questions: ring.value, attempts: ring.attempts, configured: ring.configured };
  }
  return { ok: false, attempts: ring.attempts, configured: ring.configured, error: 'Ningún proveedor respondió' };
}
