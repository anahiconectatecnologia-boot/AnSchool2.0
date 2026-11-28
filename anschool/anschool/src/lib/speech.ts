interface RecognitionResultAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionResultAlternative;
}

interface RecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
}

interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionConstructor = new () => RecognitionInstance;

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean {
  return getRecognitionConstructor() !== null;
}

export function isSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export interface ListenOptions {
  lang?: string;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export function startListening(options: ListenOptions): (() => void) | null {
  const Ctor = getRecognitionConstructor();
  if (!Ctor) return null;
  let recognition: RecognitionInstance;
  try {
    recognition = new Ctor();
  } catch {
    return null;
  }
  recognition.lang = options.lang ?? 'es-MX';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) finalText += text;
      else interim += text;
    }
    if (interim && options.onInterim) options.onInterim(interim);
    if (finalText) options.onFinal(finalText.trim());
  };
  recognition.onerror = (event) => {
    if (options.onError) options.onError(event.error ?? 'error');
  };
  recognition.onend = () => {
    if (options.onEnd) options.onEnd();
  };
  try {
    recognition.start();
  } catch {
    return null;
  }
  return () => {
    try {
      recognition.stop();
    } catch {
      return;
    }
  };
}

const LATEX_WORDS: Array<[RegExp, string]> = [
  [/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1 sobre $2'],
  [/\\sqrt\{([^{}]*)\}/g, 'raíz de $1'],
  [/\^\{?2\}?/g, ' al cuadrado'],
  [/\^\{?3\}?/g, ' al cubo'],
  [/\^\{?([0-9a-z]+)\}?/g, ' elevado a $1'],
  [/\\cdot|\\times/g, ' por '],
  [/\\Rightarrow|\\rightarrow|\\to/g, ' entonces '],
  [/\\vec\s*\{?([a-z])\}?/g, 'vector $1'],
  [/\\mathbf\s*\{?([a-z])\}?/g, '$1'],
  [/\\det/g, 'determinante'],
  [/\\neq/g, ' distinto de '],
  [/\\leq?/g, ' menor o igual que '],
  [/\\geq?/g, ' mayor o igual que '],
  [/\\int/g, 'integral de '],
  [/\\pi/g, 'pi'],
  [/\\[a-zA-Z]+/g, ' '],
  [/[{}]/g, ''],
  [/=/g, ' igual a '],
  [/\+/g, ' más '],
  [/(\d)\s*-\s*(\d)/g, '$1 menos $2'],
  [/\s-\s?/g, ' menos '],
  [/\*\*/g, '']
];

export function toSpokenText(text: string): string {
  let out = text.replace(/\$\$?/g, ' ');
  for (const [pattern, replacement] of LATEX_WORDS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function speak(text: string, onEnd?: () => void): boolean {
  if (!isSynthesisSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(toSpokenText(text));
    utterance.lang = 'es-MX';
    utterance.rate = 1;
    const voices = window.speechSynthesis.getVoices();
    const spanish = voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ?? voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (spanish) utterance.voice = spanish;
    utterance.onend = () => {
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      if (onEnd) onEnd();
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (!isSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    return;
  }
}

export interface ContinuousListenerOptions {
  lang?: string;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onSpeechStart?: () => void;
  onFatal?: (reason: string) => void;
}

export interface ContinuousListener {
  start: () => boolean;
  stop: () => void;
}

export function createContinuousListener(options: ContinuousListenerOptions): ContinuousListener | null {
  const Ctor = getRecognitionConstructor();
  if (!Ctor) return null;
  let recognition: RecognitionInstance | null = null;
  let running = false;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;

  const build = (): RecognitionInstance | null => {
    let r: RecognitionInstance;
    try {
      r = new Ctor();
    } catch {
      return null;
    }
    r.lang = options.lang ?? 'es-MX';
    r.continuous = true;
    r.interimResults = true;
    r.onspeechstart = () => {
      if (options.onSpeechStart) options.onSpeechStart();
    };
    r.onresult = (event) => {
      failures = 0;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          if (text.trim()) options.onFinal(text.trim());
        } else {
          interim += text;
        }
      }
      if (interim.trim()) options.onInterim(interim.trim());
    };
    r.onerror = (event) => {
      const reason = event.error ?? 'error';
      if (reason === 'not-allowed' || reason === 'service-not-allowed' || reason === 'audio-capture') {
        running = false;
        if (options.onFatal) options.onFatal(reason);
      }
    };
    r.onend = () => {
      if (!running) return;
      failures += 1;
      if (failures > 12) {
        running = false;
        if (options.onFatal) options.onFatal('too-many-restarts');
        return;
      }
      restartTimer = setTimeout(() => {
        if (!running) return;
        try {
          recognition?.start();
        } catch {

        }
      }, 250);
    };
    return r;
  };

  return {
    start: () => {
      if (running) return true;
      recognition = build();
      if (!recognition) return false;
      running = true;
      failures = 0;
      try {
        recognition.start();
        return true;
      } catch {
        running = false;
        return false;
      }
    },
    stop: () => {
      running = false;
      if (restartTimer) clearTimeout(restartTimer);
      try {
        recognition?.abort();
      } catch {

      }
      recognition = null;
    }
  };
}

export type VoiceGender = 'female' | 'male';

const FEMALE_HINT = /(helena|sabina|paulina|m[oó]nica|luc[ií]a|elena|laura|marisol|female|mujer|dalia|salome|elvira|paloma|camila|sof[ií]a|mar[ií]a|esperanza|ximena|valentina|catalina|google espa[nñ]ol(?! de estados))/i;
const MALE_HINT = /(jorge|diego|pablo|ra[uú]l|carlos|juan|male|hombre|[aá]lvaro|enrique|andr[eé]s|gonzalo|jaime|jes[uú]s|miguel|tom[aá]s|ricardo|arnau|alonso|gerardo|luciano|mateo|santiago|google espa[nñ]ol de estados)/i;

export interface PickedVoice {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
  rate: number;
  exact: boolean;
}

export function pickVoice(gender: VoiceGender): PickedVoice {
  const base: PickedVoice = {
    voice: null,
    pitch: gender === 'female' ? 1.12 : 0.78,
    rate: gender === 'female' ? 1.02 : 0.96,
    exact: false
  };
  if (!isSynthesisSupported()) return base;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (voices.length === 0) return base;
  const hint = gender === 'female' ? FEMALE_HINT : MALE_HINT;
  const other = gender === 'female' ? MALE_HINT : FEMALE_HINT;
  const mx = (v: SpeechSynthesisVoice) => (v.lang.toLowerCase().startsWith('es-mx') ? 1 : 0);
  const matches = voices.filter((v) => hint.test(v.name) && !other.test(v.name)).sort((a, b) => mx(b) - mx(a));
  if (matches.length > 0) {
    return { voice: matches[0], pitch: gender === 'female' ? 1.04 : 0.92, rate: 1, exact: true };
  }
  const neutral = [...voices].sort((a, b) => mx(b) - mx(a))[0];
  return { ...base, voice: neutral ?? null };
}

export function whenVoicesReady(timeoutMs = 1200): Promise<void> {
  return new Promise((resolve) => {
    if (!isSynthesisSupported()) return resolve();
    if (window.speechSynthesis.getVoices().length > 0) return resolve();
    const done = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', done);
      resolve();
    };
    window.speechSynthesis.addEventListener('voiceschanged', done);
    setTimeout(done, timeoutMs);
  });
}

export function splitSentences(text: string): string[] {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?¡¿\n]+[.!?]*/g) ?? [text];
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}
