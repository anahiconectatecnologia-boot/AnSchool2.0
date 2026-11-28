import type { EducationLevel, ErrorCategory, TutorResponse, Visual3DConfig } from '@/types/anschool';
import { getPreset, presetTutorResponse } from '@/lib/demoPresets';
import {
  classifyLinearError,
  evalLinear,
  extractEquationLines,
  findFirstBrokenStep,
  parseEquation,
  solveEquation,
  type Equation
} from '@/lib/mathParser';
import { clamp, formatNumber, isWhyQuestion, safeRegexTest, wantsFinalAnswer } from '@/lib/textUtils';

export interface OfflineInput {
  nivel: EducationLevel;
  userText: string;
  hasImage: boolean;
  hintLevel: 1 | 2 | 3;
  presetId?: string | null;
  microResult?: 'correct' | 'incorrect' | null;
}

const CHEAT_PREFIX =
  'Entiendo las ganas de ir directo al resultado, pero mi trabajo es ayudarte a descubrirlo tú. ';

const HINT_CONCEPT: Record<ErrorCategory, string> = {
  signos:
    'Revisa cómo afecta el signo negativo a **todos** los términos dentro del paréntesis. ¿Qué propiedad usas al quitar un paréntesis precedido por un signo menos?',
  despeje:
    'Al despejar, la operación inversa debe aplicarse en **ambos lados** de la igualdad. ¿Qué operación deshace a la que acompaña a la incógnita?',
  fracciones:
    'Para sumar o restar fracciones necesitas partes del mismo tamaño. ¿Qué debe cumplirse con los denominadores antes de operar?',
  factorizacion:
    'Al factorizar, el producto de tus factores debe devolverte la expresión original. ¿Cómo puedes comprobarlo multiplicando?',
  derivacion:
    'Revisa la regla de derivación que aplicaste: el exponente baja multiplicando y luego se reduce en uno. ¿Se cumplió en cada término?',
  integracion:
    'Al integrar, el exponente aumenta en uno y se divide entre el nuevo exponente. ¿No faltó la constante de integración?',
  algebra_lineal:
    'Revisa la propiedad de la operación entre vectores o matrices que usaste. ¿Qué condición debe cumplir el resultado respecto a los datos originales?',
  geometria:
    'Verifica qué fórmula corresponde a la figura y qué estás midiendo: ¿longitud, área o volumen? ¿Las unidades coinciden?',
  logica_general:
    'Vuelve a leer el enunciado: ¿qué te piden encontrar y con qué datos cuentas? Explica con tus palabras cuál sería tu siguiente paso.'
};

const TOPICS: Array<{ test: RegExp; text: string }> = [
  {
    test: /signo|negativ|menos/i,
    text: 'Probemos con números: calcula $10-(3-1)$ de dos formas, primero resolviendo el paréntesis y luego quitándolo. ¿Qué signo debe tener cada término de adentro para que ambos resultados coincidan?'
  },
  {
    test: /fracci|denominador|numerador|medio|tercio/i,
    text: 'Imagina dos barras iguales: una dividida en 2 partes y otra en 3. ¿Puedes contar los trozos de ambas con la misma unidad? ¿Qué tamaño de trozo cabe exacto en las dos?'
  },
  {
    test: /despej|otro lado|pasar|inc[oó]gnita/i,
    text: 'Piensa en la ecuación como una balanza en equilibrio. Si quitas algo de un lado, ¿qué debes hacer del otro para que siga equilibrada? Pruébalo con $x+3=7$.'
  },
  {
    test: /deriv|pendiente|tangente/i,
    text: 'La derivada es la pendiente de la tangente. Para $f(x)=x^2$, calcula la pendiente entre $x=3$ y $x=3.01$. ¿A qué número se acerca y qué regla produce ese número?'
  },
  {
    test: /integr|[aá]rea bajo|antiderivada/i,
    text: 'Una integral deshace una derivada. ¿Qué función, al derivarla, te da $2x$? Compruébalo derivando tu candidata, ¿qué pasa si le sumas una constante?'
  },
  {
    test: /vector|matriz|determinante|producto cruz|producto punto/i,
    text: 'Piensa en la propiedad geométrica: ¿cómo se relaciona el resultado con los vectores originales (perpendicular, paralelo, misma longitud)? ¿Cómo lo comprobarías con un producto punto?'
  },
  {
    test: /[aá]rea|per[ií]metro|volumen|figura/i,
    text: 'Dibuja la figura y marca los datos que conoces. ¿Qué parte de la figura estás midiendo: su contorno, su superficie o el espacio que ocupa?'
  }
];

