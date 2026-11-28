import type { GameId, Level, Question } from '../types';
import { pick, randInt, shuffle, type Rng } from './rng';

let counter = 0;
const uid = (): string => `q${Date.now().toString(36)}${(counter++).toString(36)}`;

export function mc(
  rng: Rng,
  prompt: string,
  correct: string,
  distractors: string[],
  hints: [string, string, string],
  topic: string,
  detail?: string[]
): Question {
  const seen = new Set<string>([correct]);
  const wrong: string[] = [];
  for (const d of distractors) {
    if (!seen.has(d)) {
      seen.add(d);
      wrong.push(d);
    }
  }

  const numeric = Number(correct);
  for (let k = 1; wrong.length < 3 && Number.isFinite(numeric) && /^-?\d+$/.test(correct) && k < 20; k++) {
    for (const cand of [String(numeric + k), String(numeric - k)]) {
      if (!seen.has(cand) && wrong.length < 3) {
        seen.add(cand);
        wrong.push(cand);
      }
    }
  }
  const options = shuffle(rng, [correct, ...wrong.slice(0, 3)]);
  return { id: uid(), prompt, detail, options, answer: options.indexOf(correct), hints, topic };
}

const near = (rng: Rng, v: number, spread = 4): string[] => {
  const out: string[] = [];
  const cand = [v + 1, v - 1, v + 2, v - 2, v + spread, v - spread, -v, v * 2];
  for (const c of shuffle(rng, cand)) if (c !== v) out.push(String(c));
  return out;
};

