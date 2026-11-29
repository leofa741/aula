import type { Edge, Node } from "@xyflow/react";

export type Kind = "class" | "abstract" | "interface";
export type Visibility = "public" | "private" | "protected";
export type Relation = "herencia" | "implementa" | "composicion" | "asociacion";
export type Lang = "java" | "csharp" | "typescript";

export type Attr = { id: string; name: string; type: string; visibility: Visibility };

/** `params` se escribe como "nombre: texto, edad: entero" */
export type Method = {
  id: string;
  name: string;
  params: string;
  returnType: string;
  visibility: Visibility;
};

// Usamos `type` (no `interface`) para que sea compatible con Record<string, unknown> de React Flow.
export type ClassData = {
  name: string;
  kind: Kind;
  attributes: Attr[];
  methods: Method[];
};

export type RelData = { relation: Relation };

export type ClassNodeType = Node<ClassData, "clase">;
export type RelEdge = Edge<RelData>;

export const uid = () => Math.random().toString(36).slice(2, 9);
