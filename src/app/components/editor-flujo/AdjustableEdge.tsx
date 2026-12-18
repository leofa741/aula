// components/editor-flujo/AdjustableEdge.tsx
'use client';

import type { PointerEvent } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Position,
  useReactFlow,
  type EdgeProps,
} from '@xyflow/react';

const STUB = 18; // tramo recto que sale / entra al nodo

const dir = (p: Position) =>
  p === Position.Top ? { x: 0, y: -1 } : p === Position.Bottom ? { x: 0, y: 1 } : p === Position.Left ? { x: -1, y: 0 } : { x: 1, y: 0 };

// Polilínea con esquinas redondeadas
function rounded(pts: { x: number; y: number }[], r = 10) {
  const p = pts.filter((q, i) => i === 0 || q.x !== pts[i - 1].x || q.y !== pts[i - 1].y);
  let d = `M ${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = { x: b.x + ((a.x - b.x) / l1) * rr, y: b.y + ((a.y - b.y) / l1) * rr };
    const p2 = { x: b.x + ((c.x - b.x) / l2) * rr, y: b.y + ((c.y - b.y) / l2) * rr };
    d += ` L ${p1.x} ${p1.y} Q ${b.x} ${b.y} ${p2.x} ${p2.y}`;
  }
  const last = p[p.length - 1];
  return d + ` L ${last.x} ${last.y}`;
}

export function AdjustableEdge(props: EdgeProps) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, style, data, label, selected } = props;
  const { setEdges, screenToFlowPosition } = useReactFlow();

  const chX = (data as any)?.chX as number | undefined; // posición X del tramo vertical (si el usuario la movió)
  const sd = dir(sourcePosition);
  const td = dir(targetPosition);
  const s1 = { x: sourceX + sd.x * STUB, y: sourceY + sd.y * STUB };
  const t1 = { x: targetX + td.x * STUB, y: targetY + td.y * STUB };

  let path: string;
  let hx: number;
  let hy: number;

  if (chX === undefined) {
    const [p, lx, ly] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 10 });
    path = p; hx = lx; hy = ly;
  } else {
    path = rounded([{ x: sourceX, y: sourceY }, s1, { x: chX, y: s1.y }, { x: chX, y: t1.y }, t1, { x: targetX, y: targetY }]);
    hx = chX;
    hy = (s1.y + t1.y) / 2;
  }

  // Etiqueta (Sí / No) cerca del nodo de origen
  const lblX = sd.y !== 0 ? sourceX + 16 : sourceX + sd.x * STUB * 1.6;
  const lblY = sd.y !== 0 ? sourceY + sd.y * STUB * 1.1 : sourceY - 12;

  const patch = (chXValue: number | undefined) =>
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, data: { ...e.data, chX: chXValue } } : e)));

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.buttons & 1)) return;
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    patch(Math.round(p.x));
  };

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{ ...style, stroke: selected ? '#a78bfa' : (style as any)?.stroke }}
      />
      <EdgeLabelRenderer>
        {label ? (
          <div
            className="nodrag nopan pointer-events-none absolute rounded bg-slate-950 px-1 text-[11px] font-bold text-slate-100"
            style={{ transform: `translate(-50%, -50%) translate(${lblX}px, ${lblY}px)` }}
          >
            {label as string}
          </div>
        ) : null}
        <div
          className="flow-ui nodrag nopan absolute cursor-ew-resize rounded-full border-2 border-violet-300 bg-violet-500/30 hover:bg-violet-400"
          title="Arrastrá para mover la línea hacia los costados (doble clic: restablecer)"
          style={{
            transform: `translate(-50%, -50%) translate(${hx}px, ${hy}px)`,
            width: selected ? 16 : 12,
            height: selected ? 16 : 12,
            pointerEvents: 'all',
            touchAction: 'none',
          }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onDoubleClick={() => patch(undefined)}
        />
      </EdgeLabelRenderer>
    </>
  );
}
