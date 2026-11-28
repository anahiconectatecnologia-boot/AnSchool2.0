import type {
  AIProviderName,
  ChatMessage,
  EducationLevel,
  ErrorCategory,
  TutorResponse,
  Visual3DConfig
} from '@/types/anschool';
import { dateKey, defaultProgress, type ProgressState } from '@/lib/db';

export interface DemoPreset {
  id: string;
  nivel: EducationLevel;
  titulo: string;
  tema: string;
  pasos: string[];
  indiceError: number;
  tipoError: ErrorCategory;
  pasoConError: string;
  transcripcion: string;
  hints: { 1: string; 2: string; 3: string };
  microPregunta: {
    enunciado: string;
    opciones?: string[];
    respuesta_esperada_patron: string;
  };
  patronCorreccion: string;
  mensajeExito: string;
  visual: Visual3DConfig;
}

export const PRESETS: DemoPreset[] = [
  {
    id: 'demo-primaria',
    nivel: 'primaria',
    titulo: 'Suma de fracciones',
    tema: 'Fracciones con distinto denominador',
    pasos: ['1/2 + 1/3', '= (1 + 1) / (2 + 3)', '= 2/5'],
    indiceError: 1,
    tipoError: 'fracciones',
    pasoConError: '$=\\frac{1+1}{2+3}$',
    transcripcion:
      '$\\frac{1}{2}+\\frac{1}{3}$\n$=\\frac{1+1}{2+3}$\n$=\\frac{2}{5}$',
    hints: {
      1: 'Muy bien, escribiste todos tus pasos. Piensa en esto: un medio y un tercio son **trozos de distinto tamaño**. ¿Se pueden juntar trozos de distinto tamaño y contarlos como si fueran iguales? Mira las barras de colores: ¿en cuántas partes iguales está dividida cada una?',
      2: 'Fíjate en tu segunda línea: sumaste $2+3$ abajo. Cuando sumas $\\frac{1}{2}+\\frac{1}{3}$, ¿los denominadores se suman o primero se hacen *iguales*? ¿Qué número cabe exactamente en 2 y en 3 partes a la vez?',
      3: 'Vamos con un paso pequeño. Para sumar necesitamos trozos del mismo tamaño, es decir, un denominador común de 2 y 3. Contesta solo esto:'
    },
    microPregunta: {
      enunciado: '¿Cuál es el menor número que es múltiplo de $2$ y de $3$ a la vez?',
      opciones: ['5', '6', '12'],
      respuesta_esperada_patron: '^\\s*6\\s*$'
    },
    patronCorreccion: '\\b6\\b|sextos|3\\s*/\\s*6|2\\s*/\\s*6',
    mensajeExito:
      '¡Eso es! Con denominador $6$ los trozos ya son del mismo tamaño: $\\frac{1}{2}=\\frac{3}{6}$ y $\\frac{1}{3}=\\frac{2}{6}$. ¿Qué haces ahora con los numeradores y qué pasa con el denominador? Escribe tu siguiente paso.',
    visual: {
      sceneType: 'fraction_blocks',
      title: 'Barras de fracciones: ½, ⅓ y tu resultado',
      formula: '\\frac{1}{2}+\\frac{1}{3}',
      parameters: { num1: 1, den1: 2, num2: 1, den2: 3, wrongNum: 2, wrongDen: 5 },
      highlightErrorPoint: [0.4, 0, 0],
      labelError: '¿Cabe 2/5 aquí?'
    }
  },
  {
    id: 'demo-secundaria',
    nivel: 'secundaria',
    titulo: 'Ecuación con paréntesis',
    tema: 'Ecuaciones lineales y ley de signos',
    pasos: ['2(x + 3) - (x - 4) = 15', '2x + 6 - x - 4 = 15', 'x + 2 = 15', 'x = 13'],
    indiceError: 1,
    tipoError: 'signos',
    pasoConError: '$2x+6-x-4=15$',
    transcripcion:
      '$2(x+3)-(x-4)=15$\n$2x+6-x-4=15$\n$x+2=15$\n$x=13$',
    hints: {
      1: 'Vas muy ordenado. Revisa cómo afecta **el signo negativo que está antes del paréntesis** a todos los términos que hay dentro de él. ¿Qué propiedad estás usando al quitar paréntesis?',
      2: 'Mira tu segunda línea, justo en la parte $-x-4$. Cuando el signo $-$ multiplica a $(x-4)$, ¿qué le pasa a *cada* término de adentro? ¿Qué debería quedar en lugar de $-4$?',
      3: 'Hagamos solo ese pedacito: $-(x-4)=-1\\cdot x+(-1)\\cdot(-4)$. Completa:'
    },
    microPregunta: {
      enunciado: '$-(x-4)$ equivale a $-x$ más ¿qué número?',
      opciones: ['-4', '+4'],
      respuesta_esperada_patron: '^\\s*\\+?\\s*4\\s*$'
    },
    patronCorreccion: '-\\s*x\\s*\\+\\s*4|x\\s*\\+\\s*10|\\+\\s*4\\s*=',
    mensajeExito:
      '¡Exacto! El signo se reparte a **todos** los términos del paréntesis: $-(x-4)=-x+4$. Reescribe ahora la línea completa desde ahí y dime a qué ecuación sencilla llegas.',
    visual: {
      sceneType: 'cartesian_plot',
      title: 'Lado izquierdo $2(x+3)-(x-4)$ frente al nivel 15',
      formula: 'y=2(x+3)-(x-4)',
      parameters: { kind: 0, a: 1, b: 10, range: 16, level: 15 },
      highlightErrorPoint: [13, 23, 0],
      labelError: 'Con x = 13 la recta no vale 15'
    }
  },
  {
    id: 'demo-preparatoria',
    nivel: 'preparatoria',
    titulo: 'Puntos críticos de un polinomio',
    tema: 'Derivadas y regla de la potencia',
    pasos: [
      'f(x) = x^3 - 3x^2 + 2',
      "f'(x) = 3x^2 - 3x",
      '3x^2 - 3x = 0',
      '3x(x - 1) = 0  ->  x = 0, x = 1'
    ],
    indiceError: 1,
    tipoError: 'derivacion',
    pasoConError: "$f'(x)=3x^2-3x$",
    transcripcion:
      "$f(x)=x^3-3x^2+2$\n$f'(x)=3x^2-3x$\n$3x^2-3x=0$\n$3x(x-1)=0\\Rightarrow x=0,\\ x=1$",
    hints: {
      1: 'Tu estrategia para hallar puntos críticos es la correcta: derivar, igualar a cero y factorizar. Revisa la **regla de la potencia** en cada término: ¿se aplicó igual a $x^3$ que a $-3x^2$?',
      2: 'En tu segunda línea, el término $-3x$ viene de derivar $-3x^2$. Si $\\frac{d}{dx}x^n=nx^{n-1}$, ¿qué coeficiente multiplica a $x$ cuando $n=2$ y ya traías un $-3$?',
      3: 'Aislemos solo ese término. Aplica $\\frac{d}{dx}x^n=nx^{n-1}$ a $-3x^2$:'
    },
    microPregunta: {
      enunciado: 'Al derivar $-3x^2$, ¿qué obtienes?',
      opciones: ['-3x', '-6x', '-6x^2'],
      respuesta_esperada_patron: '^\\s*-\\s*6\\s*x\\s*$'
    },
    patronCorreccion: '-\\s*6\\s*x|3x\\s*\\(\\s*x\\s*-\\s*2\\s*\\)|x\\s*=\\s*2',
    mensajeExito:
      '¡Bien! Al derivar $-3x^2$ la potencia baja multiplicando: $2\\cdot(-3)x=-6x$. Corrige tu línea 2 y repite la factorización: ¿qué valores de $x$ anulan la derivada ahora?',
    visual: {
      sceneType: 'cartesian_plot',
      title: 'Gráfica de $f(x)=x^3-3x^2+2$',
      formula: 'f(x)=x^3-3x^2+2',
      parameters: { kind: 4, a: 1, b: -3, c: 0, d: 2, range: 4 },
      highlightErrorPoint: [1, 0, 0],
      labelError: '¿La tangente es horizontal en x = 1?'
    }
  },
  {
    id: 'demo-universidad',
    nivel: 'universidad',
    titulo: 'Producto cruz con cofactores',
    tema: 'Álgebra lineal: producto vectorial',
    pasos: [
      'a x b = det [ i  j  k ; 1  2  3 ; 4  5  6 ]',
      '= i(2·6 - 3·5) - j(1·6 - 3·4) + k(1·5 - 2·4)',
      '= -3 i - j(-6) - 3 k',
      '= (-3, -6, -3)'
    ],
    indiceError: 3,
    tipoError: 'algebra_lineal',
    pasoConError: '$=(-3,-6,-3)$',
    transcripcion:
      '$\\vec a\\times\\vec b=\\det\\begin{pmatrix}\\mathbf i&\\mathbf j&\\mathbf k\\\\1&2&3\\\\4&5&6\\end{pmatrix}$\n$=\\mathbf i(2\\cdot6-3\\cdot5)-\\mathbf j(1\\cdot6-3\\cdot4)+\\mathbf k(1\\cdot5-2\\cdot4)$\n$=-3\\,\\mathbf i-\\mathbf j(-6)-3\\,\\mathbf k$\n$=(-3,-6,-3)$',
    hints: {
      1: 'Tu expansión por cofactores está bien planteada. Antes de dar por bueno el resultado, recuerda una propiedad clave del producto cruz: **¿cómo debe ser el vector resultante respecto a $\\vec a$ y $\\vec b$?** Observa la escena 3D.',
      2: 'Comprueba tu vector $(-3,-6,-3)$ con el producto punto contra $\\vec a=(1,2,3)$. ¿Te da cero? Si no, el desvío está entre tu línea 3 y tu línea 4: fíjate en el signo del término con $\\mathbf j$.',
      3: 'Simplifiquemos solo ese término. Tienes $-\\mathbf j\\,(-6)$:'
    },
    microPregunta: {
      enunciado: 'Al simplificar $-\\mathbf j(-6)$, ¿cuál es el coeficiente de $\\mathbf j$?',
      opciones: ['-6', '+6'],
      respuesta_esperada_patron: '^\\s*\\+?\\s*6\\s*$'
    },
    patronCorreccion:
      '\\+?\\s*6\\s*j|\\(\\s*-\\s*3\\s*,\\s*6\\s*,\\s*-\\s*3\\s*\\)|-\\s*\\(\\s*-\\s*6\\s*\\)',
    mensajeExito:
      '¡Exacto! El signo menos delante de $\\mathbf j$ multiplica a $(-6)$ y el producto es positivo. Reescribe tu vector final y verifica que $\\vec w\\cdot\\vec a=0$ y $\\vec w\\cdot\\vec b=0$.',
    visual: {
      sceneType: 'vector_space',
      title: 'Vectores $\\vec a$, $\\vec b$ y tu resultado $\\vec w$',
      formula: '\\vec a\\times\\vec b',
      parameters: { ax: 1, ay: 2, az: 3, bx: 4, by: 5, bz: 6, wx: -3, wy: -6, wz: -3, showPlane: 1 },
      highlightErrorPoint: [-3, -6, -3],
      labelError: 'w·a ≠ 0: no es perpendicular'
    }
  }
];

