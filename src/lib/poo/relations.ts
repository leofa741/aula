import { MarkerType } from "@xyflow/react";
import type { Relation, RelEdge } from "./types";

export const RELATIONS: Record<
  Relation,
  { label: string; hint: string; color: string; dash?: string; width: number }
> = {
  herencia: {
    label: "hereda de",
    hint: "“Es un”: Perro es un Animal. Hereda atributos y métodos.",
    color: "#1d4ed8",
    width: 2,
  },
  implementa: {
    label: "implementa",
    hint: "Cumple el contrato de una interfaz: debe tener sus métodos.",
    color: "#0f766e",
    dash: "6 4",
    width: 2,
  },
  composicion: {
    label: "compuesto por",
    hint: "“Tiene un”: Perro tiene un Collar y es dueño de él.",
    color: "#b45309",
    width: 3,
  },
  asociacion: {
    label: "usa a",
    hint: "Conoce o usa a otro objeto, sin ser su dueño.",
    color: "#64748b",
    width: 1.5,
  },
};

export function applyRelation(edge: RelEdge, relation: Relation): RelEdge {
  const r = RELATIONS[relation];
  return {
    ...edge,
    label: r.label,
    data: { relation },
    style: { stroke: r.color, strokeWidth: r.width, strokeDasharray: r.dash },
    markerEnd: { type: MarkerType.ArrowClosed, color: r.color, width: 18, height: 18 },
    labelStyle: { fill: r.color, fontWeight: 600, fontSize: 12 },
    labelBgStyle: { fill: "#ffffff", fillOpacity: 0.95 },
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 4,
  };
}

export function buildEdge(
  c: {
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
  },
  relation: Relation,
): RelEdge {
  return applyRelation(
    {
      id: `e-${c.source}-${c.target}`,
      source: c.source,
      target: c.target,
      sourceHandle: c.sourceHandle ?? undefined,
      targetHandle: c.targetHandle ?? undefined,
    },
    relation,
  );
}
