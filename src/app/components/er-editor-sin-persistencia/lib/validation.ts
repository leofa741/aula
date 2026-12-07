import type { ERDiagram } from "../types";
import { indexDiagram } from "./model";

export interface Issue {
  level: "error" | "warning";
  message: string;
  nodeId?: string;
}

export function validateDiagram(d: ERDiagram): Issue[] {
  const ix = indexDiagram(d);
  const issues: Issue[] = [];
  const add = (level: Issue["level"], message: string, nodeId?: string) => issues.push({ level, message, nodeId });
  const seen = new Set<string>();

  for (const n of d.nodes) {
    const name = n.data.name.trim();
    if (!name) add("error", "Hay un elemento sin nombre.", n.id);

    if (n.type === "entity") {
      const key = name.toLowerCase();
      if (seen.has(key)) add("error", `La entidad "${name}" está duplicada.`, n.id);
      seen.add(key);
      const attrs = ix.attributesOf(n.id);
      const names = attrs.map((a) => a.data.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) add("error", `"${name}" tiene atributos repetidos.`, n.id);
      if (n.data.weak) {
        if (!attrs.some((a) => a.data.attrKind === "partialKey"))
          add("warning", `La entidad débil "${name}" no tiene clave parcial.`, n.id);
        const identified = d.nodes.some((r) =>
          r.type === "relationship" && r.data.identifying &&
          ix.participantsOf(r.id).some((p) => p.entity.id === n.id));
        if (!identified) add("error", `La entidad débil "${name}" necesita una relación identificadora.`, n.id);
      } else if (!attrs.some((a) => a.data.attrKind === "key")) {
        add("error", `La entidad "${name}" no tiene atributo clave.`, n.id);
      }
    }

    if (n.type === "relationship") {
      const parts = ix.participantsOf(n.id);
      if (parts.length < 2) add("error", `La relación "${name}" necesita al menos 2 participaciones.`, n.id);
      if (n.data.identifying && !parts.some((p) => p.entity.data.weak))
        add("warning", `La relación identificadora "${name}" no conecta ninguna entidad débil.`, n.id);
    }

    if (n.type === "attribute" && !d.edges.some((e) => e.target === n.id))
      add("warning", `El atributo "${name}" no pertenece a ningún elemento.`, n.id);
  }
  return issues;
}
