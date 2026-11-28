import type { Level } from '../types';

export const W = 360;
export const H = 560;
export const ROAD_L = 50;
export const ROAD_R = 310;
export const PLAYER_Y = 430;
export const SCALE = 0.9;
export const TRACK_LEN = 10000;
export const GATES: { at: number; zone: 1 | 2 | 3 }[] = [
  { at: 300, zone: 1 },
  { at: 2000, zone: 1 },
  { at: 3600, zone: 2 },
  { at: 5300, zone: 2 },
  { at: 7000, zone: 3 },
  { at: 8700, zone: 3 }
];
export const ZONE_NAMES = ['', 'Zona 1 · Cálculo', 'Zona 2 · Patrones', 'Zona 3 · Conceptos'];
export const BOT_NAMES = ['Vector', 'Pixel', 'Nova'];
export const BOT_COLORS = ['#22d3ee', '#facc15', '#a78bfa'];

export interface Bot {
  name: string;
  color: string;
  dist: number;
  speed: number;
  base: number;
  laneX: number;
  surge: number;
  nextSurge: number;
  finishedAt: number | null;
}

export interface Obstacle {
  d: number;
  x: number;
  hit: boolean;
}

export interface Particle {
  x: number;
  y: number;
  life: number;
}

export interface Sim {
  t: number;
  dist: number;
  speed: number;
  x: number;
  nitro: number;
  nitroMax: number;
  nitroOn: boolean;
  slow: number;
  invuln: number;
  shake: number;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  auto: boolean;
  wantNitro: boolean;
  wantJump: boolean;
  air: number;
  airTotal: number;
  jumpCd: number;
  jumps: number;
  bots: Bot[];
  obstacles: Obstacle[];
  particles: Particle[];
  finished: boolean;
  finishTime: number;
  gatesTriggered: number;
  hits: number;
  car: CarStatsLite;
}

export interface CarStatsLite {
  speed: number;
  handling: number;
  nitro: number;
  jump: number;
}

