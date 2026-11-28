const KEY = 'anschool-challenge-sfx';

let ctx: AudioContext | null = null;
let enabled = true;

export function loadSfxPref(): boolean {
  try {
    enabled = window.localStorage.getItem(KEY) !== '0';
  } catch {
    enabled = true;
  }
  return enabled;
}

export function setSfxEnabled(on: boolean): void {
  enabled = on;
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {

  }
}

export const isSfxEnabled = (): boolean => enabled;

function ac(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    if (!ctx || ctx.state === 'closed') {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.06, delay = 0): void {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {

  }
}

export const sfx = {
  ok: () => {
    tone(660, 0.12, 'triangle');
    tone(880, 0.16, 'triangle', 0.06, 0.09);
  },
  bad: () => tone(160, 0.28, 'sawtooth', 0.05),
  click: () => tone(520, 0.05, 'square', 0.025),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, i * 0.11)),
  nitro: () => tone(220, 0.5, 'sawtooth', 0.04)
};

export function closeAudio(): void {
  try {
    if (ctx && ctx.state !== 'closed') void ctx.close();
  } catch {

  }
  ctx = null;
}

export function vibrate(ms: number): void {
  try {
    if (enabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch {

  }
}
