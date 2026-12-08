import type { UcNode } from '../types';
import { DEFAULT_SIZES } from './factory';

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; width: number; height: number }

export function boxOf(node: UcNode): Box {
  const fallback = DEFAULT_SIZES[node.type ?? 'useCase'];
  return {
    x: node.position.x,
    y: node.position.y,
    width: node.width ?? node.measured?.width ?? fallback.width,
    height: node.height ?? node.measured?.height ?? fallback.height,
  };
}

export const centerOf = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** Punto donde la línea hacia `toward` corta el borde de la figura. */
export function borderPoint(node: UcNode, toward: Point): Point {
  const box = boxOf(node);
  const c = centerOf(box);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const hw = box.width / 2;
  const hh = box.height / 2;
  const scale =
    node.type === 'useCase'
      ? 1 / Math.sqrt((dx * dx) / (hw * hw) + (dy * dy) / (hh * hh))
      : Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return { x: c.x + dx * scale, y: c.y + dy * scale };
}

export function edgePoints(source: UcNode, target: UcNode): [Point, Point] {
  return [borderPoint(source, centerOf(boxOf(target))), borderPoint(target, centerOf(boxOf(source)))];
}

export function isInside(node: UcNode, boundary: UcNode): boolean {
  const c = centerOf(boxOf(node));
  const b = boxOf(boundary);
  return c.x >= b.x && c.x <= b.x + b.width && c.y >= b.y && c.y <= b.y + b.height;
}

/** El límite más pequeño que contiene al elemento. */
export function ownerBoundary(node: UcNode, nodes: UcNode[]): UcNode | undefined {
  const area = (n: UcNode) => boxOf(n).width * boxOf(n).height;
  return nodes
    .filter(
      (b) =>
        b.type === 'boundary' && b.id !== node.id && isInside(node, b) &&
        // Un límite solo puede estar dentro de otro mayor (evita ciclos)
        (node.type !== 'boundary' || area(b) > area(node)),
    )
    .sort((a, b) => area(a) - area(b))[0];
}