function lightning(level: Level, rng: Rng): Question {
  if (level === 'primaria') {
    const t = randInt(rng, 0, 2);
    if (t === 0) {
      const a = randInt(rng, 3, 12);
      const b = randInt(rng, 2, 9);
      return mc(rng, `${a} × ${b} = ?`, String(a * b), near(rng, a * b), [
        'Piensa en la tabla de multiplicar.',
        `Suma ${a} varias veces.`,
        `¿Cuántas veces sumas ${a}? Tantas como indica el segundo factor.`
      ], 'Multiplicación');
    }
    if (t === 1) {
      const a = randInt(rng, 20, 99);
      const b = randInt(rng, 10, 60);
      return mc(rng, `${a} + ${b} = ?`, String(a + b), near(rng, a + b, 10), [
        'Suma primero las decenas.',
        'Luego suma las unidades y junta ambos resultados.',
        'Si las unidades pasan de 9, lleva 1 a las decenas.'
      ], 'Suma');
    }
    const a = randInt(rng, 40, 99);
    const b = randInt(rng, 11, 39);
    return mc(rng, `${a} − ${b} = ?`, String(a - b), near(rng, a - b, 10), [
      'Resta primero las decenas.',
      'Luego resta las unidades.',
      'Comprueba sumando el resultado con el número que restaste.'
    ], 'Resta');
  }
  if (level === 'secundaria') {
    const t = randInt(rng, 0, 2);
    if (t === 0) {
      const x = randInt(rng, -6, 9);
      const a = randInt(rng, 2, 7);
      const b = randInt(rng, -9, 9);
      const c = a * x + b;
      return mc(rng, `Resuelve: ${a}x ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${c}`, `x = ${x}`, near(rng, x).map((s) => `x = ${s}`), [
        'Despeja la x: deshaz primero la suma o resta.',
        'Después deshaz la multiplicación dividiendo.',
        `Pasa ${b} al otro lado con el signo contrario y divide entre ${a}.`
      ], 'Ecuaciones lineales');
    }
    if (t === 1) {
      const p = pick(rng, [10, 20, 25, 50, 15]);
      const n = pick(rng, [40, 60, 80, 120, 200]);
      return mc(rng, `¿Cuánto es el ${p}% de ${n}?`, String((n * p) / 100), near(rng, (n * p) / 100, 5), [
        'Un porcentaje es una fracción de cien.',
        `Convierte ${p}% en fracción o decimal.`,
        `Multiplica ${n} por ${p} y luego divide entre cien.`
      ], 'Porcentajes');
    }
    const a = randInt(rng, 2, 9);
    return mc(rng, `Simplifica: ${a}x + ${a + 2}x − ${a - 1}x`, `${a + 3}x`, [`${a * 2}x`, `${a + 2}x`, `${a + 1}x`], [
      'Son términos semejantes: todos llevan x.',
      'Suma y resta solo los coeficientes.',
      `Calcula ${a} + ${a + 2} − ${a - 1}.`
    ], 'Términos semejantes');
  }
  if (level === 'preparatoria') {
    const t = randInt(rng, 0, 3);
    if (t === 0) {
      const a = randInt(rng, 2, 6);
      const n = randInt(rng, 2, 5);
      return mc(rng, `Derivada de f(x) = ${a}x^${n}`, `${a * n}x^${n - 1}`, [`${a}x^${n - 1}`, `${a * n}x^${n}`, `${n}x^${n - 1}`], [
        'Regla de la potencia: baja el exponente.',
        'Multiplica el coeficiente por el exponente y resta 1 al exponente.',
        `El exponente ${n} se multiplica por ${a} y pasa a ser ${n - 1}.`
      ], 'Derivadas');
    }
    if (t === 1) {
      const b = pick(rng, [2, 3, 5]);
      const e = randInt(rng, 2, 4);
      return mc(rng, `log_${b}(${b ** e}) = ?`, String(e), near(rng, e), [
        'El logaritmo pregunta: ¿a qué exponente elevo la base?',
        `Escribe ${b ** e} como potencia de ${b}.`,
        `${b} multiplicado por sí mismo cuántas veces da ${b ** e}?`
      ], 'Logaritmos');
    }
    if (t === 2) {
      const r = randInt(rng, 1, 5);
      const s = randInt(rng, 1, 5);
      const b = r + s;
      const c = r * s;
      return mc(rng, `Raíces de x² − ${b}x + ${c} = 0`, `${r} y ${s}`, [`${r + 1} y ${s}`, `${-r} y ${-s}`, `${r} y ${s + 1}`], [
        'Busca dos números que sumen el coeficiente de x (cambiado de signo).',
        'Y que multiplicados den el término independiente.',
        `Suma = ${b}, producto = ${c}.`
      ], 'Cuadráticas');
    }
    const ang = pick(rng, [30, 45, 60]);
    const ans = ang === 30 ? '1/2' : ang === 45 ? '√2/2' : '√3/2';
    return mc(rng, `sen(${ang}°) = ?`, ans, ['1/2', '√2/2', '√3/2', '1'].filter((x) => x !== ans), [
      'Recuerda los triángulos notables.',
      'Recuerda la tabla de ángulos notables: el seno crece de 30° a 60°.',
      'Apóyate en los triángulos 30-60-90 y 45-45-90.',
    ], 'Trigonometría');
  }

  const t = randInt(rng, 0, 4);
  if (t === 0) {
    const [a, b, c, d] = [randInt(rng, -4, 6), randInt(rng, -4, 6), randInt(rng, -4, 6), randInt(rng, -4, 6)];
    const det = a * d - b * c;
    return mc(rng, `Determinante de [[${a}, ${b}], [${c}, ${d}]]`, String(det), near(rng, det, 5).concat([String(a * d + b * c)]), [
      'En 2×2 el determinante es “diagonal principal menos diagonal secundaria”.',
      'Multiplica los elementos de cada diagonal.',
      `Calcula ${a}·${d} y ${b}·${c}, y réstalos en ese orden.`
    ], 'Determinantes');
  }
  if (t === 1) {
    const [a, b, c, d] = [randInt(rng, 1, 4), randInt(rng, 0, 3), randInt(rng, 0, 3), randInt(rng, 1, 4)];
    const tr = a + d;
    return mc(rng, `Traza de [[${a}, ${b}], [${c}, ${d}]]`, String(tr), near(rng, tr), [
      'La traza usa solo la diagonal principal.',
      'Suma los elementos a₁₁ y a₂₂.',
      `Suma ${a} y ${d}.`
    ], 'Matrices');
  }
  if (t === 2) {
    const [a, d] = [randInt(rng, 1, 6), randInt(rng, -5, 5)];
    const b = randInt(rng, 1, 5);
    return mc(rng, `Valores propios de [[${a}, ${b}], [0, ${d}]]`, `${a} y ${d}`, [`${a} y ${b}`, `${b} y ${d}`, `${a + d} y ${a * d}`], [
      'La matriz es triangular superior.',
      'En una matriz triangular, los valores propios son los elementos de su diagonal.',
      'Lee la diagonal principal.'
    ], 'Valores propios');
  }
  if (t === 3) {
    const n = randInt(rng, 2, 5);
    const k = randInt(rng, 2, 4);
    return mc(rng, `∫ ${k}x^${n} dx = ?`, `${k}x^${n + 1}/${n + 1} + C`, [`${k * n}x^${n - 1} + C`, `${k}x^${n + 1} + C`, `x^${n + 1}/${n + 1} + C`], [
      'Es lo contrario de derivar: sube el exponente.',
      'Suma 1 al exponente y divide entre el nuevo exponente.',
      'No olvides la constante de integración y el coeficiente.'
    ], 'Integrales');
  }
  const [n, m, p] = shuffle(rng, [2, 3, 4, 5]);
  return mc(rng, `Si A es ${n}×${m} y B es ${m}×${p}, ¿de qué tamaño es A·B?`, `${n}×${p}`, [`${m}×${m}`, `${p}×${n}`, `${n}×${m}`], [
    'Para multiplicar, las dimensiones internas deben coincidir.',
    'El resultado conserva las filas de A y las columnas de B.',
    `Elimina las dimensiones internas (${m}) y quédate con las externas.`
  ], 'Producto de matrices');
}

