/** Punto del borde de un rectángulo por donde sale una línea hacia `to`. */
export function boxEdge(b: { x: number; y: number; w: number; h: number }, to: { x: number; y: number }) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const dx = to.x - cx, dy = to.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min((b.w / 2) / (Math.abs(dx) || 1e-9), (b.h / 2) / (Math.abs(dy) || 1e-9));
  return { x: cx + dx * t, y: cy + dy * t };
}