export function getPreset(id: string | null | undefined): DemoPreset | undefined {
  if (!id) return undefined;
  return PRESETS.find((p) => p.id === id);
}

export function presetForLevel(level: EducationLevel): DemoPreset {
  return PRESETS.find((p) => p.nivel === level) ?? PRESETS[0];
}

export function presetTutorResponse(
  preset: DemoPreset,
  hintLevel: 1 | 2 | 3,
  provider: AIProviderName
): TutorResponse {
  const response: TutorResponse = {
    nivel: preset.nivel,
    transcripcion: preset.transcripcion,
    es_correcto: false,
    paso_con_error: preset.pasoConError,
    tipo_error: preset.tipoError,
    nivel_pista: hintLevel,
    mensaje_socratico: preset.hints[hintLevel],
    xp_ganado: hintLevel === 1 ? 5 : 0,
    visual_3d_config: preset.visual,
    provider_used: provider
  };
  if (hintLevel === 3) {
    response.micro_pregunta = preset.microPregunta;
  }
  return response;
}

function prettyStep(step: string): string {
  return step.replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/->/g, '→');
}

export function renderNotebookImage(preset: DemoPreset): string {
  if (typeof document === 'undefined') return '';
  const width = 880;
  const lineHeight = 78;
  const top = 120;
  const height = top + preset.pasos.length * lineHeight + 60;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#FDFDFB';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#D5DEEA';
  ctx.lineWidth = 1;
  for (let y = 40; y < height; y += 39) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let x = 40; x < width; x += 39) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.strokeStyle = '#F4A3B5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(79, 0);
  ctx.lineTo(79, height);
  ctx.stroke();
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'italic 600 30px "Segoe Print","Comic Sans MS","Bradley Hand",cursive';
  ctx.fillText(`Ejercicio: ${preset.tema}`, 100, 70);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'italic 500 38px "Segoe Print","Comic Sans MS","Bradley Hand",cursive';
  preset.pasos.forEach((step, index) => {
    ctx.fillText(prettyStep(step), 100, top + 40 + index * lineHeight);
  });
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function buildPresetMessages(preset: DemoPreset): ChatMessage[] {
  const now = Date.now();
  return [
    {
      id: `${preset.id}-sys`,
      role: 'system',
      content: `Modo demo · ${preset.titulo} (${preset.nivel})`,
      timestamp: now - 3000
    },
    {
      id: `${preset.id}-user`,
      role: 'user',
      content: 'Revisa mi procedimiento, creo que algo salió mal.',
      imageUrl: renderNotebookImage(preset),
      timestamp: now - 2000
    },
    {
      id: `${preset.id}-tutor`,
      role: 'tutor',
      content: preset.hints[1],
      timestamp: now - 1000,
      tutorData: presetTutorResponse(preset, 1, 'offline-fallback')
    }
  ];
}

export function buildDemoProgress(now: Date = new Date()): ProgressState {
  const base = defaultProgress();
  const activeDays: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    activeDays.push(dateKey(d));
  }
  return {
    ...base,
    streak: 7,
    lastActiveDate: dateKey(now),
    activeDays,
    xp: 340,
    sessions: 12,
    lessonsDone: [],
    radar: {
      signos: 9,
      despeje: 6,
      fracciones: 5,
      factorizacion: 3,
      derivacion: 4,
      integracion: 2,
      algebra_lineal: 3,
      geometria: 2,
      logica_general: 1
    }
  };
}
