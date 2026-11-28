import type { EducationLevel, ErrorCategory } from '@/types/anschool';

export interface MicroChallenge {
  enunciado: string;
  opciones: string[];
  correcta: number;
  explicacion: string;
}

export interface BookLesson {
  id: string;
  titulo: string;
  objetivo: string;
  diagnostico: string;
  dialogo: string;
  reto: MicroChallenge;
  consolidacion: string;
}

export interface CheatItem {
  titulo: string;
  formula: string;
  nota: string;
}

export interface Book {
  id: string;
  titulo: string;
  nivel: EducationLevel;
  categoria: ErrorCategory;
  descripcion: string;
  emoji: string;
  presetId: string | null;
  lessons: BookLesson[];
  cheat: CheatItem[];
}

export const BOOKS: Book[] = [
  {
    id: 'fracciones',
    titulo: 'Fracciones sin miedo',
    nivel: 'primaria',
    categoria: 'fracciones',
    descripcion: 'Sumar, comparar y simplificar fracciones entendiendo el tamaño de cada trozo.',
    emoji: '🍕',
    presetId: 'demo-primaria',
    lessons: [
      {
        id: 'mismo-denominador',
        titulo: 'Mismo denominador',
        objetivo: 'Entender qué cuenta el numerador y qué mide el denominador.',
        diagnostico: 'Fotografía o escribe una suma de fracciones con el mismo denominador.',
        dialogo: 'El tutor te preguntará de qué tamaño es cada trozo antes de sumar.',
        reto: {
          enunciado: 'En $\\frac{2}{7}+\\frac{3}{7}$, ¿qué pasa con el denominador?',
          opciones: ['Se suma: queda 14', 'Se queda igual: 7'],
          correcta: 1,
          explicacion: 'Los trozos son del mismo tamaño (séptimos); solo cuentas cuántos hay: $\\frac{5}{7}$.'
        },
        consolidacion: 'Explica con tus palabras por qué no se suman los denominadores.'
      },
      {
        id: 'denominador-comun',
        titulo: 'Denominador común',
        objetivo: 'Buscar el menor múltiplo que haga iguales los trozos.',
        diagnostico: 'Sube una suma con denominadores distintos, como $\\frac{1}{2}+\\frac{1}{3}$.',
        dialogo: 'El tutor te guiará con barras de colores en 3D para comparar tamaños.',
        reto: {
          enunciado: '¿Cuál es el menor múltiplo común de $4$ y $6$?',
          opciones: ['10', '12', '24'],
          correcta: 1,
          explicacion: '$12$ es múltiplo de $4$ ($4\\cdot3$) y de $6$ ($6\\cdot2$), y es el más pequeño.'
        },
        consolidacion: 'Resuelve una suma nueva y verifica que el resultado sea mayor que cada sumando.'
      },
      {
        id: 'equivalentes',
        titulo: 'Fracciones equivalentes',
        objetivo: 'Multiplicar numerador y denominador por el mismo número.',
        diagnostico: 'Escribe una fracción y pídele al tutor que la compare con otra.',
        dialogo: 'El tutor te preguntará qué ocurre con el valor al multiplicar arriba y abajo por lo mismo.',
        reto: {
          enunciado: '$\\frac{2}{3}=\\frac{?}{12}$. ¿Qué número va en el signo de interrogación?',
          opciones: ['6', '8', '9'],
          correcta: 1,
          explicacion: 'De $3$ a $12$ multiplicaste por $4$; entonces $2\\cdot4=8$ y $\\frac{2}{3}=\\frac{8}{12}$.'
        },
        consolidacion: 'Inventa dos fracciones equivalentes a $\\frac{3}{4}$.'
      }
    ],
    cheat: [
      {
        titulo: 'Suma con distinto denominador',
        formula: '\\frac{a}{b}+\\frac{c}{d}=\\frac{ad+bc}{bd}',
        nota: 'Mejor aún: busca el menor denominador común para trabajar con números pequeños.'
      },
      {
        titulo: 'Fracciones equivalentes',
        formula: '\\frac{a}{b}=\\frac{a\\cdot k}{b\\cdot k}',
        nota: 'Multiplicar arriba y abajo por el mismo número no cambia el valor.'
      },
      {
        titulo: 'Simplificar',
        formula: '\\frac{12}{18}=\\frac{12\\div6}{18\\div6}=\\frac{2}{3}',
        nota: 'Divide numerador y denominador entre su máximo común divisor.'
      }
    ]
  },
  {
    id: 'ecuaciones',
    titulo: 'Ecuaciones lineales',
    nivel: 'secundaria',
    categoria: 'despeje',
    descripcion: 'La ecuación como balanza: despeja manteniendo el equilibrio en ambos lados.',
    emoji: '⚖️',
    presetId: 'demo-secundaria',
    lessons: [
      {
        id: 'operaciones-inversas',
        titulo: 'Operaciones inversas',
        objetivo: 'Deshacer una operación aplicando su inversa en ambos lados.',
        diagnostico: 'Escribe una ecuación sencilla como $x+5=12$ y tu primer paso.',
        dialogo: 'El tutor te preguntará qué operación deshace a la que acompaña a la incógnita.',
        reto: {
          enunciado: 'En $x+5=12$, ¿qué haces en ambos lados para despejar $x$?',
          opciones: ['Sumar 5', 'Restar 5', 'Multiplicar por 5'],
          correcta: 1,
          explicacion: 'Restar $5$ deshace la suma: $x+5-5=12-5$, así que $x=7$.'
        },
        consolidacion: 'Comprueba tu resultado sustituyéndolo en la ecuación original.'
      },
      {
        id: 'dos-pasos',
        titulo: 'Ecuaciones de dos pasos',
        objetivo: 'Elegir el orden correcto de las operaciones inversas.',
        diagnostico: 'Sube una ecuación como $3x-4=11$ con tu procedimiento.',
        dialogo: 'El tutor te preguntará qué conviene deshacer primero y por qué.',
        reto: {
          enunciado: 'En $3x-4=11$, ¿qué haces primero?',
          opciones: ['Dividir entre 3', 'Sumar 4 en ambos lados', 'Restar 11'],
          correcta: 1,
          explicacion: 'Primero se deshace la suma o resta ($+4$) y después la multiplicación ($\\div3$).'
        },
        consolidacion: 'Resuelve $5x+2=17$ y verifica por sustitución.'
      },
      {
        id: 'incognita-ambos-lados',
        titulo: 'Incógnita en ambos lados',
        objetivo: 'Juntar los términos con $x$ en un solo lado.',
        diagnostico: 'Escribe una ecuación como $5x=2x+9$ y describe tu idea.',
        dialogo: 'El tutor te pedirá justificar cada movimiento con la balanza.',
        reto: {
          enunciado: 'En $5x=2x+9$, ¿qué paso es válido?',
          opciones: ['Restar $2x$ en ambos lados', 'Sumar $2x$ solo a la derecha', 'Dividir 9 entre 2'],
          correcta: 0,
          explicacion: 'Lo que haces a un lado debes hacerlo al otro: $5x-2x=9$, o sea $3x=9$.'
        },
        consolidacion: 'Explica por qué sumar solo de un lado rompe el equilibrio.'
      }
    ],
    cheat: [
      {
        titulo: 'Ecuación de primer grado',
        formula: 'ax+b=c\\;\\Rightarrow\\;x=\\frac{c-b}{a}',
        nota: 'Válido cuando $a\\neq0$. Primero resta $b$, luego divide entre $a$.'
      },
      {
        titulo: 'Balanza',
        formula: 'A=B\\;\\Rightarrow\\;A+k=B+k',
        nota: 'Cualquier operación debe aplicarse en ambos lados.'
      },
      {
        titulo: 'Verificación',
        formula: 'x=x_0\\;\\Rightarrow\\;\\text{izq}(x_0)=\\text{der}(x_0)',
        nota: 'Sustituye tu resultado: si ambos lados coinciden, vas bien.'
      }
    ]
  },
  {
    id: 'algebra-signos',
    titulo: 'Signos y paréntesis',
    nivel: 'secundaria',
    categoria: 'signos',
    descripcion: 'La ley de signos y la propiedad distributiva para no perder ningún signo en el camino.',
    emoji: '➕',
    presetId: 'demo-secundaria',
    lessons: [
      {
        id: 'menos-parentesis',
        titulo: 'Menos antes del paréntesis',
        objetivo: 'Repartir el signo negativo a todos los términos de adentro.',
        diagnostico: 'Escribe una expresión como $2(x+3)-(x-4)$ y quítale los paréntesis.',
        dialogo: 'El tutor te preguntará qué le pasa a cada término al multiplicar por $-1$.',
        reto: {
          enunciado: '$-(x-4)$ equivale a:',
          opciones: ['$-x-4$', '$-x+4$', '$x-4$'],
          correcta: 1,
          explicacion: '$-(x-4)=-1\\cdot x+(-1)\\cdot(-4)=-x+4$.'
        },
        consolidacion: 'Simplifica $3-(2-x)$ y justifica cada signo.'
      },
      {
        id: 'ley-signos',
        titulo: 'Multiplicación de signos',
        objetivo: 'Recordar cuándo el producto es positivo o negativo.',
        diagnostico: 'Escribe productos con números negativos y tu resultado.',
        dialogo: 'El tutor te pedirá un ejemplo cotidiano de «deber» y «quitar deuda».',
        reto: {
          enunciado: '$(-3)\\cdot(-2)$ es igual a:',
          opciones: ['$-6$', '$6$', '$-5$'],
          correcta: 1,
          explicacion: 'Signos iguales dan producto positivo: $(-3)(-2)=6$.'
        },
        consolidacion: 'Resume la ley de signos con tus palabras.'
      },
      {
        id: 'terminos-semejantes',
        titulo: 'Términos semejantes',
        objetivo: 'Reducir sumando solo términos con la misma parte literal.',
        diagnostico: 'Escribe una expresión larga y redúcela paso a paso.',
        dialogo: 'El tutor te preguntará qué términos «viven en la misma familia».',
        reto: {
          enunciado: 'Reduce $2x+6-x+4$:',
          opciones: ['$x+10$', '$3x+10$', '$x+2$'],
          correcta: 0,
          explicacion: '$2x-x=x$ y $6+4=10$, entonces queda $x+10$.'
        },
        consolidacion: 'Inventa una expresión que se reduzca a $4x-3$.'
      }
    ],
    cheat: [
      {
        titulo: 'Ley de signos',
        formula: '(+)(+)=+,\\;(-)(-)=+,\\;(+)(-)=-',
        nota: 'Signos iguales: positivo. Signos distintos: negativo.'
      },
      {
        titulo: 'Propiedad distributiva',
        formula: 'a(b+c)=ab+ac',
        nota: 'El factor de afuera multiplica a cada término de adentro.'
      },
      {
        titulo: 'Signo menos antes del paréntesis',
        formula: '-(a-b)=-a+b',
        nota: 'Equivale a multiplicar por $-1$ cada término.'
      }
    ]
  },
  {
    id: 'geometria',
    titulo: 'Geometría esencial',
    nivel: 'secundaria',
    categoria: 'geometria',
    descripcion: 'Áreas, Pitágoras y volúmenes: distingue longitud, superficie y espacio.',
    emoji: '📐',
    presetId: null,
    lessons: [
      {
        id: 'perimetro-area',
        titulo: 'Perímetro vs área',
        objetivo: 'Distinguir el contorno de la superficie.',
        diagnostico: 'Describe un rectángulo y calcula su área.',
        dialogo: 'El tutor te preguntará qué estás midiendo: borde o interior.',
        reto: {
          enunciado: 'Un rectángulo mide $4$ por $3$. ¿Cuál es su área?',
          opciones: ['14', '12', '7'],
          correcta: 1,
          explicacion: 'Área $=$ base $\\times$ altura $=4\\cdot3=12$. El perímetro sería $14$.'
        },
        consolidacion: 'Calcula también el perímetro y compáralo.'
      },
      {
        id: 'pitagoras',
        titulo: 'Teorema de Pitágoras',
        objetivo: 'Relacionar catetos e hipotenusa.',
        diagnostico: 'Escribe un triángulo rectángulo con sus catetos.',
        dialogo: 'El tutor te preguntará cuál es el lado opuesto al ángulo recto.',
        reto: {
          enunciado: 'Catetos $3$ y $4$: ¿cuánto mide la hipotenusa?',
          opciones: ['5', '7', '25'],
          correcta: 0,
          explicacion: '$c^2=3^2+4^2=25$, así que $c=5$.'
        },
        consolidacion: 'Verifica con catetos $5$ y $12$.'
      },
      {
        id: 'volumen-cilindro',
        titulo: 'Volumen del cilindro',
        objetivo: 'Usar $V=\\pi r^2 h$ con unidades correctas.',
        diagnostico: 'Describe un cilindro con su radio y su altura.',
        dialogo: 'El tutor te mostrará el cilindro en 3D y te preguntará qué representa $\\pi r^2$.',
        reto: {
          enunciado: 'Con $r=1$ y $h=2$, ¿cuánto vale $V=\\pi r^2h$?',
          opciones: ['$2\\pi$', '$4\\pi$', '$\\pi$'],
          correcta: 0,
          explicacion: '$V=\\pi\\cdot1^2\\cdot2=2\\pi$.'
        },
        consolidacion: 'Calcula el volumen si duplicas el radio y explica qué pasa.'
      }
    ],
    cheat: [
      {
        titulo: 'Áreas básicas',
        formula: 'A_\\square=b\\cdot h,\\;A_\\triangle=\\frac{b\\cdot h}{2},\\;A_\\circ=\\pi r^2',
        nota: 'Rectángulo, triángulo y círculo.'
      },
      {
        titulo: 'Pitágoras',
        formula: 'a^2+b^2=c^2',
        nota: 'Solo en triángulos rectángulos; $c$ es la hipotenusa.'
      },
      {
        titulo: 'Volúmenes',
        formula: 'V_{cil}=\\pi r^2h,\\;V_{cono}=\\frac{\\pi r^2h}{3},\\;V_{esf}=\\frac{4}{3}\\pi r^3',
        nota: 'Cilindro, cono y esfera.'
      }
    ]
  },
  {
    id: 'calculo',
    titulo: 'Derivadas y puntos críticos',
    nivel: 'preparatoria',
    categoria: 'derivacion',
    descripcion: 'Regla de la potencia, derivada de sumas y cómo hallar máximos y mínimos.',
    emoji: '📈',
    presetId: 'demo-preparatoria',
    lessons: [
      {
        id: 'regla-potencia',
        titulo: 'Regla de la potencia',
        objetivo: 'Bajar el exponente multiplicando y restarle uno.',
        diagnostico: 'Deriva un monomio y escribe cada paso.',
        dialogo: 'El tutor te pedirá interpretar la derivada como pendiente de la tangente.',
        reto: {
          enunciado: '$\\frac{d}{dx}x^4=$',
          opciones: ['$4x^3$', '$x^3$', '$4x^4$'],
          correcta: 0,
          explicacion: '$\\frac{d}{dx}x^n=nx^{n-1}$, entonces $4x^{3}$.'
        },
        consolidacion: 'Deriva $x^7$ y $x^{-1}$.'
      },
      {
        id: 'derivada-suma',
        titulo: 'Derivada de una suma',
        objetivo: 'Derivar término a término sin olvidar los coeficientes.',
        diagnostico: 'Sube un polinomio derivado con tu procedimiento.',
        dialogo: 'El tutor te preguntará qué le ocurre al coeficiente al derivar.',
        reto: {
          enunciado: '$\\frac{d}{dx}(3x^2-5x)=$',
          opciones: ['$6x-5$', '$6x$', '$3x-5$'],
          correcta: 0,
          explicacion: '$\\frac{d}{dx}3x^2=6x$ y $\\frac{d}{dx}(-5x)=-5$.'
        },
        consolidacion: 'Deriva $x^3-3x^2+2$ y compara con la gráfica.'
      },
      {
        id: 'puntos-criticos',
        titulo: 'Puntos críticos',
        objetivo: 'Igualar la derivada a cero y factorizar.',
        diagnostico: 'Escribe $f$, su derivada y los valores donde vale cero.',
        dialogo: 'El tutor te pedirá comprobar con la gráfica 3D si la tangente es horizontal.',
        reto: {
          enunciado: 'Si $f\'(x)=3x(x-2)$, ¿qué valores anulan a $f\'$?',
          opciones: ['$x=0$ y $x=2$', '$x=3$ y $x=2$', 'Solo $x=2$'],
          correcta: 0,
          explicacion: 'Un producto es cero cuando algún factor lo es: $3x=0$ o $x-2=0$.'
        },
        consolidacion: 'Clasifica cada punto crítico como máximo o mínimo.'
      }
    ],
    cheat: [
      {
        titulo: 'Regla de la potencia',
        formula: '\\frac{d}{dx}x^n=nx^{n-1}',
        nota: 'Aplica a cada término por separado.'
      },
      {
        titulo: 'Regla de la cadena',
        formula: '\\frac{d}{dx}f(g(x))=f\'(g(x))\\,g\'(x)',
        nota: 'Deriva la función de afuera y multiplica por la derivada de la de adentro.'
      },
      {
        titulo: 'Integral de una potencia',
        formula: '\\int x^n\\,dx=\\frac{x^{n+1}}{n+1}+C',
        nota: 'Válido para $n\\neq-1$. No olvides la constante $C$.'
      }
    ]
  },
  {
    id: 'algebra-lineal',
    titulo: 'Vectores y matrices',
    nivel: 'universidad',
    categoria: 'algebra_lineal',
    descripcion: 'Producto punto, producto cruz y determinantes con intuición geométrica.',
    emoji: '🧭',
    presetId: 'demo-universidad',
    lessons: [
      {
        id: 'producto-punto',
        titulo: 'Producto punto y ortogonalidad',
        objetivo: 'Usar el producto punto para detectar perpendicularidad.',
        diagnostico: 'Calcula $\\vec u\\cdot\\vec v$ y justifica qué significa el resultado.',
        dialogo: 'El tutor te preguntará qué ángulo implica un producto punto igual a cero.',
        reto: {
          enunciado: 'Con $\\vec u=(1,2)$ y $\\vec v=(2,-1)$, ¿cuánto vale $\\vec u\\cdot\\vec v$?',
          opciones: ['0', '4', '5'],
          correcta: 0,
          explicacion: '$1\\cdot2+2\\cdot(-1)=0$: los vectores son ortogonales.'
        },
        consolidacion: 'Encuentra un vector perpendicular a $(3,4)$.'
      },
      {
        id: 'producto-cruz',
        titulo: 'Producto cruz',
        objetivo: 'Calcular $\\vec a\\times\\vec b$ y verificar que es perpendicular a ambos.',
        diagnostico: 'Sube un producto cruz con su expansión por cofactores.',
        dialogo: 'El tutor te pedirá verificar tu resultado con dos productos punto.',
        reto: {
          enunciado: '$(1,0,0)\\times(0,1,0)=$',
          opciones: ['$(0,0,1)$', '$(0,0,-1)$', '$(1,1,0)$'],
          correcta: 0,
          explicacion: 'Regla de la mano derecha: $\\mathbf i\\times\\mathbf j=\\mathbf k$.'
        },
        consolidacion: 'Calcula $\\mathbf j\\times\\mathbf i$ y explica el signo.'
      },
      {
        id: 'determinante-2x2',
        titulo: 'Determinante 2×2',
        objetivo: 'Calcular $ad-bc$ e interpretarlo como área orientada.',
        diagnostico: 'Escribe una matriz $2\\times2$ y su determinante.',
        dialogo: 'El tutor te preguntará qué significa un determinante cero.',
        reto: {
          enunciado: '$\\det\\begin{pmatrix}2&1\\\\3&4\\end{pmatrix}=$',
          opciones: ['5', '11', '8'],
          correcta: 0,
          explicacion: '$2\\cdot4-1\\cdot3=8-3=5$.'
        },
        consolidacion: 'Halla un valor de $k$ para que $\\det\\begin{pmatrix}k&2\\\\1&1\\end{pmatrix}=0$.'
      }
    ],
    cheat: [
      {
        titulo: 'Producto punto',
        formula: '\\vec a\\cdot\\vec b=\\lVert\\vec a\\rVert\\lVert\\vec b\\rVert\\cos\\theta',
        nota: 'Cero si y solo si los vectores son perpendiculares.'
      },
      {
        titulo: 'Producto cruz (cofactores)',
        formula: '\\vec a\\times\\vec b=\\det\\begin{pmatrix}\\mathbf i&\\mathbf j&\\mathbf k\\\\a_1&a_2&a_3\\\\b_1&b_2&b_3\\end{pmatrix}',
        nota: 'El término con $\\mathbf j$ lleva signo negativo en la expansión.'
      },
      {
        titulo: 'Determinante 2×2',
        formula: '\\det\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}=ad-bc',
        nota: 'Es el área con signo del paralelogramo formado por las filas.'
      }
    ]
  }
];

export function getBook(id: string): Book | undefined {
  return BOOKS.find((b) => b.id === id);
}

export function lessonKey(bookId: string, lessonId: string): string {
  return `${bookId}:${lessonId}`;
}