function detective(level: Level, rng: Rng): Question {
  const hints: [string, string, string] = [
    'Recorre los pasos uno por uno y comprueba cada cálculo.',
    'El error está en un solo paso: revisa los resultados numéricos.',
    'Rehaz mentalmente el cálculo de cada paso y compáralo con el que aparece.'
  ];
  let lines: string[];
  let wrongIdx: number;
  if (level === 'universidad' || level === 'preparatoria') {
    const [a, b, c, d] = [randInt(rng, 2, 7), randInt(rng, 2, 6), randInt(rng, 2, 6), randInt(rng, 2, 7)];
    wrongIdx = randInt(rng, 1, 3);
    const delta = pick(rng, [-3, -2, -1, 1, 2, 3]);
    const ad = wrongIdx === 1 ? a * d + delta : a * d;
    const bc = wrongIdx === 2 ? b * c + delta : b * c;
    const det = wrongIdx === 3 ? ad - bc + delta : ad - bc;
    lines = [
      `Matriz [[${a}, ${b}], [${c}, ${d}]], det = a·d − b·c`,
      `a·d = ${a}·${d} = ${ad}`,
      `b·c = ${b}·${c} = ${bc}`,
      `det = ${ad} − ${bc} = ${det}`
    ];
  } else {
    const x = randInt(rng, 2, 9);
    const a = randInt(rng, 2, 6);
    const b = randInt(rng, 1, 9);
    const c = a * x + b;
    wrongIdx = randInt(rng, 1, 2);
    const delta = pick(rng, [1, 2, 3]);
    const rhs = wrongIdx === 1 ? c - b + a * delta : c - b;
    const xr = rhs / a + (wrongIdx === 2 ? delta : 0);
    lines = [`${a}x + ${b} = ${c}`, `${a}x = ${c} − ${b} = ${rhs}`, `x = ${rhs} ÷ ${a} = ${xr}`];
  }

  const options = lines.map((_, i) => `Paso ${i + 1}`);
  return {
    id: uid(),
    prompt: '¿En qué paso está el error?',
    detail: lines,
    options: options.slice(0, 4),
    answer: wrongIdx,
    hints,
    topic: 'Detección de errores'
  };
}

