 Anschool · by A.N.A.H.I.

```bash
# primero abrir terminal en cdm y estar en cd anschool
npm install
copy .env.example .env.local      
npm run dev                      # http://localhost:3000
```
Sin llaves funciona en modo offline-fallback. Para subir a GitHub: `git init && git add . && git commit -m "Anschool MVP"` (`.env.local` no se sube).
Para Vercel agrega las 4 variables de `.env.example` en Settings → Environment Variables.

## Qué incluye
- **Intro animada** "Anschool" letra por letra + "by A.N.A.H.I." (una vez por sesión, con botón Saltar).
- **Tutor socrático** (foto/texto, pistas 1-3, nunca da la respuesta), 3D, voz, Modo Demo.
- **Cuadernos por tema** (`/cuaderno`): apuntes con LaTeX, fotos, ejercicios parecidos generados por IA (solo enunciado + pista), retomar ejercicios.
- **Memoria "Anschool recuerda"**: temas estudiados, ejercicios resueltos, operaciones donde te equivocaste, procedimientos dominados y temas por reforzar. Se inyecta al tutor y al saludo de la llamada.
- **Pizarra** (`/pizarra`): escritura a mano, la IA lee tu letra (te muestra lo que leyó), corrige y guía; "Guía en vivo" al pausar 6 s; guarda en cuaderno.
- **Videollamada** (`/llamada`): avatar animado, se presenta, micrófono on/off, cámara, voz de mujer/hombre, interrupción (hablas y se calla), teclado, "Mostrar mi cuaderno" a la cámara, voz HD Gemini opcional.
- **Router de IA**: Gemini (modelos gratis en cascada) → Groq → NVIDIA NIM → OpenRouter → offline.
- **Perfil de estudiante** (`/perfil`): nombre, avatar, nivel educativo y grado. El nivel se registra una vez (ya no hay interruptor suelto) y todo se adapta: tutor, ejercicios, cuadernos, pizarra, llamada y desafíos. En el primer uso aparece una bienvenida para crearlo (se puede omitir).
- **Zona de Desafíos** (`/desafios`): módulo aislado en `src/modules/challenge-zone/` con 5 minijuegos que se adaptan al nivel (en universidad: matrices, determinantes, valores propios, Gauss-Jordan), **Modo Carreras** (3 zonas matemáticas, nitro limitado, 3 rivales CPU, salas por código), **Garaje/Tienda** (autos, estelas, avatares con EduPuntos), misiones diarias y logros. Cada juego trae "Cómo jugar" animado y pistas (locales o con IA) que nunca dan la respuesta.

## Zona de Desafíos: cómo está integrada (cero regresiones)
- Código nuevo solo en `src/modules/challenge-zone/**` y `src/app/desafios/**`; CSS Modules con raíz `.anschool-challenge-root` (no toca `globals.css`).
- Carga diferida (`next/dynamic`): no pesa en las demás páginas. Todo `requestAnimationFrame`, temporizador, audio y listener se limpia al salir.
- Puente `anschoolBridge.ts` (único archivo que conoce a Anschool): `getCurrentStudentContext()`, `onLessonCompletedAwardPoints()` (no bloqueante, con try/catch) y pistas IA.
- Base de datos aditiva propia (IndexedDB `anschool-games`): `anschool_game_profiles`, `anschool_game_inventory`, `anschool_race_rooms`. No se toca ninguna tabla existente.
- Archivos existentes tocados (mínimos): `AppShell.tsx` (enlaces Desafíos/Perfil y bienvenida), `appContext.tsx` (perfil), `LevelSelector.tsx` (ahora muestra el perfil), `notebooks.ts` (1 llamada no bloqueante que suma EduPuntos), `providerRouter.ts` (modelos), `sw.js` (precache) y `.env.example`.
- Controles: teclado (↑↓←→ / WASD, Espacio salta, Shift nitro, 1-4 para responder), ratón y táctil. Funciona igual en Windows, macOS, Linux, Android e iOS.
- Las salas de carrera son locales (mismo código = misma pista y preguntas); el multijugador en vivo no está incluido.

## Desafíos v3: cualquier tema, personalización y premios

- **Cualquier tema y nivel**: escribe el tema (o elige uno de los 24 reconocidos). Con internet la IA genera las preguntas (marcadas como "IA", no verificadas) y se guardan en caché; sin internet se usan bancos locales por tema, y si el tema no se reconoce se usan retos de tu nivel con aviso.
- **Contra CPU, en línea o sin internet**: la carrera funciona siempre contra bots. Las salas por código son locales (mismo código = misma pista); el multijugador en línea en vivo NO está incluido.
- **Controles**: ↑/W acelera, ↓/S frena y reversa, ←/→ o A/D giran, Espacio salta, Shift/N nitro, 1-4 responden en las puertas. También hay controles táctiles y opción de auto-acelerar.
- **Personalización**: perfil con mujer/hombre/neutro; editor de piloto (peinado, ropa, color, accesorios) y de coche (pintura, calcomanías, alerón, ruedas).
- **Experiencia y premios**: niveles de piloto 1-20 por XP, pista de recompensas por nivel, premios por hitos, mejoras (4 tipos × 5 niveles) y tienda con cosméticos que se desbloquean progresivamente.
- El código se entrega sin comentarios.

## Modelos gratis (verificados nov 2026)
Cada proveedor se puede sobrescribir con variables (`GROQ_MODELS`, `NVIDIA_NIM_MODELS`, `OPENROUTER_MODELS`, `*_VISION_MODELS`) si alguno se retira, sin tocar código. Si un modelo devuelve error, el router salta al siguiente.

## Gemini (según la página oficial de precios, nov 2026)
`gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` (texto/visión) y `gemini-3.8-flash-tts` (voz).
Cada modelo tiene su propia cuota; si uno falla, pasa al siguiente. Cámbialos con `GEMINI_MODELS` en `.env.local`.
El botón de llaves (🔑) prueba tu key y muestra qué modelo respondió.

## Llaves gratis
Google AI Studio https://aistudio.google.com/apikey · Groq https://console.groq.com/keys · NVIDIA https://build.nvidia.com · OpenRouter https://openrouter.ai/settings/keys

## Prueba en 2 minutos
1. Recarga: ve la intro. 2. **Modo Demo** → "Anschool recuerda" se llena con 3 cuadernos.
3. Cuadernos → Fracciones → "Crear ejercicios parecidos" → Practicar.
4. Pizarra: escribe `3x - 5 = 10` con un error → Revisar.
5. Llamada: elige voz, inicia, habla y interrúmpela.

Notas: dictado por voz requiere Chrome/Edge/Safari y HTTPS o localhost; usa audífonos para interrumpir mejor.
