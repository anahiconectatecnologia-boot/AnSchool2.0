import type { Level, Question } from '../types';
import { add, div, fmt, frac, mul, sub, type Frac } from './fraction';
import { mc } from './generators';
import { pick, randInt, shuffle, type Rng } from './rng';

export type TopicKey =
  | 'aritmetica'
  | 'fracciones'
  | 'porcentajes'
  | 'algebra'
  | 'sistemas'
  | 'cuadraticas'
  | 'polinomios'
  | 'exponentes'
  | 'geometria'
  | 'trigonometria'
  | 'logaritmos'
  | 'funciones'
  | 'limites'
  | 'derivadas'
  | 'integrales'
  | 'matrices'
  | 'vectores'
  | 'probabilidad'
  | 'estadistica'
  | 'combinatoria'
  | 'divisibilidad'
  | 'conjuntos'
  | 'complejos'
  | 'sucesiones';

const LEVELS: Level[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];

const KEYWORDS: [TopicKey, string[]][] = [
  ['matrices', ['matri', 'gauss', 'jordan', 'determinante', 'eigen', 'propios']],
  ['derivadas', ['deriv']],
  ['integrales', ['integra', 'antiderivada', 'primitiva']],
  ['limites', ['limite', 'continuidad', 'asintota']],
  ['complejos', ['complejo', 'imaginari']],
  ['vectores', ['vector', 'escalar', 'cruz']],
  ['probabilidad', ['probabil', 'azar', 'dado', 'moneda', 'evento', 'bayes']],
  ['estadistica', ['estadist', 'media', 'mediana', 'moda', 'desviacion', 'varianza', 'promedio', 'datos']],
  ['combinatoria', ['combinat', 'permutac', 'factorial', 'conteo', 'arreglo']],
  ['trigonometria', ['trigonom', 'seno', 'coseno', 'tangente', 'sen', 'cos', 'tan', 'radianes']],
  ['logaritmos', ['logarit', 'log', 'ln']],
  ['cuadraticas', ['cuadratic', 'parabola', 'discriminante', 'segundo']],
  ['polinomios', ['polinomio', 'factoriz', 'notable', 'binomio', 'monomio']],
  ['sistemas', ['sistema', 'simultane']],
  ['exponentes', ['exponente', 'potencia', 'radical', 'raiz', 'raices', 'notacion']],
  ['geometria', ['geometr', 'area', 'perimetro', 'triangulo', 'circulo', 'volumen', 'pitagoras', 'angulo', 'figura', 'cuadrilatero']],
  ['funciones', ['funcion', 'pendiente', 'recta', 'grafica', 'dominio', 'rango']],
  ['porcentajes', ['porcentaje', 'ciento', 'descuento', 'interes', 'proporcion', 'razon']],
  ['fracciones', ['fraccion', 'racional', 'decimal', 'quebrado', 'mixto']],
  ['divisibilidad', ['divisib', 'mcd', 'mcm', 'primo', 'multiplo', 'divisor']],
  ['conjuntos', ['conjunto', 'union', 'interseccion', 'venn', 'logica']],
  ['sucesiones', ['sucesion', 'serie', 'progresion', 'patron', 'secuencia']],
  ['algebra', ['algebra', 'ecuacion', 'incognita', 'despeje', 'variable', 'expresion', 'inecuacion', 'desigualdad']],
  ['aritmetica', ['aritmet', 'suma', 'resta', 'multiplic', 'division', 'operaciones', 'tablas', 'calculo', 'naturales', 'enteros', 'jerarquia']]
];

export const TOPIC_LABEL: Record<TopicKey, string> = {
  aritmetica: 'Aritmética',
  fracciones: 'Fracciones y decimales',
  porcentajes: 'Porcentajes y proporciones',
  algebra: 'Álgebra y ecuaciones',
  sistemas: 'Sistemas de ecuaciones',
  cuadraticas: 'Ecuaciones cuadráticas',
  polinomios: 'Polinomios y factorización',
  exponentes: 'Exponentes y radicales',
  geometria: 'Geometría',
  trigonometria: 'Trigonometría',
  logaritmos: 'Logaritmos',
  funciones: 'Funciones',
  limites: 'Límites',
  derivadas: 'Derivadas',
  integrales: 'Integrales',
  matrices: 'Matrices y determinantes',
  vectores: 'Vectores',
  probabilidad: 'Probabilidad',
  estadistica: 'Estadística',
  combinatoria: 'Combinatoria',
  divisibilidad: 'MCD, MCM y primos',
  conjuntos: 'Conjuntos',
  complejos: 'Números complejos',
  sucesiones: 'Sucesiones y patrones'
};

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

export function detectTopic(raw: string): TopicKey | null {
  const text = normalizeText(raw);
  if (!text) return null;
  const tokens = text.split(/[^a-z0-9%]+/).filter(Boolean);
  if (text.includes('%')) return 'porcentajes';
  if (text.includes('algebra lineal') || text.includes('sistemas lineales')) return 'matrices';
  if (text.includes('razon de cambio') || text.includes('recta tangente')) return 'derivadas';
  for (const [key, words] of KEYWORDS) {
    for (const w of words) {
      const hit = w.length <= 3 ? tokens.includes(w) : tokens.some((t) => t.startsWith(w));
      if (hit) return key;
    }
  }
  return null;
}

const lvIndex = (level: Level): number => LEVELS.indexOf(level);
const S = (n: number): string => String(n);
const sgn = (n: number): string => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

function near(rng: Rng, v: number, spread = 3): string[] {
  const out: string[] = [];
  for (const c of shuffle(rng, [v + 1, v - 1, v + 2, v - 2, v + spread, v - spread, -v, v * 2, v + 10])) {
    if (c !== v && !out.includes(S(c))) out.push(S(c));
  }
  return out;
}

type Gen = (lv: number, rng: Rng) => Question;

const aritmetica: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.aritmetica;
  if (lv === 0) {
    const a = randInt(rng, 12, 99);
    const b = randInt(rng, 11, 60);
    return pick(rng, [
      () => mc(rng, `${a} + ${b} = ?`, S(a + b), near(rng, a + b, 10), ['Suma decenas con decenas.', 'Luego suma unidades.', 'Junta ambos resultados.'], t),
      () => mc(rng, `${a + b} − ${b} = ?`, S(a), near(rng, a, 10), ['Resta decenas y unidades por separado.', 'Si no alcanzan las unidades, descompón una decena.', 'Comprueba sumando lo que restaste.'], t),
      () => {
        const x = randInt(rng, 3, 9);
        const y = randInt(rng, 3, 9);
        return mc(rng, `${x} × ${y} = ?`, S(x * y), near(rng, x * y, 5), ['Piensa en la tabla de multiplicar.', 'Suma el primer número varias veces.', 'Comprueba con la propiedad conmutativa.'], t);
      }
    ])();
  }
  if (lv === 1) {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 2, 9);
    const c = randInt(rng, 2, 9);
    const d = randInt(rng, 1, 9);
    return mc(rng, `${a} + ${b} × ${c} − ${d} = ?`, S(a + b * c - d), near(rng, a + b * c - d, 4).concat([S((a + b) * c - d)]), ['Recuerda la jerarquía de operaciones.', 'Primero se multiplica o divide, luego se suma o resta.', 'Resuelve el producto antes de sumar y restar de izquierda a derecha.'], t);
  }
  if (lv === 2) {
    const a = randInt(rng, 12, 25);
    const b = randInt(rng, 11, 19);
    return mc(rng, `${a} × ${b} = ?`, S(a * b), near(rng, a * b, 10), ['Descompón uno de los factores en decenas y unidades.', 'Multiplica cada parte por el otro factor.', 'Suma los productos parciales.'], t);
  }
  const a = randInt(rng, 2, 7);
  const b = randInt(rng, 2, 9);
  const c = randInt(rng, 1, 6);
  const d = randInt(rng, 1, 6);
  return mc(rng, `(−${a})² − ${b}·(${c} − ${c + d}) = ?`, S(a * a + b * d), near(rng, a * a + b * d, 4).concat([S(a * a - b * d)]), ['Cuida los signos y la jerarquía.', 'Un número negativo al cuadrado es positivo.', 'Resuelve primero el paréntesis y luego el producto.'], t);
};