function patterns(level: Level, rng: Rng): Question {
  const kinds = level === 'primaria' ? [0] : level === 'secundaria' ? [0, 1] : level === 'preparatoria' ? [0, 1, 2, 3] : [1, 2, 3, 4, 5];
  const k = pick(rng, kinds);
  let seq: number[];
  let hints: [string, string, string];
  let topic = 'Sucesiones';
  const len = 5;
  if (k === 0) {
    const a = randInt(rng, 1, 9);
    const d = randInt(rng, 2, 7);
    seq = Array.from({ length: len + 1 }, (_, i) => a + d * i);
    hints = ['Mira la diferencia entre términos consecutivos.', 'Si la diferencia es constante, es aritmética.', 'Suma esa diferencia al último término.'];
  } else if (k === 1) {
    const a = randInt(rng, 1, 4);
    const r = pick(rng, [2, 3]);
    seq = Array.from({ length: len + 1 }, (_, i) => a * r ** i);
    hints = ['Compara cada término con el anterior: ¿se suma o se multiplica?', 'Divide un término entre el anterior.', 'Multiplica el último término por esa razón.'];
    topic = 'Sucesiones geométricas';
  } else if (k === 2) {
    const c = randInt(rng, 0, 3);
    seq = Array.from({ length: len + 1 }, (_, i) => (i + 1) ** 2 + c);
    hints = ['Calcula las diferencias entre términos y luego las diferencias de esas diferencias.', 'Si las segundas diferencias son constantes, hay un n².', 'Prueba con n² más una constante.'];
    topic = 'Sucesiones cuadráticas';
  } else if (k === 3) {
    const a = randInt(rng, 1, 3);
    const b = randInt(rng, 2, 4);
    seq = [a, b];
    while (seq.length < len + 1) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
    hints = ['Fíjate si cada término depende de los dos anteriores.', 'Prueba sumar los dos términos previos.', 'Suma los últimos dos números visibles.'];
    topic = 'Recurrencias';
  } else if (k === 4) {
    seq = Array.from({ length: len + 1 }, (_, i) => 2 ** (i + 1) - 1);
    hints = ['Compara cada término con una potencia de 2.', 'Cada término es una potencia de 2 menos 1.', 'Encuentra qué potencia corresponde a la posición siguiente.'];
    topic = 'Series y potencias';
  } else {
    seq = Array.from({ length: len + 1 }, (_, i) => ((i + 1) * (i + 2)) / 2);
    hints = ['Calcula las diferencias: ¿qué patrón siguen?', 'Las diferencias aumentan de 1 en 1: números triangulares.', 'Suma al último término la siguiente diferencia.'];
    topic = 'Números figurados';
  }
  const shown = seq.slice(0, len);
  const ans = seq[len];
  return mc(rng, `¿Cuál sigue? ${shown.join(', ')}, …`, String(ans), near(rng, ans, 3), hints, topic);
}

interface Concept {
  q: string;
  ok: string;
  bad: [string, string, string];
  topic: string;
  hint: [string, string, string];
}

