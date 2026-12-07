/** Transformación ER (Chen) → diagrama de clases UML. */
import type { DataType, ERDiagram, ERLinkData, ERNode } from "../er-editor-sin-persistencia/types";
import { indexDiagram } from "../er-editor-sin-persistencia/lib/model";
import { toIdentifier } from "../er-editor-sin-persistencia/lib/relational";
import { makeClass, makeRelation } from "./model";
import type { ClassData, ClassDiagram, ClassEdge, ClassNode } from "./types";

const TYPES: Record<DataType, string> = {
  INT: "Integer", BIGINT: "Long", VARCHAR: "String", CHAR: "String", TEXT: "String", BOOLEAN: "Boolean",
  DATE: "Date", TIMESTAMP: "DateTime", DECIMAL: "Decimal", FLOAT: "Double", UUID: "UUID", JSON: "JSON",
};

const pascal = (s: string) => {
  const out = toIdentifier(s).split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return /^\d/.test(out) ? `C${out}` : out || "Clase";
};
const camel = (s: string) => { const p = pascal(s); return p[0].toLowerCase() + p.slice(1); };

export function erToClassDiagram(er: ERDiagram): ClassDiagram {
  const ix = indexDiagram(er);
  const nodes: ClassNode[] = [];
  const edges: ClassEdge[] = [];
  const names = new Set<string>();
  const ids = new Map<string, string>();

  const uniqueName = (wanted: string) => {
    let name = pascal(wanted);
    for (let i = 2; names.has(name); i++) name = `${pascal(wanted)}${i}`;
    names.add(name);
    return name;
  };

  const addClass = (id: string, data: ClassData, position: { x: number; y: number }) => {
    nodes.push(makeClass(data, position, id));
    return id;
  };

  /** Convierte atributos; los compuestos generan una clase «valueObject». */
  const members = (owner: ERNode, ownerId: string, seen = new Set<string>()): string[] =>
    ix.attributesOf(owner.id).flatMap((a) => {
      if (seen.has(a.id)) return [];
      seen.add(a.id);
      const many = a.data.attrKind === "multivalued";
      const isId = a.data.attrKind === "key" || a.data.attrKind === "partialKey";
      const derived = a.data.attrKind === "derived";
      let type = TYPES[a.data.dataType ?? "VARCHAR"];
      if (ix.attributesOf(a.id).length) {
        type = uniqueName(a.data.name);
        const childId = `c_${a.id}`;
        const data: ClassData = { name: type, stereotype: "valueObject", attributes: [], methods: [] };
        data.attributes = members(a, childId, seen);
        addClass(childId, data, { x: a.position.x, y: a.position.y });
        edges.push(makeRelation(ownerId, childId, {
          kind: "composition", sourceMult: "1", targetMult: many ? "*" : a.data.nullable ? "0..1" : "1", label: camel(a.data.name),
        }, `r_${a.id}`));
      }
      const optional = a.data.nullable && !many && !isId ? " [0..1]" : "";
      return [`- ${derived ? "/" : ""}${camel(a.data.name)}: ${type}${many ? "[]" : ""}${optional}${isId ? " {id}" : ""}`];
    });

  const entities = er.nodes.filter((n) => n.type === "entity");
  // los nombres de las entidades se reservan antes que los de las clases auxiliares
  const entityNames = new Map(entities.map((e) => [e.id, uniqueName(e.data.name)]));
  for (const e of entities) {
    const id = `c_${e.id}`;
    ids.set(e.id, id);
    const data: ClassData = { name: entityNames.get(e.id)!, stereotype: e.data.weak ? "weak" : undefined, attributes: [], methods: [] };
    data.attributes = members(e, id);
    addClass(id, data, { x: e.position.x * 1.2, y: e.position.y * 1.2 });
  }

  const isMany = (l?: ERLinkData) => l?.cardinality === "N" || l?.cardinality === "M";
  /** Multiplicidad: el máximo sale de la cardinalidad; el mínimo, de la participación total del otro extremo. */
  const mult = (many: boolean, required?: boolean) => (many ? (required ? "1..*" : "*") : required ? "1" : "0..1");

  for (const r of er.nodes.filter((n) => n.type === "relationship")) {
    const parts = ix.participantsOf(r.id);
    if (parts.length < 2) continue;
    const hasAttrs = ix.attributesOf(r.id).length > 0;

    if (parts.length === 2 && !hasAttrs) {
      let [a, b] = parts;
      let owner: typeof a | undefined;
      if (r.data.identifying) {
        owner = parts.find((p) => !p.entity.data.weak) ?? parts.find((p) => !isMany(p.link.data));
        if (owner === b) [a, b] = [b, a];
      } else if (isMany(a.link.data) && !isMany(b.link.data)) [a, b] = [b, a];
      const roles = [a.link.data?.role, b.link.data?.role].filter(Boolean).join(" / ");
      edges.push(makeRelation(ids.get(a.entity.id)!, ids.get(b.entity.id)!, {
        kind: owner ? "composition" : "association",
        label: roles ? `${r.data.name} (${roles})` : r.data.name,
        sourceMult: owner ? "1" : mult(isMany(a.link.data), b.link.data?.total),
        targetMult: mult(isMany(b.link.data), a.link.data?.total),
      }, `r_${r.id}`));
    } else {
      // relación con atributos o n-aria → clase de asociación
      const id = `c_${r.id}`;
      const data: ClassData = { name: uniqueName(r.data.name), stereotype: "association", attributes: [], methods: [] };
      data.attributes = members(r, id);
      addClass(id, data, { x: r.position.x * 1.2, y: r.position.y * 1.2 + 80 });
      parts.forEach((p, i) => {
        const other = parts[1 - i];
        const many = parts.length > 2 || isMany(other.link.data);
        edges.push(makeRelation(ids.get(p.entity.id)!, id, {
          kind: "association", label: p.link.data?.role, sourceMult: "1", targetMult: mult(many, p.link.data?.total),
        }, `r_${p.link.id}`));
      });
    }
  }

  return { name: er.name, nodes: spread(nodes), edges };
}

/** Separa las clases que quedaron superpuestas. */
function spread(nodes: ClassNode[]): ClassNode[] {
  const placed: ClassNode[] = [];
  for (const n of [...nodes].sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x)) {
    const position = { ...n.position };
    const hit = () => placed.find((p) =>
      position.x < p.position.x + p.width! + 60 && position.x + n.width! + 60 > p.position.x &&
      position.y < p.position.y + p.height! + 60 && position.y + n.height! + 60 > p.position.y);
    for (let p = hit(); p; p = hit()) position.y = p.position.y + p.height! + 61;
    placed.push({ ...n, position });
  }
  return placed;
}
