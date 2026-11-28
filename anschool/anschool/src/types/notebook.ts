import type { EducationLevel, ErrorCategory } from '@/types/anschool';

export type EntryKind = 'apunte' | 'foto' | 'pizarra';
export type PracticeStatus = 'nuevo' | 'en_progreso' | 'dominado';
export type Difficulty = 'facil' | 'medio' | 'reto';
export type ActivitySource = 'scanner' | 'practica' | 'pizarra' | 'llamada';

export interface Notebook {
  id: string;
  titulo: string;
  tema: string;
  nivel: EducationLevel;
  emoji: string;
  createdAt: number;
  updatedAt: number;
}

export interface NotebookEntry {
  id: string;
  notebookId: string;
  kind: EntryKind;
  titulo: string;
  contenido: string;
  imageUrl?: string;
  createdAt: number;
}

export interface PracticeExercise {
  id: string;
  notebookId: string;
  enunciado: string;
  concepto: string;
  dificultad: Difficulty;
  pistaInicial?: string;
  origen: 'ia' | 'plantilla' | 'manual';
  status: PracticeStatus;
  intentos: number;
  errores: Partial<Record<ErrorCategory, number>>;
  pasosRazonados: number;
  creadoDe?: string;
  createdAt: number;
  updatedAt: number;
  solvedAt?: number;
}

export interface ActivityEvent {
  id?: number;
  ts: number;
  source: ActivitySource;
  notebookId?: string;
  exerciseId?: string;
  tema?: string;
  esCorrecto: boolean;
  tipoError: ErrorCategory | null;
  nivel: EducationLevel;
}

export interface GeneratedExercise {
  enunciado: string;
  concepto: string;
  dificultad: Difficulty;
  pista_inicial: string;
}

export interface GenerateRequest {
  nivel: EducationLevel;
  tema: string;
  base: string;
  cantidad: number;
  dificultad?: Difficulty;
}

export interface TopicMemory {
  notebookId: string;
  titulo: string;
  emoji: string;
  nivel: EducationLevel;
  lastStudied: number;
  daysStudied: number;
  exercisesTotal: number;
  exercisesSolved: number;
  errors: Partial<Record<ErrorCategory, number>>;
  topError: ErrorCategory | null;
  mastery: number;
  status: 'nuevo' | 'avanzando' | 'domina' | 'refuerza';
}

export interface ErrorOperation {
  categoria: ErrorCategory;
  count: number;
  ejemplo: string;
  notebookTitulo: string;
}

export interface MemorySummary {
  hasData: boolean;
  lastActiveTs: number;
  daysAway: number;
  topics: TopicMemory[];
  solved: PracticeExercise[];
  errorOps: ErrorOperation[];
  mastered: string[];
  toReinforce: string[];
  totalSolved: number;
  totalExercises: number;
}
