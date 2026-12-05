"use client";
import type { AttributeKind, Cardinality, DataType, ERLink, ERNode } from "../types";
import type { ERDiagramApi } from "../hooks/useERDiagram";
import { Check, Field } from "./Field";

const KINDS: [AttributeKind, string][] = [
  ["simple", "Simple"], ["key", "Clave primaria"], ["partialKey", "Clave parcial"],
  ["multivalued", "Multivaluado"], ["derived", "Derivado"],
];
const TYPES: DataType[] = ["INT", "BIGINT", "VARCHAR", "CHAR", "TEXT", "BOOLEAN", "DATE", "TIMESTAMP", "DECIMAL", "FLOAT", "UUID", "JSON"];

function NodeForm({ node, api }: { node: ERNode; api: ERDiagramApi }) {
  const d = node.data;
  const set = (patch: Partial<ERNode["data"]>) => api.updateNode(node.id, patch);
  return (
    <>
      <Field label="Nombre"><input value={d.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      {node.type === "entity" && <Check label="Entidad débil" checked={d.weak} onChange={(weak) => set({ weak })} />}
      {node.type === "relationship" && <Check label="Relación identificadora" checked={d.identifying} onChange={(identifying) => set({ identifying })} />}
      {node.type === "attribute" && (
        <>
          <Field label="Clase">
            <select value={d.attrKind} onChange={(e) => set({ attrKind: e.target.value as AttributeKind })}>
              {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Tipo de dato">
            <select value={d.dataType} onChange={(e) => set({ dataType: e.target.value as DataType, length: "", autoIncrement: false })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          {["VARCHAR", "CHAR", "DECIMAL"].includes(d.dataType ?? "") && (
            <Field label="Longitud / precisión"><input value={d.length ?? ""} onChange={(e) => set({ length: e.target.value })} /></Field>
          )}
          <Field label="Valor por defecto (SQL)"><input value={d.defaultValue ?? ""} onChange={(e) => set({ defaultValue: e.target.value })} /></Field>
          <Check label="Permite nulos" checked={d.nullable} onChange={(nullable) => set({ nullable })} />
          <Check label="Único" checked={d.unique} onChange={(unique) => set({ unique })} />
          {d.attrKind === "key" && ["INT", "BIGINT"].includes(d.dataType ?? "") && (
            <Check label="Autoincremental" checked={d.autoIncrement} onChange={(autoIncrement) => set({ autoIncrement })} />
          )}
          <p className="er-hint">Atributo compuesto: arrastra una conexión desde este atributo hacia sus partes.</p>
        </>
      )}
      <Field label="Notas"><textarea rows={3} value={d.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></Field>
      {node.type !== "attribute" && <button className="er-btn" onClick={() => api.addAttribute(node.id)}>+ Añadir atributo</button>}
    </>
  );
}

function LinkForm({ link, api }: { link: ERLink; api: ERDiagramApi }) {
  const source = api.diagram.nodes.find((n) => n.id === link.source);
  const target = api.diagram.nodes.find((n) => n.id === link.target);
  if (source?.type === "attribute" || target?.type === "attribute") return <p className="er-hint">Enlace de atributo.</p>;
  return (
    <>
      <p className="er-hint">{source?.data.name} — {target?.data.name}</p>
      <Field label="Cardinalidad">
        <select value={link.data?.cardinality ?? "1"} onChange={(e) => api.updateLink(link.id, { cardinality: e.target.value as Cardinality })}>
          <option value="1">1</option><option value="N">N</option><option value="M">M</option>
        </select>
      </Field>
      <Check label="Participación total (línea doble)" checked={link.data?.total} onChange={(total) => api.updateLink(link.id, { total })} />
      <Field label="Rol"><input value={link.data?.role ?? ""} onChange={(e) => api.updateLink(link.id, { role: e.target.value })} /></Field>
    </>
  );
}

export function PropertiesPanel({ api }: { api: ERDiagramApi }) {
  const nodes = api.diagram.nodes.filter((n) => n.selected);
  const edges = api.diagram.edges.filter((e) => e.selected);
  const total = nodes.length + edges.length;
  return (
    <aside className="er-panel er-properties">
      <h3>Propiedades</h3>
      {total === 1 && nodes[0] && <NodeForm key={nodes[0].id} node={nodes[0]} api={api} />}
      {total === 1 && edges[0] && <LinkForm key={edges[0].id} link={edges[0]} api={api} />}
      {total === 0 && (
        <>
          <Field label="Nombre del diagrama"><input value={api.diagram.name} onChange={(e) => api.rename(e.target.value)} /></Field>
          <p className="er-hint">Selecciona un elemento para editarlo.</p>
        </>
      )}
      {total > 1 && <p className="er-hint">{total} elementos seleccionados.</p>}
    </aside>
  );
}