const fracciones: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.fracciones;
  const d1 = lv === 0 ? pick(rng, [2, 4, 8]) : pick(rng, [2, 3, 4, 5, 6]);
  const d2 = lv === 0 ? d1 : pick(rng, [2, 3, 4, 5, 6, 8]);
  const n1 = randInt(rng, 1, d1 - 1 || 1);
  const n2 = randInt(rng, 1, d2 - 1 || 1);
  const A = frac(n1, d1);
  const B = frac(n2, d2);
  const op = lv >= 2 ? pick(rng, ['+', '×', '÷']) : lv === 1 ? pick(rng, ['+', '−', '×']) : '+';
  let r: Frac;
  let hints: [string, string, string];
  if (op === '+') {
    r = add(A, B);
    hints = ['Busca un denominador común.', 'Convierte ambas fracciones a ese denominador y suma numeradores.', 'Simplifica al final.'];
  } else if (op === '−') {
    r = sub(A, B);
    hints = ['Necesitas un denominador común.', 'Resta solo los numeradores.', 'Simplifica el resultado.'];
  } else if (op === '×') {
    r = mul(A, B);
    hints = ['No hace falta denominador común.', 'Multiplica numeradores y denominadores.', 'Simplifica al final.'];
  } else {
    r = div(A, B);
    hints = ['Dividir es multiplicar por el inverso.', 'Invierte la segunda fracción.', 'Multiplica y simplifica.'];
  }
  const wrongA = frac(n1 + n2, d1 + d2);
  const wrong = [fmt(wrongA), fmt(frac(r.n + 1, r.d)), fmt(frac(r.n, r.d + 1)), fmt(frac(r.d, r.n || 1))];
  return mc(rng, `${n1}/${d1} ${op} ${n2}/${d2} = ?`, fmt(r), wrong, hints, t);
};

const porcentajes: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.porcentajes;
  if (lv === 0) {
    const n = pick(rng, [20, 40, 60, 80, 100, 200]);
    const p = pick(rng, [10, 50]);
    return mc(rng, `¿Cuánto es el ${p}% de ${n}?`, S((n * p) / 100), near(rng, (n * p) / 100, 5), ['Un porcentaje es una parte de cien.', p === 50 ? 'La mitad es el 50%.' : 'El 10% es dividir entre diez.', 'Aplica esa regla al número.'], t);
  }
  if (lv === 1) {
    const n = pick(rng, [40, 60, 80, 120, 200, 250]);
    const p = pick(rng, [15, 20, 25, 30, 45]);
    return mc(rng, `¿Cuánto es el ${p}% de ${n}?`, S((n * p) / 100), near(rng, (n * p) / 100, 5), ['Convierte el porcentaje a decimal.', 'Multiplica por el número.', 'Revisa que el resultado sea menor que el total.'], t);
  }
  if (lv === 2) {
    const n = pick(rng, [200, 400, 500, 800, 1000]);
    const p = pick(rng, [10, 15, 20, 25]);
    const inc = rng() < 0.5;
    const final = inc ? (n * (100 + p)) / 100 : (n * (100 - p)) / 100;
    return mc(rng, `Un artículo de $${n} ${inc ? 'sube' : 'baja'} ${p}%. ¿Cuál es el precio final?`, `$${final}`, [`$${n + (n * p) / 100 + (inc ? 0 : 2 * (n * p) / 100)}`, `$${inc ? n - (n * p) / 100 : n + (n * p) / 100}`, `$${final + 10}`, `$${final - 10}`], ['Calcula primero cuánto es el porcentaje del precio.', 'Decide si se suma o se resta.', 'Aplica la operación al precio original.'], t);
  }
  const orig = pick(rng, [200, 400, 500, 800]);
  const p = pick(rng, [20, 25, 40]);
  const final = (orig * (100 - p)) / 100;
  return mc(rng, `Después de un descuento de ${p}%, un producto cuesta $${final}. ¿Cuál era su precio original?`, `$${orig}`, [`$${final + (final * p) / 100}`, `$${final * 2}`, `$${final + p}`, `$${orig + 100}`], ['El precio final es el 100% menos el descuento.', 'Escribe qué porcentaje del original representa el precio final.', 'Divide el precio final entre ese porcentaje en decimal.'], t);
};

const algebra: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.algebra;
  const x = randInt(rng, -6, 9);
  if (lv === 0) {
    const a = randInt(rng, 2, 9);
    const c = x + a;
    return mc(rng, `Encuentra el valor que falta: ? + ${a} = ${c}`, S(x), near(rng, x, 3), ['Piensa en la operación contraria.', 'Resta el número conocido del resultado.', 'Comprueba sumando de nuevo.'], t);
  }
  if (lv === 1) {
    const a = randInt(rng, 2, 7);
    const b = randInt(rng, -9, 9);
    const c = a * x + b;
    return mc(rng, `Resuelve: ${a}x ${sgn(b)} = ${c}`, `x = ${x}`, near(rng, x).map((v) => `x = ${v}`), ['Deshaz primero la suma o resta.', 'Después deshaz la multiplicación.', 'Pasa el término suelto al otro lado con signo contrario.'], t);
  }
  if (lv === 2) {
    const a = randInt(rng, 3, 9);
    const c = randInt(rng, 1, a - 1);
    const b = randInt(rng, -8, 8);
    const d = a * x + b - c * x;
    return mc(rng, `Resuelve: ${a}x ${sgn(b)} = ${c}x ${sgn(d)}`, `x = ${x}`, near(rng, x).map((v) => `x = ${v}`), ['Junta las x en un lado y los números en el otro.', 'Al cambiar de lado, cambia el signo.', 'Reduce y divide entre el coeficiente de x.'], t);
  }
  const a = randInt(rng, 2, 5);
  const c = randInt(rng, 1, a - 1);
  const b = randInt(rng, 1, 6);
  const d = randInt(rng, 1, 6);
  const e = a * (x + b) - c * (x + d);
  return mc(rng, `Resuelve: ${a}(x ${sgn(b)}) = ${c}(x ${sgn(d)}) ${sgn(e)}`, `x = ${x}`, near(rng, x).map((v) => `x = ${v}`), ['Elimina los paréntesis con la propiedad distributiva.', 'Agrupa términos con x y términos numéricos.', 'Despeja x al final.'], t);
};

const sistemas: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.sistemas;
  const x = randInt(rng, -4, 6);
  const y = randInt(rng, -4, 6);
  const m = lv >= 2 ? 4 : 3;
  let a1 = randInt(rng, 1, m);
  let b1 = randInt(rng, 1, m);
  let a2 = randInt(rng, 1, m);
  let b2 = -randInt(rng, 1, m);
  if (a1 * b2 - a2 * b1 === 0) {
    a1 += 1;
    b2 -= 1;
  }
  if (a1 * b2 - a2 * b1 === 0) b1 += 2;
  const c1 = a1 * x + b1 * y;
  const c2 = a2 * x + b2 * y;
  const ans = `(${x}, ${y})`;
  return mc(rng, `Resuelve: ${a1}x ${sgn(b1)}y = ${c1} y ${a2}x ${sgn(b2)}y = ${c2}. ¿(x, y)?`, ans, [`(${y}, ${x})`, `(${x + 1}, ${y})`, `(${x}, ${y - 1})`, `(${-x}, ${y})`], ['Elige un método: sustitución o eliminación.', 'Elimina una variable multiplicando las ecuaciones por números convenientes.', 'Sustituye el valor encontrado para hallar la otra variable.'], t);
};

