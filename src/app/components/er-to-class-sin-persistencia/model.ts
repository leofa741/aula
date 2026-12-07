import type { ClassData, ClassDiagram, ClassEdge, ClassNode, RelationData } from "./types";

export const newId = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;

export function classSize(d: ClassData) {
  const longest = Math.max(d.name.length + 2, (d.stereotype?.length ?? 0) + 4, ...d.attributes.map((x) => x.length), ...d.methods.map((x) => x.length));
  return {
    width: Math.max(170, Math.ceil(longest * 7.6 + 28)),
    height: 38 + (d.stereotype ? 16 : 0) + Math.max(1, d.attributes.length) * 19 + Math.max(1, d.methods.length) * 19 + 20,
  };
}

export const makeClass = (data: ClassData, position: { x: number; y: number }, id = newId("c")): ClassNode =>
  ({ id, type: "umlClass", position, data, ...classSize(data) });

export const makeRelation = (source: string, target: string, data: RelationData, id = newId("r")): ClassEdge =>
  ({ id, source, target, type: "umlRelation", data });