const BANK: Record<Level, Concept[]> = {
  primaria: [
    { q: '¿Qué es un número par?', ok: 'Se puede dividir exactamente entre 2', bad: ['Termina en 5', 'Es mayor que 10', 'Solo tiene dos divisores'], topic: 'Números', hint: ['Piensa en repartir en dos grupos iguales.', 'Los pares terminan en 0, 2, 4, 6 u 8.', 'No sobra nada al dividir entre 2.'] },
    { q: '¿Qué es el perímetro?', ok: 'La suma de todos los lados de una figura', bad: ['El espacio dentro de la figura', 'La altura de la figura', 'El número de vértices'], topic: 'Geometría', hint: ['Es el “contorno” de la figura.', 'Imagina caminar por todo el borde.', 'Se suman las longitudes de los lados.'] },
    { q: '¿Qué fracción es equivalente a 1/2?', ok: '2/4', bad: ['1/3', '2/3', '3/4'], topic: 'Fracciones', hint: ['Multiplica arriba y abajo por el mismo número.', 'Prueba multiplicar por 2.', '1×2 sobre 2×2.'] }
  ],
  secundaria: [
    { q: '¿Qué es una variable en álgebra?', ok: 'Una letra que representa un número desconocido o cambiante', bad: ['Un número fijo', 'Un signo de operación', 'El resultado final siempre'], topic: 'Álgebra', hint: ['Piensa en x o y.', 'Es un “cajón” que puede contener distintos valores.', 'Representa algo que aún no conocemos.'] },
    { q: 'El teorema de Pitágoras relaciona…', ok: 'Los lados de un triángulo rectángulo', bad: ['Los ángulos de cualquier triángulo', 'El área del círculo', 'Las razones de dos rectas paralelas'], topic: 'Geometría', hint: ['Solo funciona en un tipo especial de triángulo.', 'Ese triángulo tiene un ángulo de 90°.', 'a² + b² = c².'] },
    { q: 'La pendiente de una recta mide…', ok: 'Qué tan inclinada está (cambio en y por cambio en x)', bad: ['Dónde corta al eje y', 'Su longitud', 'El área bajo ella'], topic: 'Funciones', hint: ['Se relaciona con la inclinación.', 'Es una razón entre dos cambios.', 'Δy / Δx.'] }
  ],
  preparatoria: [
    { q: 'La derivada de una función en un punto representa…', ok: 'La pendiente de la recta tangente en ese punto', bad: ['El área bajo la curva', 'El valor máximo de la función', 'La distancia al origen'], topic: 'Cálculo', hint: ['Es una razón de cambio instantánea.', 'Se interpreta geométricamente con una recta que toca la curva.', 'Tangente = pendiente.'] },
    { q: 'Una función es inyectiva si…', ok: 'Valores distintos de x dan valores distintos de y', bad: ['Siempre es creciente', 'Su dominio son los reales', 'Pasa por el origen'], topic: 'Funciones', hint: ['Piensa en la prueba de la recta horizontal.', 'No se repiten valores de salida.', 'Distintas entradas → distintas salidas.'] },
    { q: 'El discriminante b² − 4ac de una cuadrática indica…', ok: 'Cuántas raíces reales tiene', bad: ['El vértice exacto', 'La pendiente', 'El eje de simetría'], topic: 'Cuadráticas', hint: ['Está dentro de la raíz de la fórmula general.', 'Su signo decide si la raíz existe.', 'Positivo, cero o negativo: ¿cuántas soluciones reales?'] }
  ],
  universidad: [
    { q: 'Una matriz cuadrada A es invertible si y solo si…', ok: 'Su determinante es distinto de cero', bad: ['Su traza es cero', 'Todos sus elementos son positivos', 'Es simétrica'], topic: 'Matrices', hint: ['Relaciona invertibilidad con una cantidad escalar.', 'Si det = 0, la matriz es singular.', 'Es un resultado sobre el determinante.'] },
    { q: 'En una matriz, el rango es…', ok: 'El número de filas (o columnas) linealmente independientes', bad: ['El número de filas', 'La suma de la diagonal', 'El mayor elemento'], topic: 'Álgebra lineal', hint: ['No es el tamaño; es una medida de “independencia”.', 'Piensa en cuántas filas aportan información nueva.', 'Se obtiene contando pivotes tras escalonar.'] },
    { q: 'Un vector propio v de A cumple…', ok: 'A·v = λ·v para algún escalar λ', bad: ['A·v = 0 siempre', 'v·v = 1', 'Aᵀ·v = v'], topic: 'Valores propios', hint: ['A solo estira o encoge a v.', 'No cambia su dirección.', 'Multiplicar por A equivale a multiplicar por un número.'] },
    { q: 'En eliminación de Gauss-Jordan, el objetivo es…', ok: 'Llegar a la forma escalonada reducida por filas', bad: ['Calcular la traza', 'Transponer la matriz', 'Hacer todos los elementos iguales'], topic: 'Gauss-Jordan', hint: ['Se usan operaciones elementales de fila.', 'Quedan unos pivote y ceros arriba y abajo.', 'Es la forma [I | solución] en sistemas con solución única.'] },
    { q: 'Si AB está definida, ¿se cumple siempre AB = BA?', ok: 'No: el producto de matrices en general no es conmutativo', bad: ['Sí, siempre', 'Solo si son 2×2', 'Solo si tienen ceros'], topic: 'Producto de matrices', hint: ['Prueba con un ejemplo 2×2 pequeño.', 'El orden de la multiplicación importa.', 'Los productos matriciales no conmutan en general.'] }
  ]
};

function concepts(level: Level, rng: Rng): Question {
  const bank = BANK[level];
  const c = pick(rng, bank);
  return mc(rng, c.q, c.ok, [...c.bad], c.hint, c.topic);
}

export function generateQuestion(game: Exclude<GameId, 'architect'>, level: Level, rng: Rng): Question {
  switch (game) {
    case 'lightning':
      return lightning(level, rng);
    case 'detective':
      return detective(level, rng);
    case 'patterns':
      return patterns(level, rng);
    case 'concepts':
      return concepts(level, rng);
  }
}

export function generateSet(game: Exclude<GameId, 'architect'>, level: Level, rng: Rng, n: number): Question[] {
  const out: Question[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < n * 12) {
    const q = generateQuestion(game, level, rng);
    const key = q.prompt + (q.detail?.join('|') ?? '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

export function generateRaceQuestion(zone: 1 | 2 | 3, level: Level, rng: Rng): Question {
  if (zone === 1) return lightning(level, rng);
  if (zone === 2) return patterns(level, rng);
  return concepts(level, rng);
}
