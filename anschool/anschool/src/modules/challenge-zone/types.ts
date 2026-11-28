import type { EducationLevel } from '@/types/anschool';
import type { Gender } from '@/types/profile';
import type { AvatarLook, CarLook } from './avatar/look';

export type Level = EducationLevel;

export type GameId = 'architect' | 'lightning' | 'detective' | 'patterns' | 'concepts';

export interface Question {
  id: string;
  prompt: string;

  detail?: string[];
  options: string[];
  answer: number;

  hints: [string, string, string];
  topic: string;
}

export interface GameProfile {
  user_id: string;
  edupuntos: number;
  racha: number;
  ultima_fecha: string;
  equipo_activo: { car: string; trail: string; avatar: string };
  stats: { games: number; correct: number; races: number; wins: number; bestArchitect: number };
  misiones: { fecha: string; hechas: string[]; progreso: Record<string, number> };
  logros: string[];
  mejoras: UpgradeLevels;
  look: AvatarLook;
  look_listo: boolean;
  carLook: CarLook;
  premios: string[];
  total_ganado: number;
  updatedAt: number;
}

export interface UpgradeLevels {
  speed: number;
  handling: number;
  nitro: number;
  jump: number;
}

export type UnlockKind = 'always' | 'games' | 'races' | 'wins' | 'correct' | 'earned' | 'racha';

export interface Unlock {
  kind: UnlockKind;
  value: number;
}

export interface GameInventory {
  user_id: string;
  items: string[];
  updatedAt: number;
}

export interface RaceRoom {
  id: string;
  user_id: string;
  codigo: string;
  modo: 'cpu' | 'local';
  estado: 'esperando' | 'en_curso' | 'terminada';
  zonas: { zona: number; tema: string; resuelta: boolean }[];
  posiciones: { nombre: string; progreso: number; bot: boolean }[];
  createdAt: number;
  updatedAt: number;
}

export interface StudentContext {
  userId: string;
  nombre: string;
  genero: Gender;
  avatar: string;
  tema_actual: string;
  nivel_academico: Level;
  xp: number;
  racha: number;
}

export interface ShopItem {
  id: string;
  kind: 'car' | 'trail' | 'avatar';
  name: string;
  price: number;
  color: string;
  emoji: string;
  gendered?: Record<Gender, string>;
  speed?: number;
  handling?: number;
  nitro?: number;
  unlock: Unlock;
}