const GENERIC_PROMPT =
  'Cuéntame con tus palabras qué intentas lograr en este paso y qué has probado. Si escribes tu procedimiento, una línea por paso, te ayudo a encontrar exactamente dónde se desvía.';

function base(input: OfflineInput, partial: Partial<TutorResponse> & { mensaje_socratico: string }): TutorResponse {
  return {
    nivel: input.nivel,
    transcripcion: '',
    es_correcto: false,
    paso_con_error: null,
    tipo_error: null,
    nivel_pista: input.hintLevel,
    xp_ganado: 0,
    provider_used: 'offline-fallback',
    ...partial
  };
}

function linearVisual(first: Equation, studentX: number | null): Visual3DConfig {
  const a = first.left.a - first.right.a;
  const b = first.left.b - first.right.b;
  const root = Math.abs(a) > 1e-9 ? -b / a : 0;
  const reference = Math.max(Math.abs(root), studentX !== null ? Math.abs(studentX) : 0);
  const range = clamp(Math.ceil(reference * 1.4), 6, 60);
  const config: Visual3DConfig = {
    sceneType: 'cartesian_plot',
    title: 'Tu ecuación como recta: izquierda − derecha',
    formula: `y=${formatNumber(a)}x+${formatNumber(b)}`,
    parameters: { kind: 0, a, b, level: 0, range }
  };
  if (studentX !== null) {
    config.highlightErrorPoint = [studentX, a * studentX + b, 0];
    config.labelError = 'Con tu x la recta no vale 0';
  }
  return config;
}

function hintForLevel(level: 1 | 2 | 3, tipo: ErrorCategory, previous: string, current: string): string {
  if (level === 1) {
    return `${HINT_CONCEPT[tipo]} Hay un paso donde tu ecuación dejó de ser equivalente a la anterior.`;
  }
  if (level === 2) {
    return `Compara tu línea $${previous}$ con tu línea $${current}$. ¿Qué operación hiciste exactamente para pasar de una a otra y qué debía ocurrir con cada término?`;
  }
  return 'Vamos a comprobarlo con números, un paso pequeño y concreto:';
}

