import type { EducationLevel, ErrorCategory, TutorResponse } from '@/types/anschool';
import type {
  ActivityEvent,
  ActivitySource,
  ErrorOperation,
  GeneratedExercise,
  MemorySummary,
  Notebook,
  NotebookEntry,
  PracticeExercise,
  TopicMemory
} from '@/types/notebook';
import { dateKey, dbAdd, dbDelete, dbGet, dbGetAll, dbPut } from '@/lib/db';
import { uid } from '@/lib/textUtils';

const DAY_MS = 86_400_000;

export const OP_LABEL: Record<ErrorCategory, string> = {
  signos: 'signos',
  despeje: 'despejes',
  fracciones: 'fracciones',
  factorizacion: 'factorización',
  derivacion: 'derivadas',
  integracion: 'integrales',
  algebra_lineal: 'álgebra lineal',
  geometria: 'geometría',
  logica_general: 'razonamiento general'
};

export const TOPIC_SUGGESTIONS: Record<EducationLevel, Array<{ titulo: string; emoji: string }>> = {
  primaria: [
    { titulo: 'Fracciones', emoji: '🍕' },
    { titulo: 'Decimales', emoji: '🔢' },
    { titulo: 'Perímetro y área', emoji: '📏' },
    { titulo: 'Multiplicación y división', emoji: '✖️' }
  ],
  secundaria: [
    { titulo: 'Ecuaciones lineales', emoji: '📐' },
    { titulo: 'Proporcionalidad', emoji: '⚖️' },
    { titulo: 'Expresiones algebraicas', emoji: '🔤' },
    { titulo: 'Estadística básica', emoji: '📊' }
  ],
  preparatoria: [
    { titulo: 'Funciones', emoji: '📈' },
    { titulo: 'Trigonometría', emoji: '📐' },
    { titulo: 'Derivadas', emoji: '🧮' },
    { titulo: 'Geometría analítica', emoji: '🧭' }
  ],
  universidad: [
    { titulo: 'Cálculo multivariable', emoji: '🌐' },
    { titulo: 'Álgebra lineal', emoji: '🧊' },
    { titulo: 'Ecuaciones diferenciales', emoji: '🌊' },
    { titulo: 'Demostraciones', emoji: '🏛️' }
  ]
};

