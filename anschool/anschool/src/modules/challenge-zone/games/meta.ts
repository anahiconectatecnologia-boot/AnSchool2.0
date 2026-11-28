import type { GameId } from '../types';

export interface GameMeta {
  id: GameId;
  name: string;
  emoji: string;
  desc: string;
  tag: string;
}

export const GAMES: GameMeta[] = [
  { id: 'architect', name: 'Arquitecto de Estructuras', emoji: '📐', desc: 'Resuelve sistemas con operaciones de fila (Gauss-Jordan). Toca o arrastra las filas de la matriz.', tag: 'Matrices' },
  { id: 'lightning', name: 'Relámpago', emoji: '⚡', desc: 'Cálculo rápido contra reloj. Cada acierto seguido multiplica tus puntos.', tag: 'Velocidad' },
  { id: 'detective', name: 'Detective de Errores', emoji: '🕵️', desc: 'Una solución tiene un paso mal. Encuéntralo antes de perder tus vidas.', tag: 'Razonamiento' },
  { id: 'patterns', name: 'Cazador de Patrones', emoji: '🧩', desc: 'Descubre la regla de la sucesión y completa el siguiente término.', tag: 'Lógica' },
  { id: 'concepts', name: 'Duelo de Conceptos', emoji: '🧠', desc: 'Demuestra que dominas la teoría: definiciones y propiedades de tu nivel.', tag: 'Teoría' }
];

export const gameById = (id: string): GameMeta | undefined => GAMES.find((g) => g.id === id);
