'use client';

import { useRef, useState } from 'react';
import type { Diagram, LinkKind, Severity, Shape, ShapeKind } from '../types';
import { UC_RX, UC_RY } from '../validate';
import { ACTOR, WORLD, edgePoint, wrap } from './geometry';
import s from './academy.module.css';

interface Props {
  diagram: Diagram;
  selectedId: string | null;
  tool: 'select' | LinkKind;
  pendingFrom: string | null;
  marks: Map<string, Severity>;
  zoom: number;
  onSelect: (id: string | null) => void;
  onLinkPick: (shapeId: string) => void;
  onDragStart: () => void;
  onChange: (d: Diagram) => void;
  onDropShape: (kind: ShapeKind, x: number, y: number) => void;
}

const LINK_LABEL: Partial<Record<LinkKind, string>> = { include: '«include»', extend: '«extend»' };

export default function Canvas({ diagram, selectedId, tool, pendingFrom, marks, zoom, onSelect, onLinkPick, onDragStart, onChange, onDropShape }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{ id: string; mode: 'move' | 'resize'; dx: number; dy: number } | null>(null);
  const shapes = new Map(diagram.shapes.map((x) => [x.id, x]));

  const toWorld = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * WORLD.w, y: ((e.clientY - r.top) / r.height) * WORLD.h };
  };

  const startDrag = (e: any, sh: Shape, mode: 'move' | 'resize') => {
    e.stopPropagation();
    if (mode === 'move' && tool !== 'select') { onLinkPick(sh.id); return; }
    onSelect(sh.id);
    const p = toWorld(e);
    onDragStart();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDrag({ id: sh.id, mode, dx: mode === 'move' ? sh.x - p.x : (sh.w ?? 0) - p.x, dy: mode === 'move' ? sh.y - p.y : (sh.h ?? 0) - p.y });
  };
  const onMove = (e: any) => {
    if (!drag) return;
    const p = toWorld(e);
    onChange({
      ...diagram,
      shapes: diagram.shapes.map((x) => {
        if (x.id !== drag.id) return x;
        if (drag.mode === 'resize') return { ...x, w: Math.max(220, Math.min(WORLD.w - x.x, p.x + drag.dx)), h: Math.max(160, Math.min(WORLD.h - x.y, p.y + drag.dy)) };
        return { ...x, x: Math.max(30, Math.min(WORLD.w - 30, p.x + drag.dx)), y: Math.max(30, Math.min(WORLD.h - 30, p.y + drag.dy)) };
      }),
    });
  };

  const mark = (id: string) => (marks.get(id) ? s['mark_' + marks.get(id)] : '');

  return (
    <div className={s.canvasWrap}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WORLD.w} ${WORLD.h}`}
        className={s.canvas}
        style={{ width: `${zoom * 100}%` }}
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onPointerDown={() => onSelect(null)}
        onDragOver={(e: any) => e.preventDefault()}
        onDrop={(e: any) => {
          e.preventDefault();
          const kind = e.dataTransfer.getData('text/uml-kind') as ShapeKind;
          if (kind === 'actor' || kind === 'usecase' || kind === 'system') { const p = toWorld(e); onDropShape(kind, p.x, p.y); }
        }}
      >
        <defs>
          <marker id="uml-open" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M1 1 L11 5 L1 9" fill="none" stroke="currentColor" strokeWidth="1.6" /></marker>
          <marker id="uml-tri" markerWidth="14" markerHeight="12" refX="13" refY="6" orient="auto"><path d="M1 1 L13 6 L1 11 Z" fill="var(--bg)" stroke="currentColor" strokeWidth="1.6" /></marker>
          <pattern id="uml-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern>
        </defs>
        <rect width={WORLD.w} height={WORLD.h} fill="url(#uml-grid)" />

        {/* sistema (detrás de todo) */}
        {diagram.shapes.filter((x) => x.kind === 'system').map((sys) => (
          <g key={sys.id} className={`${s.shape} ${mark(sys.id)}`} onPointerDown={(e: any) => startDrag(e, sys, 'move')}>
            <rect x={sys.x} y={sys.y} width={sys.w} height={sys.h} rx={10} className={`${s.system} ${selectedId === sys.id ? s.sel : ''}`} />
            <text x={sys.x + 14} y={sys.y + 24} className={s.systemLabel}>{sys.label || 'Sistema'}</text>
            <rect x={(sys.x) + (sys.w ?? 0) - 16} y={sys.y + (sys.h ?? 0) - 16} width={16} height={16} className={s.handle} onPointerDown={(e: any) => startDrag(e, sys, 'resize')} />
          </g>
        ))}

        {/* vínculos */}
        {diagram.links.map((l) => {
          const a = shapes.get(l.from), b = shapes.get(l.to);
          if (!a || !b) return null;
          const p1 = edgePoint(a, b), p2 = edgePoint(b, a);
          const dashed = l.kind === 'include' || l.kind === 'extend';
          const marker = l.kind === 'generalization' ? 'url(#uml-tri)' : dashed ? 'url(#uml-open)' : undefined;
          const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
          return (
            <g key={l.id} className={`${s.link} ${selectedId === l.id ? s.linkSel : ''}`} onPointerDown={(e: any) => { e.stopPropagation(); onSelect(l.id); }}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className={s.hit} />
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className={s.line} strokeDasharray={dashed ? '7 5' : undefined} markerEnd={marker} />
              {LINK_LABEL[l.kind] && <text x={mx} y={my - 6} textAnchor="middle" className={s.linkText}>{LINK_LABEL[l.kind]}</text>}
            </g>
          );
        })}

        {/* actores y casos de uso */}
        {diagram.shapes.filter((x) => x.kind !== 'system').map((sh) => {
          const cls = `${s.shape} ${mark(sh.id)} ${pendingFrom === sh.id ? s.pending : ''} ${selectedId === sh.id ? s.sel : ''} ${tool !== 'select' ? s.linkable : ''}`;
          if (sh.kind === 'actor') {
            const lines = wrap(sh.label || 'Actor', 14);
            return (
              <g key={sh.id} className={cls} onPointerDown={(e: any) => startDrag(e, sh, 'move')}>
                <rect x={sh.x - ACTOR.w / 2} y={sh.y - ACTOR.h / 2} width={ACTOR.w} height={ACTOR.h} className={s.actorHit} />
                <circle cx={sh.x} cy={sh.y - 28} r={10} className={s.actorLine} />
                <path d={`M${sh.x} ${sh.y - 18} V${sh.y + 8} M${sh.x - 16} ${sh.y - 8} H${sh.x + 16} M${sh.x} ${sh.y + 8} L${sh.x - 13} ${sh.y + 28} M${sh.x} ${sh.y + 8} L${sh.x + 13} ${sh.y + 28}`} className={s.actorLine} />
                <text textAnchor="middle" className={s.label}>{lines.map((t, i) => <tspan key={i} x={sh.x} y={sh.y + 46 + i * 14}>{t}</tspan>)}</text>
              </g>
            );
          }
          const lines = wrap(sh.label || 'Caso de uso', 18);
          return (
            <g key={sh.id} className={cls} onPointerDown={(e: any) => startDrag(e, sh, 'move')}>
              <ellipse cx={sh.x} cy={sh.y} rx={UC_RX} ry={UC_RY} className={s.usecase} />
              <text textAnchor="middle" className={s.label}>{lines.map((t, i) => <tspan key={i} x={sh.x} y={sh.y + 4 - (lines.length - 1) * 7 + i * 14}>{t}</tspan>)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
