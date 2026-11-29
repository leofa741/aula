"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ClassNodeType, Visibility } from "@/lib/poo/types";

const SYMBOL: Record<Visibility, string> = { public: "+", private: "-", protected: "#" };
const STEREOTYPE = { class: "", abstract: "«abstracta»", interface: "«interfaz»" } as const;

export default function ClassNode({ data, selected }: NodeProps<ClassNodeType>) {
  const attrs = data.attributes.filter((a) => a.name.trim());
  const methods = data.methods.filter((m) => m.name.trim());

  return (
    <div className={`poo-node poo-node--${data.kind}${selected ? " is-selected" : ""}`}>
      {/* Con ConnectionMode.Loose cada punto sirve para salir o para llegar */}
      <Handle id="t" type="source" position={Position.Top} className="poo-handle" />
      <Handle id="b" type="source" position={Position.Bottom} className="poo-handle" />
      <Handle id="l" type="source" position={Position.Left} className="poo-handle" />
      <Handle id="r" type="source" position={Position.Right} className="poo-handle" />

      <header className="poo-node__head">
        {STEREOTYPE[data.kind] && <small>{STEREOTYPE[data.kind]}</small>}
        <strong className={data.kind === "abstract" ? "is-italic" : undefined}>
          {data.name || "SinNombre"}
        </strong>
      </header>

      {data.kind !== "interface" && (
        <ul className="poo-node__section" aria-label="Atributos">
          {attrs.length === 0 && <li className="is-empty">sin atributos</li>}
          {attrs.map((a) => (
            <li key={a.id}>
              {SYMBOL[a.visibility]} {a.name}: {a.type}
            </li>
          ))}
        </ul>
      )}

      <ul className="poo-node__section" aria-label="Métodos">
        {methods.length === 0 && <li className="is-empty">sin métodos</li>}
        {methods.map((m) => (
          <li key={m.id}>
            {SYMBOL[m.visibility]} {m.name}({m.params}){m.returnType && m.returnType !== "vacío" ? `: ${m.returnType}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
