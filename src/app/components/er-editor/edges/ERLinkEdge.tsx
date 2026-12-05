"use client";
import { BaseEdge, EdgeLabelRenderer, EdgeProps, useEdges, useInternalNode } from "@xyflow/react";
import { applyEdgeChanges, applyNodeChanges } from "../lib/changes";
import type { ERLink, ERNodeType } from "../types";
import { linkGeometry, parallelOffset, type Box } from "../lib/geometry";

function useBox(id: string): Box | null {
  const n = useInternalNode(id);
  if (!n) return null;
  return {
    ...n.internals.positionAbsolute,
    width: n.measured.width ?? n.width ?? 0,
    height: n.measured.height ?? n.height ?? 0,
    type: n.type as ERNodeType,
  };
}

/** Enlace "flotante": se ancla al borde real de cada figura. */
export function ERLinkEdge({ id, source, target, data, selected }: EdgeProps<ERLink>) {
  const a = useBox(source), b = useBox(target);
  const edges = useEdges();
  const offset = parallelOffset(edges, id);
  if (!a || !b) return null;
  const { path, label } = linkGeometry(a, b, offset);
  const text = [data?.cardinality, data?.role].filter(Boolean).join(" · ");
  return (
    <>
      <BaseEdge id={id} path={path} className={`er-link ${data?.total ? "er-link-total" : ""} ${selected ? "is-selected" : ""}`} />
      {data?.total && <path d={path} className="er-link-gap" />}
      {text && (
        <EdgeLabelRenderer>
          <div className="er-link-label" style={{ transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }}>
            {text}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const edgeTypes = { erLink: ERLinkEdge };
