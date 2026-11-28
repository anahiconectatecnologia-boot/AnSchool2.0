export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function safeRegexTest(pattern: string, text: string): boolean {
  try {
    return new RegExp(pattern, 'i').test(text);
  } catch {
    return text.trim().toLowerCase() === pattern.trim().toLowerCase();
  }
}

export function formatNumber(n: number): string {
  const rounded = Math.round(n * 10000) / 10000;
  return String(rounded);
}

export function normalizeAnswer(text: string): string {
  return text
    .replace(/\$/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const CHEAT_PATTERN =
  /(d[aá](me|melo)|dime|resu[eé]lve(lo|me)?|pon(me)?|escribe(me)?)\b[^.?!]{0,40}\b(resultado|respuesta|soluci[oó]n|final)|solo (el|la) (resultado|respuesta)|ya dime|no quiero pensar/i;

export function wantsFinalAnswer(text: string): boolean {
  return CHEAT_PATTERN.test(text);
}

const VISUAL_PATTERN = /(visualiz|3d|gr[aá]fic|dibuj|mu[eé]str[ao]me|modelo|figura|ver(lo)? en)/i;

export function wantsVisual(text: string): boolean {
  return VISUAL_PATTERN.test(text);
}

const WHY_PATTERN = /(por qu[eé]|c[oó]mo es que|expl[ií]ca|expl[ií]came|no entiendo|de otra forma|otra manera|qu[eé] significa)/i;

export function isWhyQuestion(text: string): boolean {
  return WHY_PATTERN.test(text);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