export async function listNotebooks(): Promise<Notebook[]> {
  const all = await dbGetAll<Notebook>('notebooks');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNotebook(id: string): Promise<Notebook | undefined> {
  return dbGet<Notebook>('notebooks', id);
}

export async function createNotebook(input: {
  titulo: string;
  nivel: EducationLevel;
  emoji?: string;
}): Promise<Notebook> {
  const now = Date.now();
  const notebook: Notebook = {
    id: uid('nb'),
    titulo: input.titulo.trim().slice(0, 60) || 'Mi cuaderno',
    tema: input.titulo.trim().slice(0, 60) || 'matemáticas',
    nivel: input.nivel,
    emoji: input.emoji ?? '📓',
    createdAt: now,
    updatedAt: now
  };
  await dbPut('notebooks', notebook);
  return notebook;
}

async function touchNotebook(id: string): Promise<void> {
  const nb = await getNotebook(id);
  if (nb) await dbPut('notebooks', { ...nb, updatedAt: Date.now() });
}

export async function deleteNotebook(id: string): Promise<void> {
  const [entries, exercises] = await Promise.all([listEntries(id), listExercises(id)]);
  await Promise.all([
    ...entries.map((e) => dbDelete('entries', e.id)),
    ...exercises.map((e) => dbDelete('practice', e.id)),
    dbDelete('notebooks', id)
  ]);
}

export async function listEntries(notebookId: string): Promise<NotebookEntry[]> {
  const all = await dbGetAll<NotebookEntry>('entries');
  return all.filter((e) => e.notebookId === notebookId).sort((a, b) => b.createdAt - a.createdAt);
}

export async function addEntry(
  input: Omit<NotebookEntry, 'id' | 'createdAt'>
): Promise<NotebookEntry> {
  const entry: NotebookEntry = { ...input, id: uid('en'), createdAt: Date.now() };
  await dbPut('entries', entry);
  await touchNotebook(input.notebookId);
  return entry;
}

export async function deleteEntry(id: string): Promise<void> {
  await dbDelete('entries', id);
}

export async function listExercises(notebookId?: string): Promise<PracticeExercise[]> {
  const all = await dbGetAll<PracticeExercise>('practice');
  const list = notebookId ? all.filter((e) => e.notebookId === notebookId) : all;
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getExercise(id: string): Promise<PracticeExercise | undefined> {
  return dbGet<PracticeExercise>('practice', id);
}

export async function saveExercise(exercise: PracticeExercise): Promise<void> {
  await dbPut('practice', exercise);
}

export async function deleteExercise(id: string): Promise<void> {
  await dbDelete('practice', id);
}

export async function addExercises(
  notebookId: string,
  list: GeneratedExercise[],
  origen: PracticeExercise['origen'],
  creadoDe?: string
): Promise<PracticeExercise[]> {
  const now = Date.now();
  const created: PracticeExercise[] = list.map((g, i) => ({
    id: uid('ex'),
    notebookId,
    enunciado: g.enunciado,
    concepto: g.concepto,
    dificultad: g.dificultad,
    pistaInicial: g.pista_inicial || undefined,
    origen,
    status: 'nuevo',
    intentos: 0,
    errores: {},
    pasosRazonados: 0,
    creadoDe,
    createdAt: now + i,
    updatedAt: now + i
  }));
  await Promise.all(created.map((e) => dbPut('practice', e)));
  await touchNotebook(notebookId);
  return created;
}

export async function logActivity(event: Omit<ActivityEvent, 'id' | 'ts'> & { ts?: number }): Promise<void> {
  await dbAdd('activity', { ...event, ts: event.ts ?? Date.now() });
}

export async function recordTutorResult(input: {
  source: ActivitySource;
  nivel: EducationLevel;
  response: TutorResponse;
  newEpisode: boolean;
  exerciseId?: string | null;
  notebookId?: string | null;
  tema?: string;
}): Promise<void> {
  const { response } = input;
  await logActivity({
    source: input.source,
    notebookId: input.notebookId ?? undefined,
    exerciseId: input.exerciseId ?? undefined,
    tema: input.tema,
    esCorrecto: response.es_correcto,
    tipoError: response.tipo_error,
    nivel: input.nivel
  });
  if (!input.exerciseId) return;
  const ex = await getExercise(input.exerciseId);
  if (!ex) return;
  const errores = { ...ex.errores };
  if (!response.es_correcto && response.tipo_error && input.newEpisode) {
    errores[response.tipo_error] = (errores[response.tipo_error] ?? 0) + 1;
  }
  const solved = response.es_correcto;
  await saveExercise({
    ...ex,
    errores,
    intentos: ex.intentos + 1,
    pasosRazonados: ex.pasosRazonados + (response.xp_ganado > 0 ? 1 : 0),
    status: solved ? 'dominado' : 'en_progreso',
    solvedAt: solved ? Date.now() : ex.solvedAt,
    updatedAt: Date.now()
  });
  await touchNotebook(ex.notebookId);
  if (solved && !ex.solvedAt) {

    void import('@/modules/challenge-zone/anschoolBridge')
      .then((m) => m.onLessonCompletedAwardPoints(undefined, String(ex.dificultad ?? 'medio')))
      .catch(() => undefined);
  }
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function uniq(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const key = item.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item.trim());
  }
  return out;
}

export function buildMemory(
  notebooks: Notebook[],
  entries: NotebookEntry[],
  practice: PracticeExercise[],
  activity: ActivityEvent[],
  now: number = Date.now()
): MemorySummary {
  const topics: TopicMemory[] = notebooks.map((nb) => {
    const ex = practice.filter((p) => p.notebookId === nb.id);
    const acts = activity.filter((a) => a.notebookId === nb.id);
    const ens = entries.filter((e) => e.notebookId === nb.id);
    const stamps: number[] = [
      ...acts.map((a) => a.ts),
      ...ens.map((e) => e.createdAt),
      ...ex.filter((e) => e.intentos > 0).map((e) => e.updatedAt)
    ];
    const days = new Set(stamps.map((t) => dateKey(new Date(t))));
    const errors: Partial<Record<ErrorCategory, number>> = {};
    for (const e of ex) {
      for (const [cat, n] of Object.entries(e.errores) as Array<[ErrorCategory, number]>) {
        errors[cat] = (errors[cat] ?? 0) + n;
      }
    }
    const errorEntries = Object.entries(errors) as Array<[ErrorCategory, number]>;
    errorEntries.sort((a, b) => b[1] - a[1]);
    const totalErrors = errorEntries.reduce((sum, [, n]) => sum + n, 0);
    const solved = ex.filter((e) => e.status === 'dominado').length;
    const ratio = ex.length > 0 ? solved / ex.length : 0;
    let status: TopicMemory['status'] = 'nuevo';
    if (ex.length > 0 && ratio >= 0.7 && solved >= 2) status = 'domina';
    else if (totalErrors >= 2 && ratio < 0.7) status = 'refuerza';
    else if (solved > 0 || stamps.length > 0) status = 'avanzando';
    return {
      notebookId: nb.id,
      titulo: nb.titulo,
      emoji: nb.emoji,
      nivel: nb.nivel,
      lastStudied: stamps.length > 0 ? Math.max(...stamps) : nb.updatedAt,
      daysStudied: days.size,
      exercisesTotal: ex.length,
      exercisesSolved: solved,
      errors,
      topError: errorEntries.length > 0 ? errorEntries[0][0] : null,
      mastery: Math.round(ratio * 100),
      status
    };
  });

  const allStamps = [
    ...activity.map((a) => a.ts),
    ...entries.map((e) => e.createdAt),
    ...practice.filter((p) => p.intentos > 0).map((p) => p.updatedAt)
  ];
  const lastActiveTs = allStamps.length > 0 ? Math.max(...allStamps) : 0;
  const daysAway = lastActiveTs ? Math.max(0, Math.round((startOfDay(now) - startOfDay(lastActiveTs)) / DAY_MS)) : 0;

  const opMap = new Map<string, ErrorOperation>();
  for (const e of practice) {
    const nb = notebooks.find((n) => n.id === e.notebookId);
    for (const [cat, n] of Object.entries(e.errores) as Array<[ErrorCategory, number]>) {
      const key = `${e.notebookId}:${cat}`;
      const prev = opMap.get(key);
      if (prev) prev.count += n;
      else opMap.set(key, { categoria: cat, count: n, ejemplo: e.enunciado, notebookTitulo: nb?.titulo ?? 'Cuaderno' });
    }
  }
  const errorOps = [...opMap.values()].sort((a, b) => b.count - a.count).slice(0, 5);

  const solvedList = practice
    .filter((p) => p.status === 'dominado')
    .sort((a, b) => (b.solvedAt ?? 0) - (a.solvedAt ?? 0));
  const mastered = uniq(solvedList.map((p) => p.concepto)).slice(0, 8);
  const pending = practice.filter(
    (p) => p.status !== 'dominado' && (p.intentos > 0 || Object.keys(p.errores).length > 0)
  );
  const toReinforce = uniq([
    ...pending.map((p) => p.concepto),
    ...topics.filter((t) => t.status === 'refuerza').map((t) => t.titulo)
  ]).slice(0, 6);

  return {
    hasData: notebooks.length > 0 || activity.length > 0,
    lastActiveTs,
    daysAway,
    topics: topics.sort((a, b) => b.lastStudied - a.lastStudied),
    solved: solvedList.slice(0, 6),
    errorOps,
    mastered,
    toReinforce,
    totalSolved: solvedList.length,
    totalExercises: practice.length
  };
}

export async function loadMemory(): Promise<MemorySummary> {
  const [notebooks, entries, practice, activity] = await Promise.all([
    dbGetAll<Notebook>('notebooks'),
    dbGetAll<NotebookEntry>('entries'),
    dbGetAll<PracticeExercise>('practice'),
    dbGetAll<ActivityEvent>('activity')
  ]);
  return buildMemory(notebooks, entries, practice, activity);
}

export function whenLabel(daysAway: number): string {
  if (daysAway <= 0) return 'hoy';
  if (daysAway === 1) return 'ayer';
  return `hace ${daysAway} días`;
}

export function memoryToPrompt(m: MemorySummary | null): string {
  if (!m || !m.hasData) return '';
  const parts: string[] = [];
  if (m.lastActiveTs) parts.push(`Última actividad: ${whenLabel(m.daysAway)}.`);
  const studied = m.topics
    .filter((t) => t.daysStudied > 0 || t.exercisesTotal > 0)
    .slice(0, 4)
    .map((t) => `${t.titulo} (${t.exercisesSolved}/${t.exercisesTotal} resueltos, ${t.status})`);
  if (studied.length) parts.push(`Temas estudiados: ${studied.join('; ')}.`);
  if (m.errorOps.length) {
    parts.push(
      `Errores frecuentes: ${m.errorOps.map((o) => `${OP_LABEL[o.categoria]} en ${o.notebookTitulo} (${o.count})`).join('; ')}.`
    );
  }
  if (m.mastered.length) parts.push(`Procedimientos que ya domina: ${m.mastered.slice(0, 4).join('; ')}.`);
  if (m.toReinforce.length) parts.push(`Por reforzar: ${m.toReinforce.slice(0, 4).join('; ')}.`);
  return parts.join(' ');
}

export function memoryGreeting(m: MemorySummary | null): string {
  if (!m || !m.hasData || !m.lastActiveTs) return '';
  const last = m.topics[0];
  const when = whenLabel(m.daysAway);
  const parts: string[] = [];
  if (last) parts.push(`${when === 'hoy' ? 'Hoy' : `La última vez, ${when}`} trabajaste en ${last.titulo}.`);
  const op = m.errorOps[0];
  if (op) parts.push(`Te costaron un poco los ${OP_LABEL[op.categoria]}.`);
  if (m.mastered[0]) parts.push(`Ya dominas ${m.mastered[0]}.`);
  if (m.toReinforce[0]) parts.push(`¿Retomamos ${m.toReinforce[0]}?`);
  return parts.join(' ');
}

export async function seedDemoNotebooks(now: number = Date.now()): Promise<void> {
  const activity = await dbGetAll<ActivityEvent>('activity');
  await Promise.all(
    activity
      .filter((a) => a.notebookId?.startsWith('demo-'))
      .map((a) => (a.id !== undefined ? dbDelete('activity', a.id) : Promise.resolve()))
  );
  const ago = (days: number, hour = 17) => {
    const d = new Date(now - days * DAY_MS);
    d.setHours(hour, 10, 0, 0);
    return d.getTime();
  };

  const notebooks: Notebook[] = [
    { id: 'demo-nb-fracciones', titulo: 'Fracciones', tema: 'Fracciones', nivel: 'primaria', emoji: '🍕', createdAt: ago(6), updatedAt: ago(1) },
    { id: 'demo-nb-ecuaciones', titulo: 'Ecuaciones lineales', tema: 'Ecuaciones lineales', nivel: 'secundaria', emoji: '📐', createdAt: ago(5), updatedAt: ago(2) },
    { id: 'demo-nb-derivadas', titulo: 'Derivadas', tema: 'Derivadas', nivel: 'preparatoria', emoji: '🧮', createdAt: ago(4), updatedAt: ago(3) }
  ];
  const entries: NotebookEntry[] = [
    {
      id: 'demo-en-1', notebookId: 'demo-nb-fracciones', kind: 'apunte', titulo: 'Sumar fracciones',
      contenido: 'Para sumar con **distinto denominador** busco un denominador común.\n$\\frac{1}{2}+\\frac{1}{3}=\\frac{3}{6}+\\frac{2}{6}$\nOjo: solo se suman los numeradores.',
      createdAt: ago(6)
    },
    {
      id: 'demo-en-2', notebookId: 'demo-nb-ecuaciones', kind: 'apunte', titulo: 'Despejar x',
      contenido: 'Si paso un término al otro lado, **cambia de signo**.\n$3x-5=10 \\Rightarrow 3x=10+5$',
      createdAt: ago(5)
    },
    {
      id: 'demo-en-3', notebookId: 'demo-nb-derivadas', kind: 'apunte', titulo: 'Regla de la potencia',
      contenido: 'Si $f(x)=x^n$ entonces $f\'(x)=n\\,x^{n-1}$.',
      createdAt: ago(4)
    }
  ];
  const mk = (
    id: string, nb: string, enunciado: string, concepto: string, status: PracticeExercise['status'],
    days: number, intentos: number, errores: PracticeExercise['errores'], dificultad: PracticeExercise['dificultad'] = 'medio'
  ): PracticeExercise => ({
    id, notebookId: nb, enunciado, concepto, dificultad, origen: 'ia', status, intentos, errores,
    pasosRazonados: status === 'dominado' ? 3 : Math.min(intentos, 2),
    createdAt: ago(days + 1), updatedAt: ago(days), solvedAt: status === 'dominado' ? ago(days) : undefined
  });
  const practice: PracticeExercise[] = [
    mk('demo-ex-1', 'demo-nb-fracciones', 'Camila se comió $\\frac{2}{8}$ de una pizza y Luis $\\frac{3}{8}$. ¿Qué fracción de la pizza se comieron entre los dos?', 'sumar fracciones con igual denominador', 'dominado', 6, 2, {}, 'facil'),
    mk('demo-ex-2', 'demo-nb-fracciones', 'Compara $\\frac{3}{4}$ y $\\frac{5}{8}$. ¿Cuál es mayor y por qué?', 'comparar fracciones', 'dominado', 5, 2, {}),
    mk('demo-ex-3', 'demo-nb-fracciones', 'Calcula $\\frac{1}{3}+\\frac{1}{4}$ mostrando cómo encuentras el denominador común.', 'sumar fracciones con distinto denominador', 'en_progreso', 1, 4, { fracciones: 2 }),
    mk('demo-ex-4', 'demo-nb-fracciones', 'Resuelve $\\frac{5}{6}-\\frac{1}{4}$ paso a paso.', 'restar fracciones con distinto denominador', 'nuevo', 1, 0, {}, 'reto'),
    mk('demo-ex-5', 'demo-nb-ecuaciones', 'Resuelve $2x+7=15$ justificando cada paso.', 'despejar ecuaciones de un paso', 'dominado', 5, 2, {}, 'facil'),
    mk('demo-ex-6', 'demo-nb-ecuaciones', 'Resuelve $5x-8=2x+10$.', 'despejar con x en ambos lados', 'en_progreso', 2, 5, { signos: 3, despeje: 1 }),
    mk('demo-ex-7', 'demo-nb-ecuaciones', 'Resuelve $3(x-2)=2x+4$.', 'ecuaciones con paréntesis', 'nuevo', 2, 0, {}, 'reto'),
    mk('demo-ex-8', 'demo-nb-derivadas', 'Deriva $f(x)=4x^3$.', 'regla de la potencia', 'dominado', 4, 2, {}, 'facil'),
    mk('demo-ex-9', 'demo-nb-derivadas', 'Deriva $f(x)=x^2+5x-3$.', 'derivada de sumas', 'dominado', 3, 2, {}),
    mk('demo-ex-10', 'demo-nb-derivadas', 'Deriva $f(x)=(2x+1)^3$.', 'regla de la cadena', 'en_progreso', 3, 3, { derivacion: 1 }, 'reto')
  ];
  const events: Array<Omit<ActivityEvent, 'id'>> = [
    { ts: ago(6), source: 'practica', notebookId: 'demo-nb-fracciones', exerciseId: 'demo-ex-1', tema: 'Fracciones', esCorrecto: true, tipoError: null, nivel: 'primaria' },
    { ts: ago(5), source: 'practica', notebookId: 'demo-nb-fracciones', exerciseId: 'demo-ex-2', tema: 'Fracciones', esCorrecto: true, tipoError: null, nivel: 'primaria' },
    { ts: ago(5, 19), source: 'practica', notebookId: 'demo-nb-ecuaciones', exerciseId: 'demo-ex-5', tema: 'Ecuaciones lineales', esCorrecto: true, tipoError: null, nivel: 'secundaria' },
    { ts: ago(4), source: 'practica', notebookId: 'demo-nb-derivadas', exerciseId: 'demo-ex-8', tema: 'Derivadas', esCorrecto: true, tipoError: null, nivel: 'preparatoria' },
    { ts: ago(3), source: 'practica', notebookId: 'demo-nb-derivadas', exerciseId: 'demo-ex-9', tema: 'Derivadas', esCorrecto: true, tipoError: null, nivel: 'preparatoria' },
    { ts: ago(2), source: 'pizarra', notebookId: 'demo-nb-ecuaciones', exerciseId: 'demo-ex-6', tema: 'Ecuaciones lineales', esCorrecto: false, tipoError: 'signos', nivel: 'secundaria' },
    { ts: ago(2, 18), source: 'practica', notebookId: 'demo-nb-ecuaciones', exerciseId: 'demo-ex-6', tema: 'Ecuaciones lineales', esCorrecto: false, tipoError: 'signos', nivel: 'secundaria' },
    { ts: ago(1), source: 'practica', notebookId: 'demo-nb-fracciones', exerciseId: 'demo-ex-3', tema: 'Fracciones', esCorrecto: false, tipoError: 'fracciones', nivel: 'primaria' }
  ];

  await Promise.all([
    ...notebooks.map((n) => dbPut('notebooks', n)),
    ...entries.map((e) => dbPut('entries', e)),
    ...practice.map((p) => dbPut('practice', p))
  ]);
  for (const ev of events) await dbAdd('activity', ev);
}