const cuadraticas: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.cuadraticas;
  const r = randInt(rng, 1, 6);
  const s = randInt(rng, 1, 6);
  if (lv <= 1) {
    return mc(rng, `Raíces de x² − ${r + s}x + ${r * s} = 0`, `${Math.min(r, s)} y ${Math.max(r, s)}`, [`${r + 1} y ${s}`, `−${r} y −${s}`, `${r} y ${s + 1}`, `${r * s} y 1`], ['Busca dos números que sumen el coeficiente de x (con signo cambiado).', 'Que también multiplicados den el término independiente.', 'Esos números son las raíces.'], t);
  }
  const a = randInt(rng, 1, 3);
  const b = randInt(rng, -6, 6);
  const c = randInt(rng, -5, 5);
  const disc = b * b - 4 * a * c;
  if (lv === 2) {
    return mc(rng, `Discriminante de ${a === 1 ? '' : a}x² ${sgn(b)}x ${sgn(c)}`, S(disc), near(rng, disc, 4).concat([S(b * b + 4 * a * c)]), ['El discriminante es b² − 4ac.', 'Identifica a, b y c con sus signos.', 'Sustituye con paréntesis para no equivocar signos.'], t);
  }
  const bb = 2 * a * randInt(rng, -4, 4);
  return mc(rng, `Coordenada x del vértice de y = ${a === 1 ? '' : a}x² ${sgn(bb)}x ${sgn(c)}`, S(-bb / (2 * a)), near(rng, -bb / (2 * a)).concat([S(bb / (2 * a))]), ['El vértice está en el eje de simetría.', 'Usa x = −b / (2a).', 'Cuida el signo de b.'], t);
};

const polyStr = (s: number, p: number): string => `x² ${s === 0 ? '' : s > 0 ? `+ ${s === 1 ? '' : s}x ` : `− ${Math.abs(s) === 1 ? '' : Math.abs(s)}x `}${p === 0 ? '' : p > 0 ? `+ ${p}` : `− ${Math.abs(p)}`}`.trim();

const polinomios: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.polinomios;
  const a = randInt(rng, 1, 7) * (rng() < 0.4 ? -1 : 1);
  const b = randInt(rng, 1, 7) * (rng() < 0.4 ? -1 : 1);
  if (lv <= 2 || a === b) {
    const ans = polyStr(a + b, a * b);
    return mc(rng, `Desarrolla: (x ${sgn(a)})(x ${sgn(b)})`, ans, [polyStr(a + b, a * b + 2), polyStr(a * b, a + b), polyStr(a + b + 1, a * b), polyStr(-(a + b), a * b)], ['Multiplica cada término del primer paréntesis por cada uno del segundo.', 'Agrupa los términos con x.', 'El término independiente es el producto de los números.'], t);
  }
  const k = Math.abs(a);
  return mc(rng, `Factoriza: x² − ${k * k}`, `(x − ${k})(x + ${k})`, [`(x − ${k})²`, `(x + ${k})²`, `(x − ${k * k})(x + 1)`, `x(x − ${k * k})`], ['Es una diferencia de cuadrados.', 'a² − b² = (a − b)(a + b).', 'Identifica quién es b.'], t);
};

const exponentes: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.exponentes;
  if (lv === 0) {
    const n = randInt(rng, 2, 12);
    return mc(rng, `${n}² = ?`, S(n * n), near(rng, n * n, 4).concat([S(n * 2)]), ['Elevar al cuadrado es multiplicar por sí mismo.', 'Multiplica el número dos veces.', 'No es lo mismo que duplicar.'], t);
  }
  if (lv === 1) {
    const b = pick(rng, [2, 3, 5]);
    const e = randInt(rng, 2, 4);
    return mc(rng, `${b}^${e} = ?`, S(b ** e), near(rng, b ** e, 5).concat([S(b * e)]), ['El exponente indica cuántas veces se multiplica la base.', 'No se multiplica base por exponente.', `Multiplica ${b} por sí mismo ${e} veces.`], t);
  }
  if (lv === 2) {
    const a = randInt(rng, 2, 5);
    const m = randInt(rng, 2, 6);
    const n = randInt(rng, 2, 6);
    return pick(rng, [
      () => mc(rng, `${a}^${m} · ${a}^${n} = ?`, `${a}^${m + n}`, [`${a}^${m * n}`, `${a * a}^${m + n}`, `${a}^${Math.abs(m - n)}`, `${a * 2}^${m + n}`], ['Misma base: usa la regla del producto de potencias.', 'Los exponentes se combinan.', '¿Se suman o se multiplican?'], t),
      () => mc(rng, `(${a}^${m})^${n} = ?`, `${a}^${m * n}`, [`${a}^${m + n}`, `${a}^${m ** 2}`, `${a * n}^${m}`, `${a}^${Math.abs(m - n)}`], ['Potencia de una potencia.', 'Los exponentes se combinan de otra forma.', '¿Se suman o se multiplican?'], t)
    ])();
  }
  const b = pick(rng, [2, 3, 5, 6, 7]);
  let k = randInt(rng, 2, 9);
  if (k === b) k += 1;
  return mc(rng, `√(${k * k * b}) = ?`, `${k}√${b}`, [`${k * b}√${b}`, `${k}√${k}`, `${k * k}√${b}`, `${b}√${k}`], ['Busca un cuadrado perfecto que divida al número.', 'Saca su raíz fuera del radical.', 'Lo que queda dentro es el factor sin cuadrado.'], t);
};

