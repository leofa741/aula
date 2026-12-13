'use client';

import { useRef, useState } from 'react';
import { boxEdge } from './box';
import type { PDiagram, PLinkKind, Severity } from '../types';
import s from './academy.module.css';
import x from './pa.module.css';

export const WORLD = { w: 1000, h: 620 };
export type Sel = { type: 'class' | 'link'; id: string } | null;
const W_MIN = 190, ROW = 18;
export const sizeOf = (c: PDiagram['classes'][number]) => {
  const longest = Math.max(c.name.length + 4, ...c.methods.map((m) => m.length + 5), ...c.attrs.map((a) => a.length + 2), 14);
  const head = c.kind === 'class' ? 34 : 48;
  return { w: Math.max(W_MIN, Math.round(longest * 7.4 + 28)), h: head + Math.max(c.attrs.length, 1) * ROW + 10 + Math.max(c.methods.length, 1) * ROW + 10 };
};

interface Props {
  d: PDiagram; selected: Sel; tool: 'select' | PLinkKind; pendingFrom: string | null; marks: Map<string, Severity>; zoom: number;
  onSelect: (s: Sel) => void; onPick: (id: string) => void; onDragStart: () => void; onChange: (d: PDiagram) => void;
  onDropClass: (kind: 'class' | 'interface' | 'abstract', x: number, y: number) => void;
}

export default function PatternCanvas({ d, selected, tool, pendingFrom, marks, zoom, onSelect, onPick, onDragStart, onChange, onDropClass }: Props) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const toWorld = (e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * WORLD.w, y: ((e.clientY - r.top) / r.height) * WORLD.h }; };
  const boxes = new Map(d.classes.map((c) => { const z = sizeOf(c); return [c.id, { x: c.x, y: c.y, w: z.w, h: z.h }] as const; }));

  const down = (e: any, id: string) => {
    e.stopPropagation();
    if (tool !== 'select') { onPick(id); return; }
    onSelect({ type: 'class', id });
    const c = d.classes.find((q) => q.id === id)!; const p = toWorld(e);
    onDragStart(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); setDrag({ id, dx: c.x - p.x, dy: c.y - p.y });
  };
  const move = (e: any) => {
    if (!drag) return; const p = toWorld(e);
    onChange({ ...d, classes: d.classes.map((c) => (c.id === drag.id ? { ...c, x: Math.max(0, Math.min(WORLD.w - 190, p.x + drag.dx)), y: Math.max(0, Math.min(WORLD.h - 60, p.y + drag.dy)) } : c)) });
  };

  const pair = new Map<string, number>();
  return (
    <div className={s.canvasWrap}>
      <svg ref={ref} viewBox={`0 0 ${WORLD.w} ${WORLD.h}`} className={s.canvas} style={{ width: `${zoom * 100}%` }}
        onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} onPointerDown={() => onSelect(null)}
        onDragOver={(e: any) => e.preventDefault()}
        onDrop={(e: any) => { e.preventDefault(); const k = e.dataTransfer.getData('text/pa-kind'); if (k === 'class' || k === 'interface' || k === 'abstract') { const p = toWorld(e); onDropClass(k, p.x, p.y); } }}>
        <defs>
          <marker id="pa-tri" markerWidth="14" markerHeight="12" refX="13" refY="6" orient="auto"><path d="M1 1 L13 6 L1 11 Z" fill="var(--bg)" stroke="currentColor" strokeWidth="1.6" /></marker>
          <marker id="pa-open" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M1 1 L11 5 L1 9" fill="none" stroke="currentColor" strokeWidth="1.6" /></marker>
          <pattern id="pa-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern>
        </defs>
        <rect width={WORLD.w} height={WORLD.h} fill="url(#pa-grid)" />

        {d.links.map((l) => {
          const a = boxes.get(l.from), b = boxes.get(l.to); if (!a || !b) return null;
          const key = [l.from, l.to].sort().join('|'); const k = pair.get(key) ?? 0; pair.set(key, k + 1);
          const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
          const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1; const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 16;
          const nx = (-(cb.y - ca.y) / len) * off, ny = ((cb.x - ca.x) / len) * off;
          const p1 = boxEdge({ x: a.x, y: a.y, w: a.w, h: a.h }, { x: cb.x + nx, y: cb.y + ny }), p2 = boxEdge({ x: b.x, y: b.y, w: b.w, h: b.h }, { x: ca.x + nx, y: ca.y + ny });
          const q1 = { x: p1.x + nx, y: p1.y + ny }, q2 = { x: p2.x + nx, y: p2.y + ny };
          const dashed = l.kind === 'implement' || l.kind === 'depend';
          const marker = l.kind === 'implement' || l.kind === 'inherit' ? 'url(#pa-tri)' : 'url(#pa-open)';
          const sel = selected?.type === 'link' && selected.id === l.id;
          const text = l.label || (l.kind === 'assoc' && l.many ? 'varios' : '');
          return (
            <g key={l.id} className={`${x.link} ${sel ? x.linkSel : ''}`} onPointerDown={(e: any) => { e.stopPropagation(); onSelect({ type: 'link', id: l.id }); }}>
              <line x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} stroke="transparent" strokeWidth={16} />
              <line x1={q1.x} y1={q1.y} x2={q2.x} y2={q2.y} className={x.line} strokeDasharray={dashed ? '7 5' : undefined} markerEnd={marker} />
              {text && <text x={(q1.x + q2.x) / 2} y={(q1.y + q2.y) / 2 - 6} textAnchor="middle" className={s.linkText}>{text}</text>}
            </g>
          );
        })}

        {d.classes.map((c) => {
          const z = sizeOf(c); const m = marks.get(c.id); const sel = selected?.type === 'class' && selected.id === c.id;
          const head = c.kind === 'class' ? 34 : 48;
          return (
            <g key={c.id} transform={`translate(${c.x} ${c.y})`} className={`${s.shape} ${tool !== 'select' ? s.linkable : ''}`} onPointerDown={(e: any) => down(e, c.id)}>
              <rect width={z.w} height={z.h} rx={6} className={`${x.box} ${x['kind_' + c.kind]} ${sel ? x.boxSel : ''}`} />
              {c.kind !== 'class' && <text x={z.w / 2} y={16} textAnchor="middle" className={x.stereo}>«{c.kind === 'interface' ? 'interface' : 'abstract'}»</text>}
              <text x={z.w / 2} y={head - 12} textAnchor="middle" className={`${x.name} ${c.kind === 'abstract' ? x.italic : ''}`}>{c.name || '…'}</text>
              <line x1={0} y1={head} x2={z.w} y2={head} className={x.sep} />
              {c.attrs.map((a, i) => <text key={'a' + i} x={10} y={head + 15 + i * ROW} className={x.member}>{`- ${a}`}</text>)}
              <line x1={0} y1={head + Math.max(c.attrs.length, 1) * ROW + 10} x2={z.w} y2={head + Math.max(c.attrs.length, 1) * ROW + 10} className={x.sep} />
              {c.methods.map((mm, i) => <text key={'m' + i} x={10} y={head + Math.max(c.attrs.length, 1) * ROW + 10 + 15 + i * ROW} className={x.member}>{`+ ${mm}()`}</text>)}
              {(m || pendingFrom === c.id) && <rect x={-4} y={-4} width={z.w + 8} height={z.h + 8} rx={9} fill="none" strokeWidth={4} className={pendingFrom === c.id ? x.ringPending : x['ring_' + m]} />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
