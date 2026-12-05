"use client";
import { useState } from "react";
import type { ERDiagram, ERNode } from "../types";
import { indexDiagram } from "../lib/model";

export function ProjectBrowser({ diagram, onFocus }: { diagram: ERDiagram; onFocus: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const ix = indexDiagram(diagram);
  const match = (n: ERNode) =>
    [n, ...ix.attributesOf(n.id)].some((x) => x.data.name.toLowerCase().includes(query.toLowerCase()));

  const item = (n: ERNode) => (
    <button className={`er-tree-item ${n.selected ? "is-selected" : ""}`} onClick={() => onFocus(n.id)}>
      {n.data.attrKind === "key" ? "🔑 " : ""}{n.data.name}
    </button>
  );

  return (
    <section className="er-panel er-browser">
      <h3>Explorador del proyecto</h3>
      <input placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {(["entity", "relationship"] as const).map((type) => (
        <details key={type} open>
          <summary>{type === "entity" ? "Entidades" : "Relaciones"}</summary>
          <ul>
            {diagram.nodes.filter((n) => n.type === type && match(n)).map((n) => (
              <li key={n.id}>
                {item(n)}
                <ul>{ix.attributesOf(n.id).map((a) => <li key={a.id}>{item(a)}</li>)}</ul>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}
