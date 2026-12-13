'use client';

import { useRef, useState } from 'react';
import { crowFoot, entityBoxSvg, entitySize } from '../../../features/case-studio/er/render';
import { rectBorder } from '../../../features/case-studio/render/classSvg';
import type { ErDiagram } from '../../../features/case-studio/er/types';
import type { Severity } from '../types';
import s from '../../../featuresuml/uml-academy/components/academy.module.css';
import x from './er.module.css';

export const WORLD = { w: 900, h: 560 };
export type Sel = { type: 'entity' | 'rel'; id: string } | null;

interface Props {
  er: ErDiagram; selected: Sel; tool: 'select' | 'rel'; pendingFrom: string | null; marks: Map<string, Severity>; zoom: number;
  onSelect: (s: Sel) => void; onPick: (entityId: string) => void; onDragStart: () => void; onChange: (er: ErDiagram) => void;
  onDropEntity: (x: number, y: number) => void;
}

export default function ErCanvas({ er, selected, tool, pendingFrom, marks, zoom, onSelect, onPick, onDragStart, onChange, onDropEntity }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WORLD.w, y: ((e.clientY - r.top) / r.height) * WORLD.h };
  };
  const boxes = new Map(er.entities.map((e) => [e.id, { ...e.position, ...entitySize(e) }]));

  const down = (e: any, id: string) => {
    e.stopPropagation();
    if (tool === 'rel') { onPick(id); return; }
    onSelect({ type: 'entity', id });
    const ent = er.entities.find((q) => q.id === id)!;
    const p = toWorld(e);
    onDragStart();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id, dx: ent.position.x - p.x, dy: ent.position.y - p.y });
  };
  const move = (e: any) => {
    if (!drag) return;
    const p = toWorld(e);
    onChange({ ...er, entities: er.entities.map((q) => (q.id === drag.id ? { ...q, position: { x: Math.max(0, Math.min(WORLD.w - 180, p.x + drag.dx)), y: Math.max(0, Math.min(WORLD.h - 60, p.y + drag.dy)) } } : q)) });
  };

  const pairCount = new Map<string, number>();
  return (
    <div className={s.canvasWrap}>
      <svg ref={svgRef} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} className={s.canvas} style={{ width: `${zoom * 100}%` }}
        onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} onPointerDown={() => onSelect(null)}
        onDragOver={(e: any) => e.preventDefault()}
        onDrop={(e: any) => { e.preventDefault(); if (e.dataTransfer.getData('text/er-kind') === 'entity') { const p = toWorld(e); onDropEntity(p.x, p.y); } }}>
        <defs><pattern id="er-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern></defs>
        <rect width={WORLD.w} height={WORLD.h} fill="url(#er-grid)" />

        {er.relationships.map((r) => {
          const a = boxes.get(r.from), b = boxes.get(r.to);
          if (!a || !b) return null;
          const key = [r.from, r.to].sort().join('|');
          const k = pairCount.get(key) ?? 0; pairCount.set(key, k + 1);
          const ca = { x: a.x + a.width / 2, y: a.y + a.height / 2 }, cb = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
          const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1;
          const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 22;
          const nx = (-(cb.y - ca.y) / len) * off, ny = ((cb.x - ca.x) / len) * off;
          const pa0 = rectBorder(a, { x: cb.x + nx, y: cb.y + ny }), pb0 = rectBorder(b, { x: ca.x + nx, y: ca.y + ny });
          const pa = { x: pa0.x + nx, y: pa0.y + ny }, pb = { x: pb0.x + nx, y: pb0.y + ny };
          const l2 = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
          const u = { x: (pb.x - pa.x) / l2, y: (pb.y - pa.y) / l2 };
          const mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
          const sel = selected?.type === 'rel' && selected.id === r.id;
          return (
            <g key={r.id} className={`${x.rel} ${sel ? x.relSel : ''}`} onPointerDown={(e: any) => { e.stopPropagation(); onSelect({ type: 'rel', id: r.id }); }}>
              <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="transparent" strokeWidth={16} />
              <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className={x.relLine} />
              <g className={x.foot} dangerouslySetInnerHTML={{ __html: crowFoot(pa, u, r.fromCard) + crowFoot(pb, { x: -u.x, y: -u.y }, r.toCard) }} />
              {r.label && <text x={mid.x} y={mid.y - 6} textAnchor="middle" className={s.linkText}>{r.label}</text>}
            </g>
          );
        })}

        {er.entities.map((e) => {
          const m = marks.get(e.id);
          const sz = entitySize(e);
          const sel = selected?.type === 'entity' && selected.id === e.id;
          return (
            <g key={e.id} transform={`translate(${e.position.x} ${e.position.y})`} className={`${s.shape} ${tool === 'rel' ? s.linkable : ''}`} onPointerDown={(ev: any) => down(ev, e.id)}>
              <g dangerouslySetInnerHTML={{ __html: entityBoxSvg(e, false, sel) }} />
              {(m || pendingFrom === e.id) && <rect x={-4} y={-4} width={sz.width + 8} height={sz.height + 8} rx={8} fill="none" strokeWidth={4}
                className={pendingFrom === e.id ? x.ringPending : x['ring_' + m]} />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
