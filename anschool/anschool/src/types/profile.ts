import type { EducationLevel } from '@/types/anschool';

export type Gender = 'mujer' | 'hombre' | 'neutro';

export interface StudentProfile {
  name: string;
  gender: Gender;
  avatar: string;
  level: EducationLevel;
  grade: string;
  createdAt: number;
}

export const AVATARS = ['🦊', '🐼', '🦉', '🐙', '🦄', '🐯', '🐸', '🚀', '🎧', '🧠', '⚡', '🌟'];

export const AVATARS_BY_GENDER: Record<Gender, string[]> = {
  mujer: ['👩‍🎓', '👩‍🚀', '👩‍🔬', '👩‍💻', '🦸‍♀️', '🧜‍♀️', '🧙‍♀️', '🦊', '🐼', '🦄', '🌟', '⚡'],
  hombre: ['👨‍🎓', '👨‍🚀', '👨‍🔬', '👨‍💻', '🦸‍♂️', '🧜‍♂️', '🧙‍♂️', '🦊', '🐼', '🐯', '🌟', '⚡'],
  neutro: AVATARS
};

export const GENDER_LABEL: Record<Gender, string> = { mujer: 'Mujer', hombre: 'Hombre', neutro: 'Prefiero no decirlo' };

export const welcomeWord = (g: Gender): string => (g === 'mujer' ? 'Bienvenida' : g === 'hombre' ? 'Bienvenido' : 'Te damos la bienvenida');

export const GRADES: Record<EducationLevel, string[]> = {
  primaria: ['1° primaria', '2° primaria', '3° primaria', '4° primaria', '5° primaria', '6° primaria'],
  secundaria: ['1° secundaria', '2° secundaria', '3° secundaria'],
  preparatoria: ['1° semestre', '2° semestre', '3° semestre', '4° semestre', '5° semestre', '6° semestre'],
  universidad: ['1° semestre', '2° semestre', '3° semestre', '4° semestre', '5° semestre', '6° semestre', '7° semestre o más']
};