const geometria: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.geometria;
  if (lv === 0) {
    const a = randInt(rng, 3, 12);
    const b = randInt(rng, 2, 9);
    return pick(rng, [
      () => mc(rng, `Un rectángulo mide ${a} cm por ${b} cm. ¿Cuál es su perímetro?`, `${2 * (a + b)} cm`, [`${a * b} cm`, `${a + b} cm`, `${2 * a * b} cm`, `${2 * (a + b) + 2} cm`], ['El perímetro es el contorno.', 'Suma todos los lados.', 'Hay dos lados de cada medida.'], t),
      () => mc(rng, `Un rectángulo mide ${a} cm por ${b} cm. ¿Cuál es su área?`, `${a * b} cm²`, [`${2 * (a + b)} cm²`, `${a + b} cm²`, `${a * b + a} cm²`, `${a * b - b} cm²`], ['El área mide la superficie.', 'Multiplica largo por ancho.', 'Usa unidades cuadradas.'], t)
    ])();
  }
  if (lv === 1) {
    const b = randInt(rng, 4, 14);
    const h = randInt(rng, 3, 10) * 2;
    const r = randInt(rng, 2, 9);
    return pick(rng, [
      () => mc(rng, `Área de un triángulo de base ${b} y altura ${h}`, S((b * h) / 2), near(rng, (b * h) / 2, 4).concat([S(b * h)]), ['Es la mitad de un rectángulo.', 'Multiplica base por altura.', 'Divide entre dos.'], t),
      () => mc(rng, `Área de un círculo de radio ${r}`, `${r * r}π`, [`${2 * r}π`, `${r}π`, `${r * r * 2}π`, `${r * r}`], ['Se usa π y el radio.', 'A = π·r².', 'Eleva el radio al cuadrado.'], t)
    ])();
  }
  if (lv === 2) {
    const trip = pick(rng, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [6, 8, 10], [7, 24, 25]]);
    const r = randInt(rng, 2, 6);
    const h = randInt(rng, 4, 10);
    return pick(rng, [
      () => mc(rng, `Un triángulo rectángulo tiene catetos ${trip[0]} y ${trip[1]}. ¿Cuánto mide la hipotenusa?`, S(trip[2]), near(rng, trip[2], 3).concat([S(trip[0] + trip[1])]), ['Usa el teorema de Pitágoras.', 'c² = a² + b².', 'Saca la raíz cuadrada al final.'], t),
      () => mc(rng, `Volumen de un cilindro de radio ${r} y altura ${h}`, `${r * r * h}π`, [`${2 * r * h}π`, `${r * h}π`, `${(r * r * h) / 3}π`, `${r * r}π`], ['Volumen = área de la base × altura.', 'La base es un círculo.', 'V = π·r²·h.'], t)
    ])();
  }
  const r = pick(rng, [3, 6]);
  const h3 = randInt(rng, 3, 9) * 3;
  const r3 = randInt(rng, 2, 7);
  const l = randInt(rng, 2, 9);
  const x1 = randInt(rng, 0, 4);
  const y1 = randInt(rng, 0, 4);
  const tri = pick(rng, [[3, 4, 5], [5, 12, 13], [6, 8, 10]]);
  return pick(rng, [
    () => mc(rng, `Volumen de una esfera de radio ${r}`, `${(4 * r ** 3) / 3}π`, [`${4 * r * r}π`, `${r ** 3}π`, `${(r ** 3) / 3}π`, `${(4 * r ** 3) / 3}`], ['Fórmula con π y el cubo del radio.', 'V = (4/3)·π·r³.', `Calcula ${r}³ primero.`], t),
    () => mc(rng, `Volumen de un cono de radio ${r3} y altura ${h3}`, `${(r3 * r3 * h3) / 3}π`, [`${r3 * r3 * h3}π`, `${(r3 * h3) / 3}π`, `${(2 * r3 * h3) / 3}π`, `${(r3 * r3 * h3) / 2}π`], ['Compáralo con un cilindro de igual base y altura.', 'Es una fracción del cilindro.', 'V = (1/3)·π·r²·h.'], t),
    () => mc(rng, `Diagonal de un cubo de arista ${l}`, `${l}√3`, [`${l}√2`, `${3 * l}`, `${l * l}√3`, `${l}√6`], ['Aplica Pitágoras dos veces.', 'Primero la diagonal de una cara.', 'd = a√3.'], t),
    () => mc(rng, `Distancia entre (${x1}, ${y1}) y (${x1 + tri[0]}, ${y1 + tri[1]})`, S(tri[2]), near(rng, tri[2], 3).concat([S(tri[0] + tri[1])]), ['Forma un triángulo rectángulo con los ejes.', 'd² = Δx² + Δy².', 'Saca la raíz al final.'], t),
    () => mc(rng, `Área de la superficie de una esfera de radio ${r}`, `${4 * r * r}π`, [`${(4 * r ** 3) / 3}π`, `${2 * r * r}π`, `${r * r}π`, `${4 * r}π`], ['No es el volumen.', 'Es una superficie.', 'A = 4·π·r².'], t)
  ])();
};

const trigonometria: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.trigonometria;
  const vals: Record<string, string> = { '30': '1/2', '45': '√2/2', '60': '√3/2' };
  const pool = ['1/2', '√2/2', '√3/2', '1', '0'];
  if (lv <= 1) {
    const ang = pick(rng, ['30', '45', '60']);
    const fn = pick(rng, ['sen', 'cos']);
    const ans = fn === 'sen' ? vals[ang] : vals[ang === '30' ? '60' : ang === '60' ? '30' : '45'];
    return mc(rng, `${fn}(${ang}°) = ?`, ans, pool.filter((p) => p !== ans), ['Recuerda los triángulos notables 30-60-90 y 45-45-90.', fn === 'sen' ? 'El seno de 30° es el menor y crece hasta 60°.' : 'El coseno hace lo contrario al seno.', 'Compara con el valor del ángulo complementario.'], t);
  }
  if (lv === 2) {
    const pair = pick(rng, [['0°', '0'], ['90°', '1'], ['180°', '0'], ['45°', '1']]);
    const fn = pair[0] === '45°' ? 'tan' : pick(rng, ['sen']);
    return mc(rng, `${fn}(${pair[0]}) = ?`, pair[1], ['0', '1', '−1', '1/2'].filter((x) => x !== pair[1]), ['Ubica el ángulo en el círculo unitario.', 'El seno es la coordenada y; la tangente es sen/cos.', 'Observa el punto correspondiente.'], t);
  }
  const conv = pick(rng, [[60, 'π/3'], [90, 'π/2'], [180, 'π'], [45, 'π/4'], [30, 'π/6'], [120, '2π/3']]);
  return mc(rng, `Convierte ${conv[0]}° a radianes`, String(conv[1]), ['π/3', 'π/2', 'π', 'π/4', 'π/6', '2π/3', '3π/4'].filter((x) => x !== conv[1]), ['π radianes equivalen a 180°.', 'Multiplica por π/180.', 'Simplifica la fracción.'], t);
};

const logaritmos: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.logaritmos;
  const b = pick(rng, [2, 3, 5, 10]);
  const e = randInt(rng, 2, 4);
  if (lv <= 2 && rng() < 0.6) {
    return mc(rng, `log_${b}(${b ** e}) = ?`, S(e), near(rng, e), ['El logaritmo pregunta por un exponente.', `¿A qué potencia elevas ${b} para obtener ${b ** e}?`, 'Cuenta cuántas veces se multiplica la base.'], t);
  }
  if (lv === 3 && rng() < 0.5) {
    const k = randInt(rng, 2, 7);
    return mc(rng, `ln(e^${k}) = ?`, S(k), near(rng, k), ['ln es el logaritmo de base e.', 'Logaritmo y exponencial son operaciones inversas.', 'El resultado es el exponente.'], t);
  }
  const p = randInt(rng, 1, 4);
  const q = randInt(rng, 1, 4);
  return mc(rng, `log_2(${2 ** p}) + log_2(${2 ** q}) = ?`, S(p + q), near(rng, p + q), ['Calcula cada logaritmo por separado.', 'Cada uno es un exponente de base 2.', 'Suma los exponentes.'], t);
};

const funciones: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.funciones;
  const x = randInt(rng, -4, 5);
  const a = randInt(rng, 2, 6);
  const b = randInt(rng, -7, 7);
  if (lv <= 1) {
    return mc(rng, `Si f(x) = ${a}x ${sgn(b)}, ¿cuánto vale f(${x})?`, S(a * x + b), near(rng, a * x + b, 4), ['Sustituye x por el número dado.', 'Usa paréntesis si el número es negativo.', 'Primero multiplica y luego suma.'], t);
  }
  if (lv === 2) {
    const x2 = randInt(rng, 1, 5);
    const m = randInt(rng, -4, 5);
    const y1 = randInt(rng, -5, 5);
    return mc(rng, `Pendiente de la recta que pasa por (0, ${y1}) y (${x2}, ${y1 + m * x2})`, S(m), near(rng, m).concat([S(y1)]), ['La pendiente es cambio en y entre cambio en x.', 'Resta las coordenadas en el mismo orden.', 'Divide.'], t);
  }
  const g = randInt(rng, 1, 4);
  const c = randInt(rng, 1, 3);
  const inner = g * x + c;
  return mc(rng, `Si f(x) = x² ${sgn(b)} y g(x) = ${g}x + ${c}, ¿cuánto vale f(g(${x}))?`, S(inner * inner + b), near(rng, inner * inner + b, 6).concat([S(g * (x * x + b) + c)]), ['Primero calcula la función interior.', 'El resultado se sustituye en la exterior.', 'Cuida el orden: f(g(x)) empieza por g.'], t);
};

