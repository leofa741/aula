import type { ERDiagram, ERLink, ERNode, ERNodeData, ERNodeType } from "../types";

export const uid = (p = "n") => `${p}_${Math.random().toString(36).slice(2, 10)}`;

/** Tamaño determinista: el lienzo y la exportación SVG usan el mismo. */
export function nodeSize(type: ERNodeType, name: string) {
  const text = name.length * 8.5;
  if (type === "entity") return { width: Math.max(140, Math.ceil(text + 48)), height: 56 };
  if (type === "relationship") return { width: Math.max(140, Math.ceil(text * 1.5 + 40)), height: 84 };
  return { width: Math.max(110, Math.ceil(text * 1.15 + 36)), height: 48 };
}

export function withSize(node: ERNode): ERNode {
  return { ...node, ...nodeSize(node.type as ERNodeType, node.data.name) };
}

export function createNode(
  type: ERNodeType,
  position: { x: number; y: number },
  data: Partial<ERNodeData> = {},
  id = uid(),
): ERNode {
  const defaults: Record<ERNodeType, ERNodeData> = {
    entity: { name: "Entidad", weak: false },
    relationship: { name: "relacion", identifying: false },
    attribute: { name: "atributo", attrKind: "simple", dataType: "VARCHAR", length: "100", nullable: false },
  };
  return withSize({ id, type, position, data: { ...defaults[type], ...data } });
}

export function createLink(source: string, target: string, data: ERLink["data"] = {}, id = uid("e")): ERLink {
  return { id, source, target, type: "erLink", data };
}

/** Diagrama de ejemplo: clientes, pedidos y productos. */
export function sampleDiagram(): ERDiagram {
  const n = createNode;
  return {
    name: "Tienda",
    nodes: [
      n("entity", { x: 80, y: 220 }, { name: "Cliente" }, "cli"),
      n("relationship", { x: 340, y: 206 }, { name: "realiza" }, "rea"),
      n("entity", { x: 610, y: 220 }, { name: "Pedido" }, "ped"),
      n("relationship", { x: 870, y: 206 }, { name: "contiene" }, "con"),
      n("entity", { x: 1140, y: 220 }, { name: "Producto" }, "pro"),
      n("attribute", { x: 0, y: 80 }, { name: "id", attrKind: "key", dataType: "INT", length: "", autoIncrement: true }, "a1"),
      n("attribute", { x: 170, y: 80 }, { name: "email", unique: true }, "a2"),
      n("attribute", { x: 90, y: 370 }, { name: "telefono", attrKind: "multivalued", length: "20" }, "a3"),
      n("attribute", { x: 540, y: 80 }, { name: "numero", attrKind: "key", dataType: "INT", length: "", autoIncrement: true }, "a4"),
      n("attribute", { x: 710, y: 80 }, { name: "fecha", dataType: "DATE", length: "" }, "a5"),
      n("attribute", { x: 890, y: 380 }, { name: "cantidad", dataType: "INT", length: "" }, "a6"),
      n("attribute", { x: 1090, y: 80 }, { name: "sku", attrKind: "key", length: "30" }, "a7"),
      n("attribute", { x: 1260, y: 80 }, { name: "precio", dataType: "DECIMAL", length: "10,2" }, "a8"),
    ],
    edges: [
      createLink("cli", "rea", { cardinality: "1" }, "l1"),
      createLink("ped", "rea", { cardinality: "N", total: true }, "l2"),
      createLink("ped", "con", { cardinality: "M" }, "l3"),
      createLink("pro", "con", { cardinality: "N" }, "l4"),
      ...([["cli", "a1"], ["cli", "a2"], ["cli", "a3"], ["ped", "a4"], ["ped", "a5"], ["con", "a6"], ["pro", "a7"], ["pro", "a8"]] as const)
        .map(([s, t], i) => createLink(s, t, {}, `la${i}`)),
    ],
  };
}

/* ---------- consultas sobre el grafo ---------- */
export function indexDiagram(d: ERDiagram) {
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const other = (e: ERLink, id: string) => byId.get(e.source === id ? e.target : e.source);
  const linksOf = (id: string) => d.edges.filter((e) => e.source === id || e.target === id);

  /** Atributos directos de una entidad/relación, o hijos de un atributo compuesto. */
  const attributesOf = (id: string): ERNode[] => {
    const owner = byId.get(id);
    return linksOf(id)
      .filter((e) => owner?.type !== "attribute" || e.source === id)
      .map((e) => other(e, id))
      .filter((n): n is ERNode => n?.type === "attribute");
  };

  /** Participantes (entidades) de una relación. */
  const participantsOf = (relId: string) =>
    linksOf(relId)
      .map((e) => ({ link: e, entity: other(e, relId) }))
      .filter((p): p is { link: ERLink; entity: ERNode } => p.entity?.type === "entity");

  return { byId, other, linksOf, attributesOf, participantsOf };
}
