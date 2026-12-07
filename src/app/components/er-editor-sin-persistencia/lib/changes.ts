import type { EdgeChange, NodeChange } from "@xyflow/react";
import type { ERLink, ERNode } from "../types";

export function applyNodeChanges(changes: NodeChange<ERNode>[], nodes: ERNode[]): ERNode[] {
  return nodes.map((node) =>
    changes.reduce<ERNode>((n, c) => {
      if (!("id" in c) || c.id !== n.id) return n;
      if (c.type === "select") return { ...n, selected: c.selected };
      if (c.type === "position") return { ...n, position: c.position ?? n.position, dragging: c.dragging };
      if (c.type === "dimensions" && c.dimensions) return { ...n, measured: c.dimensions };
      return n;
    }, node),
  );
}

export function applyEdgeChanges(changes: EdgeChange<ERLink>[], edges: ERLink[]): ERLink[] {
  return edges.map((edge) =>
    changes.reduce<ERLink>(
      (e, c) => (c.type === "select" && c.id === e.id ? { ...e, selected: c.selected } : e),
      edge,
    ),
  );
}