const limites: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.limites;
  const a = randInt(rng, 1, 5);
  const b = randInt(rng, -4, 5);
  const c = randInt(rng, -5, 5);
  if (lv <= 2 && rng() < 0.5) {
    return mc(rng, `lím x→${a} de (x² ${sgn(b)}x ${sgn(c)})`, S(a * a + b * a + c), near(rng, a * a + b * a + c, 4), ['Es un polinomio: es continuo.', 'Puedes sustituir directamente.', 'Calcula con cuidado los signos.'], t);
  }
  if (lv <= 2 || rng() < 0.4) {
    return mc(rng, `lím x→${a} de (x² − ${a * a}) / (x − ${a})`, S(2 * a), near(rng, 2 * a, 3).concat(['0', 'No existe']), ['Sustituir da 0/0: indeterminación.', 'Factoriza el numerador como diferencia de cuadrados.', 'Cancela el factor común y luego sustituye.'], t);
  }
  const p = randInt(rng, 1, 6);
  const q = randInt(rng, 2, 6);
  const ans = fmt(frac(p, q));
  return mc(rng, `lím x→∞ de (${p}x ${sgn(b)}) / (${q}x ${sgn(c)})`, ans, [fmt(frac(q, p)), '0', '∞', fmt(frac(p + 1, q))], ['Compara los términos de mayor grado.', 'Divide numerador y denominador entre x.', 'Los términos con 1/x tienden a 0.'], t);
};

const derivadas: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.derivadas;
  const a = randInt(rng, 2, 6);
  const n = randInt(rng, 2, 5);
  const b = randInt(rng, 1, 6);
  const k = randInt(rng, 2, 5);
  if (lv <= 1) {
    return mc(rng, `Derivada de f(x) = ${a}x^${n}`, `${a * n}x^${n - 1}`, [`${a}x^${n - 1}`, `${a * n}x^${n}`, `${n}x^${n - 1}`, `${a * (n - 1)}x^${n - 1}`], ['Regla de la potencia.', 'El exponente pasa multiplicando al coeficiente.', 'Al exponente se le resta 1.'], t);
  }
  if (lv === 2) {
    const x0 = randInt(rng, 1, 4);
    return mc(rng, `Si f(x) = ${a}x² ${sgn(b)}x, ¿cuánto vale f′(${x0})?`, S(2 * a * x0 + b), near(rng, 2 * a * x0 + b, 3).concat([S(a * x0 * x0 + b * x0)]), ['Deriva primero la función.', 'Luego sustituye x por el valor.', 'No evalúes f, evalúa f′.'], t);
  }
  return pick(rng, [
    () => mc(rng, `Derivada de f(x) = sen(${k}x)`, `${k}cos(${k}x)`, [`cos(${k}x)`, `−${k}cos(${k}x)`, `${k}sen(${k}x)`, `−${k}sen(${k}x)`], ['Es una composición: regla de la cadena.', 'Deriva la función exterior y multiplica por la derivada de la interior.', 'La derivada de sen es cos.'], t),
    () => mc(rng, `Derivada de f(x) = (${a}x ${sgn(b)})^${n}`, `${n * a}(${a}x ${sgn(b)})^${n - 1}`, [`${n}(${a}x ${sgn(b)})^${n - 1}`, `${a}(${a}x ${sgn(b)})^${n - 1}`, `${n * a}(${a}x ${sgn(b)})^${n}`, `${n}(${a})^${n - 1}`], ['Regla de la cadena.', 'Baja el exponente y multiplica por la derivada del interior.', 'No olvides el factor del interior.'], t),
    () => mc(rng, `Derivada de f(x) = e^(${k}x)`, `${k}e^(${k}x)`, [`e^(${k}x)`, `${k}xe^(${k - 1})`, `e^${k}`, `${k}e^x`], ['La exponencial casi se deriva a sí misma.', 'Hay un factor extra por el interior.', 'Multiplica por la derivada de kx.'], t)
  ])();
};

const integrales: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.integrales;
  const k = randInt(rng, 2, 6);
  const n = randInt(rng, 1, 4);
  if (lv <= 1) {
    return mc(rng, `∫ ${k}x^${n} dx = ?`, `${k}x^${n + 1}/${n + 1} + C`, [`${k * n}x^${n - 1} + C`, `${k}x^${n + 1} + C`, `x^${n + 1}/${n + 1} + C`, `${k}x^${n}/${n} + C`], ['Es lo contrario a derivar.', 'Sube el exponente en uno y divídelo entre el nuevo exponente.', 'No olvides la constante.'], t);
  }
  const a = pick(rng, [2, 3, 4, 6]);
  if (lv === 2) {
    return mc(rng, `∫ de 0 a ${a} de ${k * 2}x dx`, S(k * a * a), near(rng, k * a * a, 4).concat([S(2 * k)]), ['Encuentra una antiderivada.', 'Evalúa en el límite superior y resta el inferior.', 'El valor en 0 es 0.'], t);
  }
  const aa = pick(rng, [3, 6]);
  return mc(rng, `∫ de 0 a ${aa} de ${k}x² dx`, S((k * aa ** 3) / 3), near(rng, (k * aa ** 3) / 3, 6), ['Antiderivada de x² es x³/3.', 'Evalúa en los dos límites y resta.', 'El valor en 0 es 0.'], t);
};

const det3 = (m: number[][]): number =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

const matrices: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.matrices;
  const r = () => randInt(rng, -3, 5);
  if (lv <= 1) {
    const a = [r(), r()];
    const b = [r(), r()];
    const i = randInt(rng, 0, 1);
    return mc(rng, `Si A = [${a.join(', ')}] y B = [${b.join(', ')}] son filas, ¿cuánto vale la posición ${i + 1} de A + B?`, S(a[i] + b[i]), near(rng, a[i] + b[i], 3), ['Suma elemento con elemento.', 'Toma la misma posición en ambas.', 'Suma con cuidado los signos.'], t);
  }
  if (lv === 2) {
    const [a, b, c, d] = [r(), r(), r(), r()];
    const det = a * d - b * c;
    return mc(rng, `Determinante de [[${a}, ${b}], [${c}, ${d}]]`, S(det), near(rng, det, 5).concat([S(a * d + b * c)]), ['Diagonal principal menos diagonal secundaria.', 'Multiplica cada diagonal.', 'Resta en ese orden.'], t);
  }
  return pick(rng, [
    () => {
      const m = Array.from({ length: 3 }, () => [randInt(rng, -2, 4), randInt(rng, -2, 4), randInt(rng, -2, 4)]);
      const d = det3(m);
      return mc(rng, `Determinante de [[${m[0].join(', ')}], [${m[1].join(', ')}], [${m[2].join(', ')}]]`, S(d), near(rng, d, 6), ['Usa expansión por cofactores o la regla de Sarrus.', 'Cuida los signos alternados.', 'Revisa cada producto antes de sumar.'], t);
    },
    () => {
      const A = [[r(), r()], [r(), r()]];
      const B = [[r(), r()], [r(), r()]];
      const v = A[0][0] * B[0][1] + A[0][1] * B[1][1];
      return mc(rng, `Si A = [[${A[0].join(', ')}], [${A[1].join(', ')}]] y B = [[${B[0].join(', ')}], [${B[1].join(', ')}]], ¿cuánto vale la entrada (1,2) de A·B?`, S(v), near(rng, v, 5), ['Fila 1 de A por columna 2 de B.', 'Multiplica elemento a elemento.', 'Suma los productos.'], t);
    }
  ])();
};

