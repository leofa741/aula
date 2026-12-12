import type { Shape } from '../types';
import { UC_RX, UC_RY } from '../validate';

export const WORLD = { w: 1000, h: 640 };
export const ACTOR = { w: 56, h: 84 };

/** Punto del borde de la figura por donde sale una línea hacia `to` (para que las flechas toquen el borde, no el centro). */
export function edgePoint(s: Shape, to: { x: number; y: number }): { x: number; y: number } {
  const dx = to.x - s.x, dy = to.y - s.y;
  const len = Math.hypot(dx, dy) || 1;
  if (s.kind === 'usecase') {
    const t = 1 / Math.sqrt((dx / len / UC_RX) ** 2 + (dy / len / UC_RY) ** 2);
    return { x: s.x + (dx / len) * t, y: s.y + (dy / len) * t };
  }
  // actor: rectángulo imaginario
  const hx = ACTOR.w / 2, hy = ACTOR.h / 2;
  const t = Math.min(hx / Math.abs(dx / len || 1e-9), hy / Math.abs(dy / len || 1e-9));
  return { x: s.x + (dx / len) * t, y: s.y + (dy / len) * t };
}

/** Parte un nombre largo en hasta 3 líneas. */
export function wrap(label: string, max: number): string[] {
  const words = label.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, max - 1) + '…'; }
  return lines.length ? lines : [''];
}

export function boxEdge(b: { x: number; y: number; w: number; h: number }, to: { x: number; y: number }) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const dx = to.x - cx, dy = to.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min((b.w / 2) / (Math.abs(dx) || 1e-9), (b.h / 2) / (Math.abs(dy) || 1e-9));
  return { x: cx + dx * t, y: cy + dy * t };
}
