export const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

const STOP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'al', 'a', 'en', 'por', 'para', 'con', 'y', 'o', 'su', 'sus', 'se', 'que', 'e']);

export function stem(w: string): string {
  if (w.length > 3 && w.endsWith('es') && /[nldrzj]$/.test(w.slice(0, -2))) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

export const tokens = (s: string) => norm(s).split(' ').filter((w) => w && !STOP.has(w)).map(stem);

function score(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  A.forEach((x) => { if (B.has(x)) inter++; });
  return inter / (A.size + B.size - inter);
}

/** Qué tan parecido es lo que escribió el alumno a alguna de las formas aceptadas (0 a 1). */
export function matchScore(label: string, aliases: string[]): number {
  const t = tokens(label);
  return Math.max(0, ...aliases.map((a) => score(t, tokens(a))));
}

const NOT_VERBS = new Set(['mujer', 'taller', 'lugar', 'hogar', 'azucar', 'militar', 'familiar', 'secretar', 'calendar', 'comer', 'dolar', 'pastor', 'ser']);
/** Heurística: ¿la primera palabra parece un verbo en infinitivo? (terminada en -ar, -er, -ir) */
export function startsWithVerb(label: string): boolean {
  const first = norm(label).split(' ')[0] ?? '';
  return first.length >= 4 && /(ar|er|ir)$/.test(first) && !NOT_VERBS.has(first);
}

export const pascal = (s: string) => norm(s).split(' ').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
export const camel = (s: string) => { const p = pascal(s); return p ? p[0].toLowerCase() + p.slice(1) : p; };
export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