const vectores: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.vectores;
  const r = () => randInt(rng, -3, 5);
  const u = [r(), r()];
  const v = [r(), r()];
  if (lv <= 1) {
    return mc(rng, `Si u = (${u.join(', ')}) y v = (${v.join(', ')}), ¿cuál es u + v?`, `(${u[0] + v[0]}, ${u[1] + v[1]})`, [`(${u[0] - v[0]}, ${u[1] - v[1]})`, `(${u[0] * v[0]}, ${u[1] * v[1]})`, `(${u[0] + v[0]}, ${u[1] - v[1]})`, `(${u[1] + v[1]}, ${u[0] + v[0]})`], ['Se suman componente a componente.', 'Primera con primera, segunda con segunda.', 'Escribe el resultado como pareja.'], t);
  }
  if (lv === 2) {
    const trip = pick(rng, [[3, 4, 5], [6, 8, 10], [5, 12, 13]]);
    return mc(rng, `Magnitud del vector (${trip[0]}, ${trip[1]})`, S(trip[2]), near(rng, trip[2], 3).concat([S(trip[0] + trip[1])]), ['Es la longitud del vector.', 'Usa Pitágoras con sus componentes.', 'Saca la raíz cuadrada.'], t);
  }
  const w = [r(), r(), r()];
  const z = [r(), r(), r()];
  const dot = w[0] * z[0] + w[1] * z[1] + w[2] * z[2];
  return pick(rng, [
    () => mc(rng, `Producto punto de (${w.join(', ')}) y (${z.join(', ')})`, S(dot), near(rng, dot, 5), ['Multiplica componente a componente.', 'Después suma los tres productos.', 'El resultado es un número, no un vector.'], t),
    () => mc(rng, `Componente k del producto cruz de (${u[0]}, ${u[1]}, 0) y (${v[0]}, ${v[1]}, 0)`, S(u[0] * v[1] - u[1] * v[0]), near(rng, u[0] * v[1] - u[1] * v[0], 5).concat([S(u[0] * v[0] + u[1] * v[1])]), ['Solo sobrevive la componente k.', 'Se calcula como un determinante 2×2.', 'x₁y₂ − y₁x₂.'], t)
  ])();
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const simplify = (n: number, d: number): string => fmt(frac(n, d));
const choose = (n: number, k: number): number => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
};

const probabilidad: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.probabilidad;
  if (lv <= 1) {
    const red = randInt(rng, 1, 6);
    const blue = randInt(rng, 2, 8);
    const total = red + blue;
    return mc(rng, `Una bolsa tiene ${red} canicas rojas y ${blue} azules. ¿Cuál es la probabilidad de sacar una roja?`, simplify(red, total), [simplify(blue, total), simplify(red, blue), simplify(1, total), simplify(red + 1, total)], ['Probabilidad = casos favorables / casos totales.', 'Cuenta cuántas canicas hay en total.', 'Simplifica la fracción.'], t);
  }
  if (lv === 2) {
    const s = randInt(rng, 3, 11);
    const ways = s <= 7 ? s - 1 : 13 - s;
    return mc(rng, `Se lanzan dos dados. ¿Probabilidad de que la suma sea ${s}?`, simplify(ways, 36), [simplify(ways + 1, 36), simplify(ways, 12), simplify(1, 6), simplify(ways - 1 || 1, 36)], ['Hay 36 resultados posibles.', 'Cuenta las parejas que suman lo pedido.', 'Divide entre 36 y simplifica.'], t);
  }
  const n = randInt(rng, 6, 10);
  const r = randInt(rng, 2, 4);
  return pick(rng, [
    () => mc(rng, `Se lanzan 3 monedas. ¿Probabilidad de exactamente 2 caras?`, '3/8', ['1/4', '1/2', '1/8', '2/3'], ['Hay 2³ resultados equiprobables.', 'Cuenta de cuántas formas salen 2 caras.', 'Casos favorables entre casos totales.'], t),
    () => mc(rng, `Una urna tiene ${r} bolas rojas y ${n - r} azules. Se sacan 2 sin reemplazo. ¿Probabilidad de que ambas sean rojas?`, simplify(r * (r - 1), n * (n - 1)), [simplify(r * r, n * n), simplify(r, n), simplify(2 * r, n * (n - 1)), simplify(r * (r + 1), n * (n - 1))], ['Los eventos son dependientes.', 'Multiplica la probabilidad de la 1.ª por la de la 2.ª.', 'Después de sacar una roja, bajan el total y las rojas.'], t)
  ])();
};

const estadistica: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.estadistica;
  const len = lv === 0 ? 5 : 6;
  const list = Array.from({ length: len }, () => randInt(rng, 2, 15));
  const sum = list.reduce((a, b) => a + b, 0);
  const adj = list.slice();
  adj[0] += (len - (sum % len)) % len;
  const total = adj.reduce((a, b) => a + b, 0);
  const mean = total / len;
  const sorted = adj.slice().sort((a, b) => a - b);
  const median = len % 2 ? sorted[(len - 1) / 2] : (sorted[len / 2 - 1] + sorted[len / 2]) / 2;
  if (lv <= 1) {
    return pick(rng, [
      () => mc(rng, `Media de ${adj.join(', ')}`, S(mean), near(rng, mean, 2), ['Suma todos los datos.', 'Divide entre cuántos son.', 'Comprueba que quede entre el mínimo y el máximo.'], t),
      () => mc(rng, `Rango de ${adj.join(', ')}`, S(sorted[len - 1] - sorted[0]), near(rng, sorted[len - 1] - sorted[0], 3), ['El rango mide la dispersión total.', 'Identifica el mayor y el menor.', 'Réstalos.'], t)
    ])();
  }
  if (lv === 2) {
    return mc(rng, `Mediana de ${adj.join(', ')}`, S(median), near(rng, median, 2).concat([S(mean)]), ['Ordena los datos de menor a mayor.', 'Busca el valor central.', 'Si hay dos centrales, promédialos.'], t);
  }
  let data: number[] = [];
  let variance = 0;
  for (let g = 0; g < 400; g++) {
    data = Array.from({ length: 4 }, () => randInt(rng, 1, 9));
    const m = data.reduce((a, b) => a + b, 0) / 4;
    if (!Number.isInteger(m)) continue;
    const v = data.reduce((a, b) => a + (b - m) ** 2, 0) / 4;
    if (Number.isInteger(v) && v > 0) {
      variance = v;
      break;
    }
  }
  if (variance === 0) data = [2, 4, 4, 6], variance = 2;
  return mc(rng, `Varianza poblacional de ${data.join(', ')}`, S(variance), near(rng, variance, 2), ['Calcula primero la media.', 'Eleva al cuadrado cada desviación respecto a la media.', 'Promedia esos cuadrados.'], t);
};

