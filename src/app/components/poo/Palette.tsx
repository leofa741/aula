"use client";

import { RELATIONS } from "@/lib/poo/relations";
import type { Kind, Relation } from "@/lib/poo/types";

export const DRAG_KEY = "application/x-poo-kind";

const PIECES: { kind: Kind; title: string; hint: string }[] = [
  { kind: "class", title: "Clase", hint: "Molde para crear objetos" },
  { kind: "abstract", title: "Clase abstracta", hint: "Base que no se instancia" },
  { kind: "interface", title: "Interfaz", hint: "Contrato de métodos" },
];

type Props = {
  onAdd: (kind: Kind) => void;
  onLoadSample: () => void;
  onClear: () => void;
};

export default function Palette({ onAdd, onLoadSample, onClear }: Props) {
  return (
    <aside className="poo-palette" aria-label="Piezas">
      <h2>Piezas</h2>
      <p className="poo-muted">Arrastralas al lienzo o hacé clic para agregarlas.</p>

      <div className="poo-pieces">
        {PIECES.map((p) => (
          <button
            key={p.kind}
            type="button"
            draggable
            className={`poo-piece poo-piece--${p.kind}`}
            onClick={() => onAdd(p.kind)}
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_KEY, p.kind);
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            <strong>{p.title}</strong>
            <span>{p.hint}</span>
          </button>
        ))}
      </div>

      <h2>Relaciones</h2>
      <p className="poo-muted">
        Arrastrá desde un punto de una clase hasta otra. La flecha va del que depende al que
        es referenciado.
      </p>
      <dl className="poo-legend">
        {(Object.keys(RELATIONS) as Relation[]).map((r) => (
          <div key={r}>
            <dt>
              <svg width="34" height="10" aria-hidden="true">
                <line
                  x1="0"
                  y1="5"
                  x2="34"
                  y2="5"
                  stroke={RELATIONS[r].color}
                  strokeWidth={RELATIONS[r].width}
                  strokeDasharray={RELATIONS[r].dash}
                />
              </svg>
              {RELATIONS[r].label}
            </dt>
            <dd>{RELATIONS[r].hint}</dd>
          </div>
        ))}
      </dl>

      <div className="poo-actions">
        <button type="button" className="poo-btn" onClick={onLoadSample}>
          Cargar ejemplo
        </button>
        <button type="button" className="poo-btn poo-btn--ghost" onClick={onClear}>
          Vaciar lienzo
        </button>
      </div>
    </aside>
  );
}
