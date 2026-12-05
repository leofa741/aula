import type { Edge, Node } from "@xyflow/react";
import type { MessageFlowEdge } from "./edges/MessageEdge";
import type { Layout } from "./layout";
import type { FragmentFlowNode } from "./nodes/FragmentNode";
import type { LifelineFlowNode } from "./nodes/LifelineNode";
import type { NoteFlowNode } from "./nodes/NoteNode";
import type { Selection } from "./types";
import { HEAD_W } from "./constants";

export type FlowNode = LifelineFlowNode | NoteFlowNode | FragmentFlowNode;

const isSel = (sel: Selection, type: Selection["type"], id: string) =>
  sel.type === type && "id" in sel && sel.id === id;

/**
 * Traduce el `Layout` (modelo → coordenadas) a nodos de React Flow.
 * Orden del array = orden de apilado: lifelines debajo, notas y fragmentos encima.
 */
export function buildNodes(layout: Layout, sel: Selection, readOnly: boolean): FlowNode[] {
  const nodes: FlowNode[] = [];

  for (const pl of layout.participants) {
    const height = pl.lineEnd + 14 - pl.top;
    nodes.push({
      id: pl.participant.id,
      type: "lifeline",
      position: { x: pl.cx - HEAD_W / 2, y: pl.top },
      data: {
        pl,
        activations: layout.activations.filter((a) => a.participantId === pl.participant.id),
        selected: isSel(sel, "participant", pl.participant.id),
      },
      draggable: !readOnly,
      selectable: true,
      connectable: !readOnly,
      initialWidth: HEAD_W,
      initialHeight: height,
      style: { width: HEAD_W, height },
    });
  }

  for (const n of layout.notes) {
    nodes.push({
      id: n.row.id,
      type: "note",
      position: { x: n.x, y: n.y },
      data: { n, selected: isSel(sel, "row", n.row.id) },
      draggable: false,
      connectable: false,
      selectable: true,
      initialWidth: n.w,
      initialHeight: n.h,
      style: { width: n.w, height: n.h },
    });
  }

  for (const f of layout.fragments) {
    nodes.push({
      id: f.fragment.id,
      type: "fragment",
      position: { x: f.x, y: f.y },
      data: { f, selected: isSel(sel, "fragment", f.fragment.id) },
      draggable: false,
      connectable: false,
      selectable: true,
      zIndex: 5, // por encima de las barras de activación para que se lea la pestaña
      initialWidth: f.w,
      initialHeight: f.h,
      style: { width: f.w, height: f.h },
    });
  }

  return nodes;
}

export function buildEdges(layout: Layout, sel: Selection, showNumbers: boolean): MessageFlowEdge[] {
  const edges: MessageFlowEdge[] = [];
  for (const m of layout.messages) {
    const from = m.row.from;
    const to = m.row.to;
    // found/lost tienen un único extremo real: usamos ese nodo en ambos lados
    const source = from ?? to;
    const target = to ?? from;
    if (!source || !target) continue;
    edges.push({
      id: m.row.id,
      type: "message",
      source,
      target,
      sourceHandle: "h",
      targetHandle: "t",
      selectable: true,
      focusable: false,
      zIndex: 1,
      data: { m, showNumber: showNumbers, selected: isSel(sel, "row", m.row.id) },
    });
  }
  return edges;
}

export type { Edge, Node };