const combinatoria: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.combinatoria;
  if (lv <= 1) {
    const n = randInt(rng, 3, 6);
    const f = Array.from({ length: n }, (_, i) => i + 1).reduce((a, b) => a * b, 1);
    return mc(rng, `¿De cuántas maneras se pueden ordenar ${n} libros distintos en un estante?`, S(f), near(rng, f, 10).concat([S(n * n)]), ['Importa el orden.', 'Para el primer lugar hay n opciones, para el siguiente una menos.', 'Es n factorial.'], t);
  }
  const n = randInt(rng, 5, 9);
  const k = randInt(rng, 2, 3);
  if (lv === 2) {
    const c = choose(n, k);
    return mc(rng, `¿De cuántas formas se eligen ${k} personas de un grupo de ${n}?`, S(c), near(rng, c, 5).concat([S(c * 2)]), ['No importa el orden de elección.', 'Es una combinación.', 'C(n,k) = n! / (k!(n−k)!).'], t);
  }
  const p = (() => {
    let r = 1;
    for (let i = 0; i < k; i++) r *= n - i;
    return r;
  })();
  return mc(rng, `¿Cuántas claves distintas de ${k} letras se forman con ${n} letras distintas sin repetir (importa el orden)?`, S(p), near(rng, p, 6).concat([S(choose(n, k))]), ['Importa el orden: es una permutación.', 'P(n,k) = n·(n−1)·…', 'Multiplica k factores decrecientes.'], t);
};

const divisibilidad: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.divisibilidad;
  const g = randInt(rng, 2, lv === 0 ? 6 : 12);
  const a = g * randInt(rng, 2, 6);
  let b = g * randInt(rng, 2, 6);
  if (a === b) b += g;
  const d = gcd(a, b);
  const l = (a * b) / d;
  if (lv <= 1 && rng() < 0.5) {
    return mc(rng, `MCD de ${a} y ${b}`, S(d), near(rng, d, 3).concat([S(l)]), ['Es el mayor número que divide a ambos.', 'Factoriza los dos números.', 'Toma los factores comunes con el menor exponente.'], t);
  }
  if (lv >= 2 && rng() < 0.3) {
    const primes = [53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
    const p = pick(rng, primes);
    const comps = [p - 2, p + 1, p + 3].map((x) => (x % 2 && !primes.includes(x) ? x : x + 1)).filter((x) => !primes.includes(x));
    return mc(rng, '¿Cuál de estos números es primo?', S(p), comps.slice(0, 3).map(S).concat([S(p * 2 + 1)]), ['Un primo solo tiene dos divisores.', 'Prueba dividir entre primos pequeños.', 'Con probar hasta la raíz cuadrada basta.'], t);
  }
  return mc(rng, `MCM de ${a} y ${b}`, S(l), near(rng, l, 6).concat([S(a * b)]), ['Es el menor múltiplo común.', 'Factoriza y toma factores comunes y no comunes con el mayor exponente.', 'También: producto entre MCD.'], t);
};

const conjuntos: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.conjuntos;
  const both = randInt(rng, 2, 10);
  const onlyA = randInt(rng, 3, 15);
  const onlyB = randInt(rng, 3, 15);
  const a = onlyA + both;
  const b = onlyB + both;
  if (lv <= 1) {
    return mc(rng, `|A| = ${a}, |B| = ${b} y |A ∩ B| = ${both}. ¿Cuánto vale |A ∪ B|?`, S(a + b - both), near(rng, a + b - both, 3).concat([S(a + b)]), ['No cuentes dos veces la intersección.', 'Suma y corrige.', 'Resta la parte común una vez.'], t);
  }
  const total = a + b - both + randInt(rng, 2, 9);
  return mc(rng, `En un grupo de ${total}, ${a} practican fútbol, ${b} natación y ${both} ambos. ¿Cuántos no practican ninguno?`, S(total - (a + b - both)), near(rng, total - (a + b - both), 3), ['Usa un diagrama de Venn.', 'Calcula cuántos practican al menos uno.', 'Resta ese número del total.'], t);
};

const complejos: Gen = (lv, rng) => {
  const t = TOPIC_LABEL.complejos;
  const [a, b, c, d] = [randInt(rng, -4, 5), randInt(rng, 1, 5), randInt(rng, -3, 5), randInt(rng, 1, 5)];
  const fmtC = (re: number, im: number): string => `${re}${im < 0 ? ' − ' : ' + '}${Math.abs(im) === 1 ? '' : Math.abs(im)}i`;
  if (lv <= 2) {
    return mc(rng, `(${fmtC(a, b)}) + (${fmtC(c, d)}) = ?`, fmtC(a + c, b + d), [fmtC(a + c, b - d), fmtC(a - c, b + d), fmtC(a * c, b * d), fmtC(a + c, b * d)], ['Suma parte real con parte real.', 'Suma parte imaginaria con parte imaginaria.', 'Escribe el resultado como a + bi.'], t);
  }
  return pick(rng, [
    () => mc(rng, `(${fmtC(a, b)})(${fmtC(c, d)}) = ?`, fmtC(a * c - b * d, a * d + b * c), [fmtC(a * c + b * d, a * d + b * c), fmtC(a * c - b * d, a * d - b * c), fmtC(a * c, b * d), fmtC(a * c - b * d, a * d)], ['Distribuye como en un binomio.', 'Recuerda que i² = −1.', 'Agrupa partes reales y partes imaginarias.'], t),
    () => {
      const trip = pick(rng, [[3, 4, 5], [5, 12, 13], [6, 8, 10]]);
      return mc(rng, `Módulo de ${trip[0]} + ${trip[1]}i`, S(trip[2]), near(rng, trip[2], 3).concat([S(trip[0] + trip[1])]), ['El módulo es la distancia al origen.', '√(a² + b²).', 'Calcula la suma de cuadrados primero.'], t);
    }
  ])();
};

const GENERATORS: Partial<Record<TopicKey, Gen>> = {
  aritmetica,
  fracciones,
  porcentajes,
  algebra,
  sistemas,
  cuadraticas,
  polinomios,
  exponentes,
  geometria,
  trigonometria,
  logaritmos,
  funciones,
  limites,
  derivadas,
  integrales,
  matrices,
  vectores,
  probabilidad,
  estadistica,
  combinatoria,
  divisibilidad,
  conjuntos,
  complejos
};

export function hasTopicGenerator(key: TopicKey): boolean {
  return Boolean(GENERATORS[key]);
}

export function topicQuestion(key: TopicKey, level: Level, rng: Rng): Question | null {
  const g = GENERATORS[key];
  if (!g) return null;
  return g(lvIndex(level), rng);
}

