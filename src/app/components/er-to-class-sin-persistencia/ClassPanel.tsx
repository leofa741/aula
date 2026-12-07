"use client";
import { Field } from "../er-editor-sin-persistencia/panels/Field";
import { classSize } from "./model";
import type { ClassData, ClassDiagram, ClassEdge, ClassNode, RelationData, RelationKind } from "./types";

const KINDS: [RelationKind, string][] = [
  ["association", "Asociación"], ["aggregation", "Agregación"], ["composition", "Composición"],
  ["inheritance", "Herencia"], ["dependency", "Dependencia"],
];

type Update = (fn: (d: ClassDiagram) => ClassDiagram) => void;

function ClassForm({ node, update }: { node: ClassNode; update: Update }) {
  const set = (patch: Partial<ClassData>) =>
    update((d) => ({
      ...d,
      nodes: d.nodes.map((n) => {
        if (n.id !== node.id) return n;
        const data = { ...n.data, ...patch };
        return { ...n, data, ...classSize(data) };
      }),
    }));
  const lines = (v: string) => v.split("\n");
  const clean = (key: "attributes" | "methods") => () => set({ [key]: node.data[key].filter((x) => x.trim()) });
  return (
    <>
      <Field label="Nombre"><input value={node.data.name} onChange={(e) => set({ name: e.target.value.replace(/\s/g, "") })} /></Field>
      <Field label="Estereotipo"><input value={node.data.stereotype ?? ""} onChange={(e) => set({ stereotype: e.target.value || undefined })} /></Field>
      <Field label="Atributos (uno por línea)">
        <textarea rows={8} value={node.data.attributes.join("\n")} onChange={(e) => set({ attributes: lines(e.target.value) })} onBlur={clean("attributes")} />
      </Field>
      <Field label="Métodos (uno por línea)">
        <textarea rows={6} placeholder="+ calcularTotal(): Decimal" value={node.data.methods.join("\n")} onChange={(e) => set({ methods: lines(e.target.value) })} onBlur={clean("methods")} />
      </Field>
    </>
  );
}

function RelationForm({ edge, update }: { edge: ClassEdge; update: Update }) {
  const set = (patch: Partial<RelationData>) =>
    update((d) => ({ ...d, edges: d.edges.map((e) => (e.id === edge.id ? { ...e, data: { ...e.data!, ...patch } } : e)) }));
  const text = (label: string, key: "label" | "sourceMult" | "targetMult") => (
    <Field label={label}><input value={edge.data?.[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} /></Field>
  );
  return (
    <>
      <Field label="Tipo">
        <select value={edge.data?.kind} onChange={(e) => set({ kind: e.target.value as RelationKind })}>
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      {text("Nombre", "label")}
      {text("Multiplicidad en el origen", "sourceMult")}
      {text("Multiplicidad en el destino", "targetMult")}
      <button className="er-btn" onClick={() => update((d) => ({
        ...d,
        edges: d.edges.map((e) => e.id === edge.id
          ? { ...e, source: e.target, target: e.source, data: { ...e.data!, sourceMult: e.data?.targetMult, targetMult: e.data?.sourceMult } }
          : e),
      }))}>⇄ Invertir dirección</button>
    </>
  );
}

export function ClassPanel({ diagram, update }: { diagram: ClassDiagram; update: Update }) {
  const node = diagram.nodes.find((n) => n.selected);
  const edge = diagram.edges.find((e) => e.selected);
  return (
    <aside className="er-panel er-properties">
      <h3>Propiedades</h3>
      {node ? <ClassForm key={node.id} node={node} update={update} />
        : edge ? <RelationForm key={edge.id} edge={edge} update={update} />
          : <p className="er-hint">Selecciona una clase o relación para editarla. Arrastra desde el borde de una clase a otra para relacionarlas.</p>}
    </aside>
  );
}
