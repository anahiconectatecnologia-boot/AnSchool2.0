import type { TtsResult } from '@/types/api';
import {
  createContinuousListener,
  isRecognitionSupported,
  isSynthesisSupported,
  pickVoice,
  splitSentences,
  toSpokenText,
  whenVoicesReady,
  type ContinuousListener,
  type VoiceGender
} from '@/lib/speech';

export type CallPhase = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface CallEngineConfig {
  voice: VoiceGender;
  hd: boolean;
  getUserKey: () => string;

  handleUtterance: (text: string) => Promise<string | null>;
  onPhase: (phase: CallPhase) => void;
  onInterim: (text: string) => void;
  onUserText: (text: string) => void;
  onInterrupted: () => void;
  onNotice: (message: string) => void;
}

export interface CallEngine {
  start: (micOn: boolean) => Promise<void>;
  stop: () => void;
  setMic: (on: boolean) => void;
  setVoice: (voice: VoiceGender) => void;
  setHd: (hd: boolean) => void;
  setSpeaker: (on: boolean) => void;
  say: (text: string) => Promise<void>;
  submitText: (text: string) => void;
  interrupt: () => void;
  getOutputLevel: () => number;
  getMicLevel: () => number;
  support: { recognition: boolean; synthesis: boolean };
}

const SILENCE_MS = 1100;
const POLL_MS = 50;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function overlap(heard: string, spoken: string): number {
  const h = words(heard);
  if (h.length === 0) return 0;
  const set = new Set(words(spoken));
  return h.filter((w) => set.has(w)).length / h.length;
}

function decodePcm16(base64: string) {
  const bin = atob(base64);
  const len = Math.floor(bin.length / 2);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 32768;
  }
  return out;
}

