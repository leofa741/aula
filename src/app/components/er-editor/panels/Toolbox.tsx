"use client";
import type { ERNodeType } from "../types";
import { Shape } from "../nodes/Shape";

export const DRAG_TYPE = "application/er-node";

const ITEMS: { type: ERNodeType; label: string }[] = [
  { type: "entity", label: "Entidad" },
  { type: "attribute", label: "Atributo" },
  { type: "relationship", label: "Relación" },
];

export function Toolbox({ onAdd }: { onAdd: (type: ERNodeType) => void }) {
  return (
    <section className="er-panel">
      <h3>Caja de herramientas</h3>
      {ITEMS.map((i) => (
        <button
          key={i.type}
          className="er-tool"
          draggable
          onClick={() => onAdd(i.type)}
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_TYPE, i.type);
            e.dataTransfer.effectAllowed = "move";
          }}
        >
          <Shape type={i.type} />
          {i.label}
        </button>
      ))}
      <p className="er-hint">Arrastra al lienzo. Conecta dos entidades para crear una relación.</p>
    </section>
  );
}
