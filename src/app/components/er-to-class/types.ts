import type { Edge, Node } from "@xyflow/react";

export type RelationKind = "association" | "aggregation" | "composition" | "inheritance" | "dependency";

export type ClassData = {
  name: string;
  stereotype?: string;
  /** Una línea por miembro: "- nombre: Tipo" */
  attributes: string[];
  /** Una línea por método: "+ calcular(x: Integer): Decimal" */
  methods: string[];
};

export type RelationData = {
  kind: RelationKind;
  label?: string;
  sourceMult?: string;
  targetMult?: string;
};

export type ClassNode = Node<ClassData, "umlClass">;
/** En composición/agregación el "source" es el todo; en herencia el "target" es la superclase. */
export type ClassEdge = Edge<RelationData>;

export interface ClassDiagram {
  name: string;
  nodes: ClassNode[];
  edges: ClassEdge[];
}
