import type { ERNodeType } from "../types";

export interface Box { x: number; y: number; width: number; height: number; type: ERNodeType }
export interface Point { x: number; y: number }

const center = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Punto del borde de la figura (rectángulo, elipse o rombo) mirando hacia `to`. */
function border(b: Box, to: Point): Point {
  const c = center(b);
  const dx = to.x - c.x, dy = to.y - c.y;
  if (!dx && !dy) return c;
  const nx = Math.abs(dx) / (b.width / 2), ny = Math.abs(dy) / (b.height / 2);
  const k = b.type === "entity" ? 1 / Math.max(nx, ny) : b.type === "relationship" ? 1 / (nx + ny) : 1 / Math.hypot(nx, ny);
  return { x: c.x + dx * k, y: c.y + dy * k };
}

/** `offset` separa enlaces paralelos (relaciones recursivas). */
export function linkGeometry(a: Box, b: Box, offset = 0) {
  const ca = center(a), cb = center(b);
  const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1;
  const nx = -(cb.y - ca.y) / len, ny = (cb.x - ca.x) / len;
  const control = { x: (ca.x + cb.x) / 2 + nx * offset * 2, y: (ca.y + cb.y) / 2 + ny * offset * 2 };
  const s = border(a, control), t = border(b, control);
  const path = `M ${s.x} ${s.y} Q ${control.x} ${control.y} ${t.x} ${t.y}`;
  const label = { x: 0.25 * s.x + 0.5 * control.x + 0.25 * t.x, y: 0.25 * s.y + 0.5 * control.y + 0.25 * t.y };
  return { path, label };
}

export function parallelOffset(edges: { id: string; source: string; target: string }[], id: string) {
  const me = edges.find((e) => e.id === id);
  if (!me) return 0;
  const group = edges.filter((e) =>
    (e.source === me.source && e.target === me.target) || (e.source === me.target && e.target === me.source));
  if (group.length < 2) return 0;
  const sign = me.source < me.target ? 1 : -1;
  return (group.findIndex((e) => e.id === id) - (group.length - 1) / 2) * 56 * sign;
}