function linearFlow(input: OfflineInput, lines: string[]): TutorResponse | null {
  const equations = lines.map((line) => ({ line, eq: parseEquation(line) })).filter((e) => e.eq !== null);
  if (equations.length === 0) return null;
  const transcripcion = lines.map((l) => `$${l}$`).join('\n');
  const firstEq = equations[0].eq as Equation;
  const firstLine = equations[0].line;

  if (equations.length === 1) {
    return base(input, {
      transcripcion,
      mensaje_socratico: `Veo el planteamiento $${firstLine}$. Muéstrame tu primer paso: ¿qué operación harías primero y por qué esa y no otra?`,
      xp_ganado: 2,
      visual_3d_config: linearVisual(firstEq, null)
    });
  }

  const broken = findFirstBrokenStep(lines);
  if (!broken) {
    const sol = solveEquation(firstEq);
    return base(input, {
      transcripcion,
      es_correcto: true,
      nivel_pista: 1,
      xp_ganado: 20,
      mensaje_socratico:
        sol.kind === 'unique'
          ? 'Cada paso de tu procedimiento conserva la igualdad. Ahora demuéstrame que tu resultado es correcto: ¿cómo lo comprobarías sustituyéndolo en la ecuación original?'
          : 'Tus pasos son coherentes entre sí. ¿Qué te dice la forma final de tu ecuación sobre cuántas soluciones tiene?',
      visual_3d_config: linearVisual(firstEq, null)
    });
  }

  const tipo = classifyLinearError(broken.previous, broken.current);
  const response = base(input, {
    transcripcion,
    paso_con_error: `$${broken.current}$`,
    tipo_error: tipo,
    mensaje_socratico: hintForLevel(input.hintLevel, tipo, broken.previous, broken.current),
    xp_ganado: input.hintLevel === 1 ? 5 : 0,
    visual_3d_config: linearVisual(firstEq, broken.studentX)
  });

  if (input.hintLevel === 3) {
    if (broken.studentX !== null) {
      const value = evalLinear(firstEq.left, broken.studentX);
      const expected = formatNumber(value).replace('.', '[.,]');
      response.micro_pregunta = {
        enunciado: `Sustituye $x=${formatNumber(broken.studentX)}$ en el lado izquierdo de la ecuación original $${firstLine}$. ¿Cuánto vale?`,
        respuesta_esperada_patron: `^\\s*${expected}\\s*$`
      };
    } else {
      response.micro_pregunta = {
        enunciado: `¿Las ecuaciones $${broken.previous}$ y $${broken.current}$ tienen las mismas soluciones?`,
        opciones: ['Sí', 'No'],
        respuesta_esperada_patron: '^\\s*no\\s*$'
      };
    }
  }
  return response;
}

function presetFlow(input: OfflineInput): TutorResponse | null {
  const preset = getPreset(input.presetId);
  if (!preset) return null;
  const text = input.userText.trim();

  if (input.microResult === 'correct' || (text && safeRegexTest(preset.patronCorreccion, text))) {
    const solvedMicro = input.microResult === 'correct';
    return {
      ...presetTutorResponse(preset, 1, 'offline-fallback'),
      es_correcto: true,
      paso_con_error: null,
      tipo_error: null,
      mensaje_socratico: preset.mensajeExito,
      xp_ganado: solvedMicro ? 15 : 20
    };
  }

  const response = presetTutorResponse(preset, input.hintLevel, 'offline-fallback');
  if (wantsFinalAnswer(text)) {
    response.mensaje_socratico = CHEAT_PREFIX + response.mensaje_socratico;
  } else if (isWhyQuestion(text)) {
    response.mensaje_socratico = `Buena pregunta, vamos a construirla juntos. ${response.mensaje_socratico}`;
  } else if (input.microResult === 'incorrect') {
    response.mensaje_socratico = `Casi, inténtalo de nuevo con calma. ${response.mensaje_socratico}`;
  }
  return response;
}

export function offlineTutor(input: OfflineInput): TutorResponse {
  const preset = presetFlow(input);
  if (preset) return preset;

  const text = input.userText.trim();
  const lines = extractEquationLines(text);
  const linear = linearFlow(input, lines);
  if (linear) {
    if (wantsFinalAnswer(text)) {
      linear.mensaje_socratico = CHEAT_PREFIX + linear.mensaje_socratico;
    }
    return linear;
  }

  if (wantsFinalAnswer(text)) {
    return base(input, {
      mensaje_socratico: `${CHEAT_PREFIX}Cuéntame cuál es el primer paso que harías con este problema y por qué.`
    });
  }

  if (input.hasImage && !text) {
    return base(input, {
      mensaje_socratico:
        'Recibí tu foto, pero en modo sin conexión no puedo leer manuscritos. Escribe tu procedimiento, una línea por paso, o prueba el **Modo Demo** y lo revisamos juntos. ¿Con qué línea empezamos?',
      xp_ganado: 2
    });
  }

  const topic = TOPICS.find((t) => t.test.test(text));
  if (topic) {
    return base(input, {
      mensaje_socratico: `Buena pregunta. ${topic.text}`,
      xp_ganado: 3
    });
  }

  return base(input, { mensaje_socratico: GENERIC_PROMPT, xp_ganado: 1 });
}