export function hashCode(code: string): number {
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export const normalizeCode = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

const LEVEL_BOOST: Record<Level, number> = { primaria: 0, secundaria: 4, preparatoria: 8, universidad: 12 };
export const laneCenters = (): number[] => {
  const w = (ROAD_R - ROAD_L) / 3;
  return [ROAD_L + w / 2, ROAD_L + w * 1.5, ROAD_L + w * 2.5];
};

export function createSim(level: Level, rng: () => number, car: CarStatsLite): Sim {
  const lanes = laneCenters();
  const bots: Bot[] = BOT_NAMES.map((name, i) => {
    const base = 214 + LEVEL_BOOST[level] + (i - 1) * 6;
    return { name, color: BOT_COLORS[i], dist: -30 * (i + 1), speed: 0, base, laneX: lanes[(i + 2) % 3], surge: 0, nextSurge: 3 + rng() * 5, finishedAt: null };
  });
  const obstacles: Obstacle[] = [];
  for (let d = 500; d < TRACK_LEN - 400; d += 220 + rng() * 180) {

    if (GATES.some((g) => Math.abs(g.at - d) < 120)) continue;
    obstacles.push({ d, x: lanes[Math.floor(rng() * 3)] + (rng() - 0.5) * 18, hit: false });
  }
  return {
    t: 0,
    dist: 0,
    speed: 0,
    x: lanes[1],
    nitro: 25,
    nitroMax: 100,
    nitroOn: false,
    slow: 0,
    invuln: 0,
    shake: 0,
    left: false,
    right: false,
    up: false,
    down: false,
    auto: false,
    wantNitro: false,
    wantJump: false,
    air: 0,
    airTotal: 0,
    jumpCd: 0,
    jumps: 0,
    bots,
    obstacles,
    particles: [],
    finished: false,
    finishTime: 0,
    gatesTriggered: 0,
    hits: 0,
    car
  };
}

export function liftOf(s: Sim): number {
  if (s.air <= 0 || s.airTotal <= 0) return 0;
  return Math.sin(Math.PI * (1 - s.air / s.airTotal)) * 38;
}

export function rankOf(s: Sim): number {
  return 1 + s.bots.filter((b) => b.dist > s.dist || b.finishedAt !== null).length;
}

export function addNitro(s: Sim, amount: number): void {
  s.nitro = Math.max(0, Math.min(s.nitroMax, s.nitro + amount * s.car.nitro));
}

export function penalize(s: Sim): void {
  s.slow = 1.6;
  s.nitro = Math.max(0, s.nitro - 15);
  s.shake = 0.3;
}

export function step(s: Sim, dt: number, rng: () => number): void {
  if (s.finished) return;
  s.t += dt;
  const lanes = laneCenters();

  const steerSpeed = 230 * s.car.handling;
  if (s.left) s.x -= steerSpeed * dt;
  if (s.right) s.x += steerSpeed * dt;
  s.x = Math.max(ROAD_L + 18, Math.min(ROAD_R - 18, s.x));
  const gas = s.up || (s.auto && !s.down);
  s.nitroOn = s.wantNitro && s.nitro > 0 && gas;
  if (s.nitroOn) s.nitro = Math.max(0, s.nitro - 30 * dt);
  const cruise = 230 * s.car.speed;
  let target = 0;
  let accel = 160;
  if (gas) {
    target = cruise * (s.nitroOn ? 1.55 : 1);
    if (s.slow > 0) target *= 0.55;
    accel = 320;
  } else if (s.down) {
    target = -90;
    accel = s.speed > 0 ? 620 : 240;
  }
  s.slow = Math.max(0, s.slow - dt);
  s.invuln = Math.max(0, s.invuln - dt);
  s.shake = Math.max(0, s.shake - dt);
  s.jumpCd = Math.max(0, s.jumpCd - dt);
  if (s.air > 0) s.air = Math.max(0, s.air - dt);
  if (s.wantJump && s.air <= 0 && s.jumpCd <= 0) {
    s.airTotal = 0.75 * s.car.jump;
    s.air = s.airTotal;
    s.jumpCd = s.airTotal + 0.3;
    s.jumps += 1;
  }
  s.speed += Math.max(-accel * 2 * dt, Math.min(accel * dt, target - s.speed));
  s.dist = Math.max(0, s.dist + s.speed * dt);
  if (s.dist === 0 && s.speed < 0) s.speed = 0;
  for (const o of s.obstacles) {
    if (!o.hit && s.invuln <= 0 && s.air <= 0 && Math.abs(o.d - s.dist) < 22 && Math.abs(o.x - s.x) < 24) {
      o.hit = true;
      s.hits += 1;
      s.invuln = 1;
      penalize(s);
    }
  }

  if (s.nitroOn) s.particles.push({ x: s.x + (rng() - 0.5) * 10, y: PLAYER_Y + 24, life: 0.45 });
  for (const p of s.particles) {
    p.life -= dt;
    p.y += 160 * dt;
  }
  if (s.particles.length > 48) s.particles.splice(0, s.particles.length - 48);
  s.particles = s.particles.filter((p) => p.life > 0);

  for (const b of s.bots) {
    if (b.finishedAt !== null) continue;
    b.nextSurge -= dt;
    if (b.nextSurge <= 0) {
      b.surge = 1.4;
      b.nextSurge = 5 + rng() * 5;
    }
    b.surge = Math.max(0, b.surge - dt);
    const gap = b.dist - s.dist;
    const band = gap > 300 ? 0.95 : gap < -300 ? 1.05 : 1;
    const tgt = b.base * band * (b.surge > 0 ? 1.22 : 1);
    b.speed += Math.max(-300 * dt, Math.min(300 * dt, tgt - b.speed));
    b.dist += b.speed * dt;
    b.laneX = Math.max(ROAD_L + 18, Math.min(ROAD_R - 18, b.laneX + Math.sin(s.t * 0.8 + b.base) * 6 * dt));
    if (b.dist >= TRACK_LEN) b.finishedAt = s.t;
  }
  void lanes;
  if (s.dist >= TRACK_LEN) {
    s.finished = true;
    s.finishTime = s.t;
  }
}

export function zoneOf(dist: number): 1 | 2 | 3 {
  return dist < TRACK_LEN / 3 ? 1 : dist < (TRACK_LEN * 2) / 3 ? 2 : 3;
}

export function racePoints(pos: number, gatesCorrect: number, hits: number): number {
  return Math.max(10, 20 + (4 - Math.min(pos, 4)) * 18 + gatesCorrect * 8 - hits * 2);
}
