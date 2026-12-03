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

const STUB = 18;

const dir = (p: Position) =>
  p === Position.Top ? { x: 0, y: -1 }
  : p === Position.Bottom ? { x: 0, y: 1 }
  : p === Position.Left ? { x: -1, y: 0 }
  : { x: 1, y: 0 };

function rounded(pts: { x: number; y: number }[], r = 10) {
  const p = pts.filter((q, i) => i === 0 || q.x !== pts[i - 1].x || q.y !== pts[i - 1].y);
  if (p.length < 2) return `M ${p[0]?.x ?? 0} ${p[0]?.y ?? 0}`;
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

  // ✅ chX = handle violeta (eje X)
  // ✅ chY = handle cyan (eje Y)
  const dataObj = (data ?? {}) as Record<string, unknown>;
  const chX = typeof dataObj.chX === 'number' ? dataObj.chX : undefined;
  const chY = typeof dataObj.chY === 'number' ? dataObj.chY : undefined;

  const sd = dir(sourcePosition);
  const td = dir(targetPosition);
  const s1 = { x: sourceX + sd.x * STUB, y: sourceY + sd.y * STUB };
  const t1 = { x: targetX + td.x * STUB, y: targetY + td.y * STUB };

  let path: string;
  let hx = sourceX;
  let hy = sourceY;
  let h2x = targetX;
  let h2y = targetY;
  let showH1 = false;
  let showH2 = false;

  if (chX === undefined) {
    // Sin handles: smoothstep normal
    const [p, lx, ly] = getSmoothStepPath({
      sourceX, sourceY, sourcePosition,
      targetX, targetY, targetPosition,
      borderRadius: 10,
    });
    path = p;
    hx = lx; hy = ly;
  } else if (chY === undefined) {
    // Solo chX (handle violeta): forma Z
    const midY = (s1.y + t1.y) / 2;
    path = rounded([
      { x: sourceX, y: sourceY },
      s1,
      { x: chX, y: s1.y },
      { x: chX, y: t1.y },
      t1,
      { x: targetX, y: targetY }
    ]);
    hx = chX;
    hy = midY;
    showH1 = true;
  } else {
    // Ambos handles: chX en eje X, chY en eje Y
    path = rounded([
      { x: sourceX, y: sourceY },
      s1,
      { x: chX, y: s1.y },
      { x: chX, y: chY },
      { x: t1.x, y: chY },
      { x: t1.x, y: t1.y },
      t1,
      { x: targetX, y: targetY }
    ]);
    hx = chX;
    hy = chY;
    h2x = t1.x;
    h2y = chY;
    showH1 = true;
    showH2 = true;
  }

  // Etiqueta Sí/No
  const lblX = sd.y !== 0 ? sourceX + 16 : sourceX + sd.x * STUB * 1.6;
  const lblY = sd.y !== 0 ? sourceY + sd.y * STUB * 1.1 : sourceY - 12;

  const patch = (updates: Record<string, number | undefined>) => {
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, data: { ...e.data, ...updates } } : e)));
  };

  // Handle 1 (violeta - eje X)
  const onDown1 = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove1 = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.buttons & 1)) return;
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    patch({ chX: Math.round(p.x) });
  };

  // Handle 2 (cyan - eje Y)
  const onDown2 = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove2 = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.buttons & 1)) return;
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    patch({ chY: Math.round(p.y) });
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

        {/* Handle 1: Violeta (eje X) */}
        <div
          className="nodrag nopan absolute rounded-full border-2 border-violet-300 bg-violet-500/30 hover:bg-violet-400"
          title="Arrastrá horizontalmente (doble clic: restablecer)"
          style={{
            transform: `translate(-50%, -50%) translate(${hx}px, ${hy}px)`,
            width: selected ? 16 : 12,
            height: selected ? 16 : 12,
            pointerEvents: 'all',
            touchAction: 'none',
            cursor: 'ew-resize',
            zIndex: 10,
          }}
          onPointerDown={onDown1}
          onPointerMove={onMove1}
          onDoubleClick={() => patch({ chX: undefined, chY: undefined })}
        />

        {/* Botón "+" para agregar segundo handle */}
        {chX !== undefined && chY === undefined && (
          <div
            className="nodrag nopan absolute rounded-full border-2 border-cyan-300 bg-cyan-500/20 hover:bg-cyan-400/60 flex items-center justify-center text-cyan-200 text-[10px] font-bold"
            title="Clic para agregar control vertical"
            style={{
              transform: `translate(-50%, -50%) translate(${hx + 22}px, ${hy}px)`,
              width: 18,
              height: 18,
              pointerEvents: 'all',
              touchAction: 'none',
              cursor: 'pointer',
              zIndex: 10,
            }}
            onClick={() => patch({ chY: Math.round(hy) })}
          >
            +
          </div>
        )}

        {/* Handle 2: Cyan (eje Y) */}
        {showH2 && (
          <div
            className="nodrag nopan absolute rounded-full border-2 border-cyan-300 bg-cyan-500/40 hover:bg-cyan-400"
            title="Arrastrá verticalmente (doble clic: quitar)"
            style={{
              transform: `translate(-50%, -50%) translate(${h2x}px, ${h2y}px)`,
              width: selected ? 16 : 12,
              height: selected ? 16 : 12,
              pointerEvents: 'all',
              touchAction: 'none',
              cursor: 'ns-resize',
              zIndex: 10,
            }}
            onPointerDown={onDown2}
            onPointerMove={onMove2}
            onDoubleClick={() => patch({ chY: undefined })}
          />
        )}
      </EdgeLabelRenderer>
    </>
  );
}