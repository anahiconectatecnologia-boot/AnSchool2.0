export type EducationLevel = 'primaria' | 'secundaria' | 'preparatoria' | 'universidad';

export type ThemeMode = 'pro-tech' | 'pastel-study' | 'libreta-clasica';

export type AsyncStatus = 'idle' | 'loading' | 'error' | 'offline';

export type AIProviderName =
  | 'google-ai-studio'
  | 'groq'
  | 'nvidia-nim'
  | 'openrouter'
  | 'offline-fallback';

export type ErrorCategory =
  | 'signos'
  | 'despeje'
  | 'fracciones'
  | 'factorizacion'
  | 'derivacion'
  | 'integracion'
  | 'algebra_lineal'
  | 'geometria'
  | 'logica_general';

export interface Visual3DConfig {
  sceneType: 'cartesian_plot' | 'geometric_solid' | 'vector_space' | 'fraction_blocks';
  title: string;
  formula?: string;
  parameters: Record<string, number>;
  highlightErrorPoint?: [number, number, number];
  labelError?: string;
}

export interface TutorResponse {
  nivel: EducationLevel;
  transcripcion: string;
  es_correcto: boolean;
  paso_con_error: string | null;
  tipo_error: ErrorCategory | null;
  nivel_pista: 1 | 2 | 3;
  mensaje_socratico: string;
  micro_pregunta?: {
    enunciado: string;
    opciones?: string[];
    respuesta_esperada_patron: string;
  };
  xp_ganado: number;
  visual_3d_config?: Visual3DConfig;
  provider_used?: AIProviderName;
  model_used?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'tutor' | 'system';
  content: string;
  imageUrl?: string;
  timestamp: number;
  tutorData?: TutorResponse;
}