export function createCallEngine(config: CallEngineConfig): CallEngine {
  let active = false;
  let micOn = true;
  let speakerOn = true;
  let voice = config.voice;
  let hd = config.hd;
  let hdFailed = false;
  let phase: CallPhase = 'idle';
  let turnToken = 0;
  let speakToken = 0;
  let buffer = '';
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let spokenText = '';
  let listener: ContinuousListener | null = null;

  let audioCtx: AudioContext | null = null;
  let micStream: MediaStream | null = null;
  let micAnalyser: AnalyserNode | null = null;
  let outAnalyser: AnalyserNode | null = null;
  let currentSource: AudioBufferSourceNode | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let micLevel = 0;
  let noiseFloor = 0.01;
  let loudFrames = 0;
  let browserSpeaking = false;
  let lastBoundary = 0;

  const support = { recognition: isRecognitionSupported(), synthesis: isSynthesisSupported() };

  const setPhase = (next: CallPhase) => {
    if (phase === next) return;
    phase = next;
    config.onPhase(next);
  };

  const restPhase = () => setPhase(micOn && listener ? 'listening' : 'idle');

  const stopOutput = () => {
    speakToken += 1;
    browserSpeaking = false;
    try {
      if (isSynthesisSupported()) window.speechSynthesis.cancel();
    } catch {

    }
    if (currentSource) {
      try {
        currentSource.onended = null;
        currentSource.stop();
      } catch {

      }
      currentSource = null;
    }
  };

  const interrupt = () => {
    if (phase !== 'speaking') return;
    stopOutput();
    loudFrames = 0;
    config.onInterrupted();
    restPhase();
  };

  const flush = async () => {
    flushTimer = null;
    const text = buffer.trim();
    buffer = '';
    config.onInterim('');
    if (text.length < 2 || !active) return;
    const mine = ++turnToken;
    config.onUserText(text);
    setPhase('thinking');
    let reply: string | null = null;
    try {
      reply = await config.handleUtterance(text);
    } catch {
      reply = null;
    }
    if (!active || mine !== turnToken) return;
    if (reply) await say(reply);
    else restPhase();
  };

  const queueFlush = () => {
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = setTimeout(() => void flush(), SILENCE_MS);
  };

  const onFinal = (text: string) => {
    if (!active || !micOn) return;
    if (phase === 'speaking') {
      if (overlap(text, spokenText) >= 0.6) return;
      interrupt();
    }
    buffer = buffer ? `${buffer} ${text}` : text;
    queueFlush();
  };

  const onInterim = (text: string) => {
    if (!active || !micOn) return;
    if (phase === 'speaking') {
      const count = words(text).length;
      if (count >= 2 && overlap(text, spokenText) < 0.5) interrupt();
      else return;
    }
    config.onInterim(text);
    if (flushTimer) queueFlush();
  };

  const playHd = async (text: string, token: number): Promise<boolean> => {
    if (!audioCtx || hdFailed) return false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: toSpokenText(text).slice(0, 600), voice, userKey: config.getUserKey() }),
        signal: controller.signal
      });
      clearTimeout(timer);
      const data = (await res.json()) as TtsResult;
      if (!data.ok || !data.audio) {
        hdFailed = true;
        config.onNotice('La voz HD de Gemini no está disponible (cuota o llave): uso la voz del navegador.');
        return false;
      }
      if (token !== speakToken) return true;
      const pcm = decodePcm16(data.audio);
      const rate = data.sampleRate ?? 24000;
      const buffer24 = audioCtx.createBuffer(1, pcm.length, rate);
      buffer24.copyToChannel(pcm, 0);
      const source = audioCtx.createBufferSource();
      source.buffer = buffer24;
      if (!outAnalyser) {
        outAnalyser = audioCtx.createAnalyser();
        outAnalyser.fftSize = 512;
        outAnalyser.connect(audioCtx.destination);
      }
      source.connect(outAnalyser);
      currentSource = source;
      await new Promise<void>((resolve) => {
        source.onended = () => resolve();
        source.start();
      });
      if (currentSource === source) currentSource = null;
      return true;
    } catch {
      hdFailed = true;
      config.onNotice('No pude usar la voz HD: continúo con la voz del navegador.');
      return false;
    }
  };

  const playBrowser = async (text: string, token: number): Promise<void> => {
    if (!isSynthesisSupported()) return;
    await whenVoicesReady();
    const picked = pickVoice(voice);
    const sentences = splitSentences(toSpokenText(text));
    browserSpeaking = true;
    for (const sentence of sentences) {
      if (token !== speakToken) break;
      await new Promise<void>((resolve) => {
        const u = new SpeechSynthesisUtterance(sentence);
        u.lang = picked.voice?.lang ?? 'es-MX';
        if (picked.voice) u.voice = picked.voice;
        u.pitch = picked.pitch;
        u.rate = picked.rate;
        u.onboundary = () => {
          lastBoundary = performance.now();
        };
        u.onend = () => resolve();
        u.onerror = () => resolve();
        try {
          window.speechSynthesis.speak(u);
        } catch {
          resolve();
        }
      });
    }
    if (token === speakToken) browserSpeaking = false;
  };

  const say = async (text: string): Promise<void> => {
    const clean = text.trim();
    if (!clean || !active) return;
    stopOutput();
    const token = speakToken;
    spokenText = clean;
    setPhase('speaking');
    if (speakerOn) {
      let played = false;
      if (hd && !hdFailed) played = await playHd(clean, token);
      if (!played && token === speakToken) await playBrowser(clean, token);
    } else {

      await new Promise((r) => setTimeout(r, Math.min(4000, 400 + clean.length * 20)));
    }
    if (token === speakToken && active) {
      browserSpeaking = false;
      restPhase();
    }
  };

  const poll = () => {
    if (micAnalyser && micOn) {
      const data = new Float32Array(micAnalyser.fftSize);
      micAnalyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      micLevel = micLevel * 0.6 + rms * 0.4;
      if (phase !== 'speaking') {
        noiseFloor = noiseFloor * 0.97 + Math.min(rms, 0.05) * 0.03;
        loudFrames = 0;
      } else {
        const threshold = Math.max(0.055, noiseFloor * 4);
        loudFrames = rms > threshold ? loudFrames + 1 : Math.max(0, loudFrames - 1);
        if (loudFrames >= 6) interrupt();
      }
    } else {
      micLevel *= 0.8;
    }
  };

  return {
    support,
    async start(initialMic: boolean) {
      active = true;
      micOn = initialMic;
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => undefined);
      }
      if (navigator.mediaDevices?.getUserMedia && audioCtx) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          });
          const src = audioCtx.createMediaStreamSource(micStream);
          micAnalyser = audioCtx.createAnalyser();
          micAnalyser.fftSize = 1024;
          src.connect(micAnalyser);
          micStream.getAudioTracks().forEach((t) => (t.enabled = micOn));
        } catch {
          micOn = false;
          config.onNotice('No tengo permiso para usar el micrófono. Puedes escribir tus mensajes abajo.');
        }
      }
      if (support.recognition && micOn) {
        listener = createContinuousListener({
          lang: 'es-MX',
          onInterim,
          onFinal,
          onFatal: (reason) => {
            listener = null;
            micOn = false;
            config.onNotice(
              reason === 'not-allowed' || reason === 'service-not-allowed'
                ? 'El navegador bloqueó el micrófono. Revisa el permiso o escribe tus mensajes.'
                : 'Se interrumpió el reconocimiento de voz. Pulsa el micrófono para reactivarlo.'
            );
            setPhase('idle');
          }
        });
        if (!listener || !listener.start()) {
          listener = null;
          config.onNotice('No pude iniciar el dictado por voz. Puedes escribir tus mensajes abajo.');
        }
      } else if (!support.recognition) {
        config.onNotice('Tu navegador no tiene dictado por voz (usa Chrome, Edge o Safari). Puedes escribir tus mensajes.');
      }
      pollTimer = setInterval(poll, POLL_MS);
      restPhase();
    },
    stop() {
      active = false;
      turnToken += 1;
      if (flushTimer) clearTimeout(flushTimer);
      if (pollTimer) clearInterval(pollTimer);
      listener?.stop();
      listener = null;
      stopOutput();
      micStream?.getTracks().forEach((t) => t.stop());
      micStream = null;
      void audioCtx?.close().catch(() => undefined);
      audioCtx = null;
      micAnalyser = null;
      outAnalyser = null;
      setPhase('idle');
    },
    setMic(on: boolean) {
      micOn = on;
      micStream?.getAudioTracks().forEach((t) => (t.enabled = on));
      if (on) {
        if (!listener && support.recognition) {
          listener = createContinuousListener({
            lang: 'es-MX',
            onInterim,
            onFinal,
            onFatal: () => {
              listener = null;
              micOn = false;
              config.onNotice('El navegador bloqueó el micrófono.');
              setPhase('idle');
            }
          });
        }
        listener?.start();
        if (phase === 'idle') restPhase();
      } else {
        listener?.stop();
        if (flushTimer) {
          clearTimeout(flushTimer);
          void flush();
        }
        config.onInterim('');
        if (phase === 'listening') setPhase('idle');
      }
    },
    setVoice(next: VoiceGender) {
      voice = next;
    },
    setHd(next: boolean) {
      hd = next;
      if (next) hdFailed = false;
    },
    setSpeaker(on: boolean) {
      speakerOn = on;
      if (!on) stopOutput();
    },
    say,
    submitText(text: string) {
      if (!active) return;
      if (phase === 'speaking') interrupt();
      buffer = buffer ? `${buffer} ${text}` : text;
      void flush();
    },
    interrupt,
    getOutputLevel() {
      if (phase !== 'speaking') return 0;
      if (outAnalyser && currentSource) {
        const data = new Float32Array(outAnalyser.fftSize);
        outAnalyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        return Math.min(1, Math.sqrt(sum / data.length) * 5);
      }
      if (browserSpeaking) {
        const now = performance.now();
        const fresh = now - lastBoundary < 260 ? 1 : 0.55;
        return Math.min(1, (0.25 + 0.55 * Math.abs(Math.sin(now / 85)) + Math.random() * 0.12) * fresh);
      }
      return speakerOn ? 0 : 0.35 + 0.3 * Math.abs(Math.sin(performance.now() / 110));
    },
    getMicLevel() {
      return Math.min(1, micLevel * 8);
    }
  };
}
