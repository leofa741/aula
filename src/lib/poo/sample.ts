import { buildEdge } from "./relations";
import type { ClassNodeType, RelEdge } from "./types";

export const SAMPLE_NODES: ClassNodeType[] = [
  {
    id: "animal",
    type: "clase",
    position: { x: 300, y: 30 },
    data: {
      name: "Animal",
      kind: "abstract",
      attributes: [{ id: "a1", name: "nombre", type: "texto", visibility: "private" }],
      methods: [{ id: "m1", name: "comer", params: "", returnType: "vacío", visibility: "public" }],
    },
  },
  {
    id: "perro",
    type: "clase",
    position: { x: 40, y: 270 },
    data: {
      name: "Perro",
      kind: "class",
      attributes: [{ id: "a2", name: "raza", type: "texto", visibility: "private" }],
      methods: [{ id: "m2", name: "ladrar", params: "veces: entero", returnType: "vacío", visibility: "public" }],
    },
  },
  {
    id: "pajaro",
    type: "clase",
    position: { x: 520, y: 270 },
    data: {
      name: "Pajaro",
      kind: "class",
      attributes: [{ id: "a3", name: "envergadura", type: "decimal", visibility: "private" }],
      methods: [],
    },
  },
  {
    id: "collar",
    type: "clase",
    position: { x: 40, y: 520 },
    data: {
      name: "Collar",
      kind: "class",
      attributes: [{ id: "a4", name: "color", type: "texto", visibility: "private" }],
      methods: [],
    },
  },
  {
    id: "volador",
    type: "clase",
    position: { x: 520, y: 520 },
    data: {
      name: "IVolador",
      kind: "interface",
      attributes: [],
      methods: [{ id: "m3", name: "volar", params: "", returnType: "vacío", visibility: "public" }],
    },
  },
];

export const SAMPLE_EDGES: RelEdge[] = [
  buildEdge({ source: "perro", target: "animal", sourceHandle: "t", targetHandle: "b" }, "herencia"),
  buildEdge({ source: "pajaro", target: "animal", sourceHandle: "t", targetHandle: "b" }, "herencia"),
  buildEdge({ source: "perro", target: "collar", sourceHandle: "b", targetHandle: "t" }, "composicion"),
  buildEdge({ source: "pajaro", target: "volador", sourceHandle: "b", targetHandle: "t" }, "implementa"),
];
