import { CHAR_W } from "./constants";

let counter = 0;
/** Id corto y único dentro de la sesión (no usar para SSR: ver `sampleDiagram`, que usa ids fijos). */
export const uid = (prefix = "x") =>
  `${prefix}_${Date.now().toString(36).slice(-4)}${(counter++).toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;

export const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export function truncate(text: string, max: number): string {
  if (max < 2) return "…";
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

/** Ajuste de línea voraz por número de caracteres (respeta saltos de línea). */
export function wrapText(text: string, maxChars: number): string[] {
  const out: string[] = [];
  const limit = Math.max(4, maxChars);
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = "";
    for (let w of words) {
      while (w.length > limit) {
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(w.slice(0, limit));
        w = w.slice(limit);
      }
      if (!line) line = w;
      else if (line.length + 1 + w.length <= limit) line += " " + w;
      else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [""];
}

export const textWidth = (s: string, size = 12) => s.length * CHAR_W * (size / 12);

/** Nombre de archivo seguro a partir del título. */
export function slugify(s: string): string {
  const base = s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "diagrama-secuencia";
}

export function displayName(p: { name: string; classifier?: string }): string {
  return p.classifier ? `${p.name}:${p.classifier}` : p.name;
}
