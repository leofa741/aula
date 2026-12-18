// components/editor-flujo/templates.ts
import { MarkerType, type Edge, type Node } from '@xyflow/react';

export const edgeBase: Partial<Edge> = {
  type: 'adjustable', // ver AdjustableEdge.tsx
  markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
  style: { stroke: '#94a3b8', strokeWidth: 2 },
};

const N = (id: string, type: string, x: number, y: number, data: Record<string, unknown> = {}): Node => ({
  id,
  type,
  position: { x, y },
  data,
});

const E = (
  source: string,
  target: string,
  sh = 'b',
  th = 't',
  label?: string,
  data?: Record<string, unknown>
): Edge => ({
  id: `e-${source}-${sh}-${target}`,
  source,
  target,
  sourceHandle: sh,
  targetHandle: th,
  label,
  data,
  ...edgeBase,
});

// Salida estándar: muestra un valor con salto de línea
const out = (label: string) => ({ label, fmt: 'd', nl: true });

export interface Template { name: string; nodes: Node[]; edges: Edge[] }

export const TEMPLATES: Record<string, Template> = {
  for: {
    name: 'Ciclo FOR',
    nodes: [
      N('s', 'start', 245, 0),
      N('init', 'process', 212, 90, { label: 'int i = 0', tag: 'init' }),
      N('c', 'decision', 204, 190, { label: 'i < 5' }),
      N('body', 'salida', 184, 360, out('i')),
      N('upd', 'process', 212, 470, { label: 'i++', tag: 'update' }),
      N('e', 'end', 540, 225),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'c'),
      E('c', 'body', 'yes', 't', 'Sí'),
      E('body', 'upd'),
      E('upd', 'c', 'b', 'l', undefined, { chX: 140 }),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  while: {
    name: 'Ciclo WHILE',
    nodes: [
      N('s', 'start', 245, 0),
      N('init', 'variable', 200, 90, { vtype: 'int', name: 'i', value: '0' }),
      N('c', 'decision', 204, 200, { label: 'i < 5' }),
      N('body', 'salida', 184, 370, out('i')),
      N('upd', 'process', 212, 480, { label: 'i++' }),
      N('e', 'end', 540, 235),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'c'),
      E('c', 'body', 'yes', 't', 'Sí'),
      E('body', 'upd'),
      E('upd', 'c', 'b', 'l', undefined, { chX: 140 }),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  dowhile: {
    name: 'Ciclo DO WHILE',
    nodes: [
      N('s', 'start', 245, 0),
      N('init', 'variable', 200, 90, { vtype: 'int', name: 'i', value: '1' }),
      N('body', 'salida', 184, 200, out('i')),
      N('upd', 'process', 212, 310, { label: 'i++' }),
      N('c', 'decision', 204, 410, { label: 'i <= 5' }),
      N('e', 'end', 540, 445),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'body'),
      E('body', 'upd'),
      E('upd', 'c'),
      E('c', 'body', 'yes', 'l', 'Sí', { chX: 140 }),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  switch: {
    name: 'SWITCH',
    nodes: [
      N('s', 'start', 245, 0),
      N('in', 'entrada', 175, 90, { mode: 'teclado', vtype: 'int', name: 'opcion' }),
      N('sw', 'switch', 180, 230, { label: 'opcion', cases: ['1', '2', '3'] }),
      N('o1', 'salida', -190, 520, out('"Opcion uno"')),
      N('o2', 'salida', 60, 520, out('"Opcion dos"')),
      N('o3', 'salida', 310, 520, out('"Opcion tres"')),
      N('od', 'salida', 560, 520, out('"Opcion invalida"')),
      N('e', 'end', 250, 670),
    ],
    edges: [
      E('s', 'in'),
      E('in', 'sw'),
      E('sw', 'o1', 'case-0'),
      E('sw', 'o2', 'case-1'),
      E('sw', 'o3', 'case-2'),
      E('sw', 'od', 'default'),
      E('o1', 'e'),
      E('o2', 'e'),
      E('o3', 'e'),
      E('od', 'e'),
    ],
  },
};