const CONCEPTS: Partial<Record<TopicKey, [string, string, [string, string, string], [string, string, string]][]>> = {
  derivadas: [
    ['La derivada de una función en un punto representa…', 'La pendiente de la recta tangente en ese punto', ['El área bajo la curva', 'El valor máximo de la función', 'La distancia al origen'], ['Es una razón de cambio instantánea.', 'Se interpreta con una recta que toca la curva.', 'Tangente igual a pendiente.']],
    ['Si f′(x) > 0 en un intervalo, entonces f es…', 'Creciente en ese intervalo', ['Decreciente', 'Constante', 'Siempre positiva'], ['Piensa en el signo de la pendiente.', 'Pendiente positiva sube.', 'Crece de izquierda a derecha.']]
  ],
  integrales: [
    ['La integral definida de f entre a y b puede interpretarse como…', 'El área con signo entre la curva y el eje x', ['La pendiente en a', 'El valor máximo de f', 'La longitud del intervalo'], ['Suma de rebanadas muy delgadas.', 'Se relaciona con áreas.', 'El signo importa.']],
    ['La integral indefinida incluye una constante C porque…', 'Hay infinitas antiderivadas que difieren en una constante', ['Es un error de redondeo', 'C es el límite superior', 'Así lo pide el profesor'], ['Derivar elimina las constantes.', 'Varias funciones tienen la misma derivada.', 'Todas difieren en un número fijo.']]
  ],
  limites: [
    ['Decir que lím x→a f(x) = L significa que…', 'f(x) se acerca a L cuando x se acerca a a', ['f(a) siempre es L', 'f no está definida en a', 'x es igual a L'], ['Se habla de acercarse, no de llegar.', 'No importa el valor exacto en a.', 'Es una tendencia.']]
  ],
  probabilidad: [
    ['Dos eventos son independientes si…', 'Que ocurra uno no cambia la probabilidad del otro', ['No pueden ocurrir juntos', 'Tienen la misma probabilidad', 'Suman 1'], ['Piensa en lanzar una moneda dos veces.', 'Uno no influye en el otro.', 'P(A y B) = P(A)·P(B).']],
    ['La probabilidad de un evento siempre está entre…', '0 y 1', ['−1 y 1', '0 y 100', '1 y 10'], ['0 es imposible.', 'Un valor es seguro.', 'Fracciones o decimales.']]
  ],
  estadistica: [
    ['La mediana es…', 'El valor central de los datos ordenados', ['El promedio de los datos', 'El dato que más se repite', 'La diferencia entre máximo y mínimo'], ['Hay que ordenar primero.', 'Divide los datos en dos mitades.', 'No se afecta mucho por valores extremos.']]
  ],
  vectores: [
    ['Si el producto punto de dos vectores no nulos es 0, entonces…', 'Son perpendiculares', ['Son paralelos', 'Son iguales', 'Tienen la misma magnitud'], ['Relaciónalo con el coseno del ángulo.', 'cos 90° = 0.', 'Forman ángulo recto.']]
  ],
  geometria: [
    ['El teorema de Pitágoras se aplica a…', 'Triángulos rectángulos', ['Cualquier triángulo', 'Círculos', 'Cuadrados únicamente'], ['Necesita un ángulo especial.', 'Ese ángulo mide 90°.', 'a² + b² = c².']]
  ],
  funciones: [
    ['Una función asigna a cada entrada…', 'Exactamente una salida', ['Dos salidas', 'Ninguna salida', 'Una salida o más'], ['Piensa en la prueba de la recta vertical.', 'No puede haber dos salidas para una entrada.', 'Una única salida.']]
  ],
  algebra: [
    ['Resolver una ecuación significa…', 'Encontrar los valores de la incógnita que la hacen verdadera', ['Simplificarla', 'Sumar ambos lados', 'Graficarla siempre'], ['Busca valores que la cumplan.', 'Sustituye para comprobar.', 'La igualdad debe mantenerse.']]
  ],
  trigonometria: [
    ['La identidad fundamental de la trigonometría es…', 'sen²θ + cos²θ = 1', ['sen θ + cos θ = 1', 'sen θ · cos θ = 1', 'tan θ = sen θ + cos θ'], ['Viene del círculo unitario.', 'Involucra cuadrados.', 'Pitágoras en el círculo.']]
  ],
  logaritmos: [
    ['log(a·b) es igual a…', 'log a + log b', ['log a · log b', 'log a − log b', 'a · log b'], ['Los logaritmos convierten productos.', 'En sumas.', 'Es una propiedad básica.']]
  ],
  fracciones: [
    ['Para sumar fracciones con distinto denominador hay que…', 'Encontrar un denominador común', ['Sumar los denominadores', 'Multiplicar los numeradores', 'Restar los denominadores'], ['Las partes deben ser del mismo tamaño.', 'Busca un múltiplo común.', 'Convierte y luego suma.']]
  ],
  combinatoria: [
    ['En una combinación…', 'No importa el orden de los elementos', ['Importa el orden', 'Se repiten siempre', 'Se usan todos los elementos'], ['Piensa en elegir un equipo.', 'Elegir A y B es igual que B y A.', 'El orden no cuenta.']]
  ],
  matrices: [
    ['Una matriz cuadrada es invertible si y solo si…', 'Su determinante es distinto de cero', ['Su traza es cero', 'Todos sus elementos son positivos', 'Es simétrica'], ['Relaciona invertibilidad con un escalar.', 'Si det = 0 es singular.', 'Mira el determinante.']],
    ['Una operación elemental de fila NO incluye…', 'Elevar al cuadrado una fila', ['Intercambiar dos filas', 'Multiplicar una fila por un escalar no nulo', 'Sumar a una fila un múltiplo de otra'], ['Son tres tipos.', 'Todas conservan las soluciones.', 'Una de las opciones no es lineal.']]
  ],
  complejos: [
    ['La unidad imaginaria i cumple…', 'i² = −1', ['i² = 1', 'i = −1', 'i² = 0'], ['Es la raíz de −1.', 'Su cuadrado es negativo.', 'Ese valor es −1.']]
  ],
  porcentajes: [
    ['Calcular el 25% de una cantidad equivale a…', 'Dividirla entre 4', ['Dividirla entre 2', 'Multiplicarla por 25', 'Restarle 25'], ['25% es un cuarto.', 'Un cuarto es dividir en 4 partes.', 'No se resta, se divide.']]
  ],
  cuadraticas: [
    ['El discriminante negativo indica que la ecuación cuadrática…', 'No tiene raíces reales', ['Tiene dos raíces reales', 'Tiene una raíz doble', 'No tiene solución compleja'], ['Está dentro de la raíz cuadrada.', 'Raíz de negativo no es real.', 'Pero sí hay soluciones complejas.']]
  ],
  exponentes: [
    ['Cualquier número distinto de cero elevado a la 0 es…', '1', ['0', 'El mismo número', 'Indefinido'], ['Piensa en a^n / a^n.', 'Se simplifica con la regla de la división.', 'Da el neutro de la multiplicación.']]
  ],
  polinomios: [
    ['(a + b)² es igual a…', 'a² + 2ab + b²', ['a² + b²', 'a² − b²', '2a + 2b'], ['Es un producto notable.', 'Hay un término del medio.', 'No se distribuye el cuadrado.']]
  ],
  divisibilidad: [
    ['Un número primo es aquel que…', 'Tiene exactamente dos divisores: 1 y él mismo', ['Es impar', 'Es mayor que 10', 'No tiene divisores'], ['El 2 es primo.', 'No es cuestión de ser impar.', 'Cuenta sus divisores.']]
  ],
  conjuntos: [
    ['La unión de dos conjuntos contiene…', 'Los elementos que están en al menos uno de ellos', ['Solo los elementos comunes', 'Los elementos que no están en ninguno', 'Solo los de A'], ['Une todo.', 'Sin repetir.', 'Pertenecer a A o a B.']]
  ],
  sistemas: [
    ['Un sistema de dos ecuaciones lineales sin solución corresponde a rectas…', 'Paralelas distintas', ['Que se cruzan', 'Idénticas', 'Perpendiculares'], ['No deben tocarse.', 'Tienen la misma pendiente.', 'Pero distinta ordenada.']]
  ],
  aritmetica: [
    ['En la jerarquía de operaciones se resuelve primero…', 'Lo que está entre paréntesis', ['Las sumas', 'Las restas', 'De izquierda a derecha siempre'], ['Los paréntesis agrupan.', 'Van antes que todo.', 'Luego potencias, productos y sumas.']]
  ]
};

export function conceptQuestion(key: TopicKey, rng: Rng): Question | null {
  const list = CONCEPTS[key];
  if (!list || list.length === 0) return null;
  const c = pick(rng, list);
  return mc(rng, c[0], c[1], [...c[2]], c[3], TOPIC_LABEL[key]);
}
