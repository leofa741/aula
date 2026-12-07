"use client";
import { BaseEdge, EdgeLabelRenderer, useEdges, useInternalNode, type EdgeProps } from "@xyflow/react";
import { linkGeometry, parallelOffset, type Box } from "../er-editor-sin-persistencia/lib/geometry";
import type { ClassEdge } from "./types";

function useBox(id: string): Box | null {
  const n = useInternalNode(id);
  if (!n) return null;
  return { ...n.internals.positionAbsolute, width: n.measured.width ?? n.width ?? 0, height: n.measured.height ?? n.height ?? 0, type: "entity" };
}

type P = { x: number; y: number };

export function UmlRelationEdge({ id, source, target, data, selected }: EdgeProps<ClassEdge>) {
  const a = useBox(source), b = useBox(target);
  const offset = parallelOffset(useEdges(), id);
  if (!a || !b) return null;

  let path: string, label: P, s: P, t: P;
  if (source === target) {
    s = { x: a.x + a.width, y: a.y + 20 };
    t = { x: a.x + a.width - 30, y: a.y };
    path = `M ${s.x} ${s.y} C ${s.x + 80} ${s.y}, ${t.x} ${t.y - 80}, ${t.x} ${t.y}`;
    label = { x: s.x + 40, y: t.y - 40 };
  } else {
    ({ path, label } = linkGeometry(a, b, offset));
    const v = path.match(/-?\d+(\.\d+)?(e-?\d+)?/g)!.map(Number);
    s = { x: v[0], y: v[1] };
    t = { x: v[4], y: v[5] };
  }

  /** Posición de la multiplicidad, cerca de cada extremo. */
  const near = (from: P, to: P): P => {
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const k = Math.min(26 / len, 0.3);
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - 10 };
  };
  const kind = data?.kind ?? "association";
  const text = (value: string | undefined, p: P, cls = "") =>
    value ? <div className={`uml-label ${cls}`} style={{ transform: `translate(-50%, -50%) translate(${p.x}px, ${p.y}px)` }}>{value}</div> : null;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={`uml-edge uml-${kind} ${selected ? "is-selected" : ""}`}
        markerStart={kind === "composition" || kind === "aggregation" ? `url(#uml-${kind})` : undefined}
        markerEnd={kind === "inheritance" || kind === "dependency" ? `url(#uml-${kind})` : undefined}
      />
      <EdgeLabelRenderer>
        {text(data?.label, label, "uml-name")}
        {text(data?.sourceMult, near(s, source === target ? { x: s.x + 80, y: s.y } : t))}
        {text(data?.targetMult, near(t, source === target ? { x: t.x, y: t.y - 80 } : s))}
      </EdgeLabelRenderer>
    </>
  );
}

export function UmlMarkers() {
  const marker = (id: string, d: string, fill: string, refX: number) => (
    <marker id={`uml-${id}`} viewBox="0 0 20 12" refX={refX} refY="6" markerWidth="20" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto">
      <path d={d} fill={fill} stroke="#334155" />
    </marker>
  );
  return (
    <svg width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        {marker("composition", "M1 6 L10 1 L19 6 L10 11 Z", "#334155", 1)}
        {marker("aggregation", "M1 6 L10 1 L19 6 L10 11 Z", "#fff", 1)}
        {marker("inheritance", "M7 1 L19 6 L7 11 Z", "#fff", 19)}
        {marker("dependency", "M9 1 L19 6 L9 11", "none", 19)}
      </defs>
    </svg>
  );
}
