// components/editor-flujo/templates.ts
import { MarkerType, type Edge, type Node } from '@xyflow/react';

export const edgeBase: Partial<Edge> = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, color: '#94a3b8' },
  style: { stroke: '#94a3b8', strokeWidth: 2 },
  labelStyle: { fill: '#fff', fontWeight: 700 },
  labelBgStyle: { fill: '#0f172a' },
};

const N = (id: string, type: string, x: number, y: number, data: Record<string, unknown> = {}): Node => ({
  id,
  type,
  position: { x, y },
  data,
});

const E = (source: string, target: string, sh = 'b', th = 't', label?: string): Edge => ({
  id: `e-${source}-${sh}-${target}`,
  source,
  target,
  sourceHandle: sh,
  targetHandle: th,
  label,
  ...edgeBase,
});


export interface Template { name: string; nodes: Node[]; edges: Edge[] }

export const TEMPLATES: Record<string, Template> = {
  for: {
    name: 'Ciclo FOR',
    nodes: [
      N('s', 'start', 230, 0),
      N('init', 'process', 210, 90, { label: 'i = 0', tag: 'init' }),
      N('c', 'decision', 204, 190, { label: 'i < 5' }),
      N('body', 'output', 210, 360, { label: 'i' }),
      N('upd', 'process', 210, 450, { label: 'i++', tag: 'update' }),
      N('e', 'end', 540, 220),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'c'),
      E('c', 'body', 'yes', 't', 'Sí'),
      E('body', 'upd'),
      E('upd', 'c', 'r', 'l'),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  while: {
    name: 'Ciclo WHILE',
    nodes: [
      N('s', 'start', 230, 0),
      N('init', 'process', 210, 90, { label: 'i = 0' }),
      N('c', 'decision', 204, 190, { label: 'i < 5' }),
      N('body', 'output', 210, 360, { label: 'i' }),
      N('upd', 'process', 210, 450, { label: 'i++' }),
      N('e', 'end', 540, 220),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'c'),
      E('c', 'body', 'yes', 't', 'Sí'),
      E('body', 'upd'),
      E('upd', 'c', 'r', 'l'),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  dowhile: {
    name: 'Ciclo DO WHILE',
    nodes: [
      N('s', 'start', 230, 0),
      N('init', 'process', 210, 90, { label: 'i = 1' }),
      N('body', 'output', 210, 190, { label: 'i' }),
      N('upd', 'process', 210, 290, { label: 'i++' }),
      N('c', 'decision', 204, 390, { label: 'i <= 5' }),
      N('e', 'end', 540, 420),
    ],
    edges: [
      E('s', 'init'),
      E('init', 'body'),
      E('body', 'upd'),
      E('upd', 'c'),
      E('c', 'body', 'yes', 'l', 'Sí'),
      E('c', 'e', 'no', 'l', 'No'),
    ],
  },

  switch: {
    name: 'SWITCH',
    nodes: [
      N('s', 'start', 230, 0),
      N('in', 'input', 205, 90, { label: 'opcion' }),
      N('sw', 'switch', 190, 190, { label: 'opcion', cases: ['1', '2', '3'] }),
      N('o1', 'output', 20, 470, { label: '"Opcion uno"' }),
      N('o2', 'output', 240, 470, { label: '"Opcion dos"' }),
      N('o3', 'output', 460, 470, { label: '"Opcion tres"' }),
      N('od', 'output', 680, 470, { label: '"Opcion invalida"' }),
      N('e', 'end', 430, 600),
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
