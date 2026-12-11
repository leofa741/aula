export const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

const words = (s: string) => stripAccents(s).split(/[^A-Za-z0-9]+/).filter(Boolean);

export function toPascal(s: string): string {
  const out = words(s).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return /^[0-9]/.test(out) ? `_${out}` : out;
}

export const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
export const upperFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const toCamel = (s: string) => lowerFirst(toPascal(s));

export const isIdentifier = (s: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);

export function slug(s: string, fallback = 'proyecto'): string {
  const out = words(s).join('-').toLowerCase();
  return out || fallback;
}

/** Singular aproximado de un sustantivo en español. */
export function singularize(word: string): string {
  const w = word.toLowerCase();
  if (w.length < 4) return w;
  if (w.endsWith('ciones')) return w.slice(0, -6) + 'ción';
  if (w.endsWith('siones')) return w.slice(0, -6) + 'sión';
  if (/[lnrdzj]es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export const pluralize = (name: string) =>
  /[aeiou]$/i.test(name) ? `${name}s` : /s$/i.test(name) ? name : `${name}es`;
