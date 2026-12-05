"use client";

import { FRAGMENT_OPERATORS, MESSAGE_KINDS, PARTICIPANT_KINDS } from "./constants";
import { rowTitle } from "./model";
import type { Diagram, FragmentOperator, MessageKind, ParticipantKind, Selection } from "./types";

/* Glifos pequeños para la paleta (mismo trazo que el diagrama) */
function KindGlyph({ kind }: { kind: ParticipantKind }) {
  const p = { stroke: "currentColor", strokeWidth: 1.5, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      {kind === "object" && <rect x="3" y="8" width="20" height="10" rx="1.5" {...p} />}
      {kind === "component" && (
        <>
          <rect x="5" y="7" width="18" height="12" rx="1.5" {...p} />
          <rect x="2" y="10" width="6" height="3" {...p} />
          <rect x="2" y="15" width="6" height="3" {...p} />
        </>
      )}
      {kind === "actor" && <path d="M13 11v6M8 13h10M13 17l-4 6M13 17l4 6" {...p} />}
      {kind === "actor" && <circle cx="13" cy="7" r="3" {...p} />}
      {kind === "boundary" && (
        <>
          <circle cx="15" cy="13" r="7" {...p} />
          <path d="M3 5v16M3 13h5" {...p} />
        </>
      )}
      {kind === "control" && (
        <>
          <circle cx="13" cy="14" r="7" {...p} />
          <path d="M15 4l-3 3 3 3" {...p} />
        </>
      )}
      {kind === "entity" && (
        <>
          <circle cx="13" cy="12" r="7" {...p} />
          <path d="M5 23h16" {...p} />
        </>
      )}
      {kind === "database" && (
        <>
          <path d="M4 8v10c0 2 4 3.5 9 3.5s9-1.5 9-3.5V8" {...p} />
          <ellipse cx="13" cy="8" rx="9" ry="3.5" {...p} />
        </>
      )}
    </svg>
  );
}

export function MessageGlyph({ kind }: { kind: MessageKind }) {
  const dashed = kind === "return" || kind === "create";
  const filled = kind === "sync" || kind === "destroy" || kind === "found" || kind === "lost";
  const x1 = kind === "found" ? 8 : 2;
  const x2 = kind === "lost" ? 36 : kind === "destroy" ? 38 : 44;
  return (
    <svg width="52" height="16" viewBox="0 0 52 16" aria-hidden>
      <line x1={x1} y1="8" x2={x2 - (filled ? 6 : 0)} y2="8" stroke="currentColor" strokeWidth="1.5" strokeDasharray={dashed ? "4 3" : undefined} />
      {filled ? (
        <polygon points={`${x2},8 ${x2 - 7},4.5 ${x2 - 7},11.5`} fill="currentColor" />
      ) : (
        <polyline points={`${x2 - 7},4 ${x2},8 ${x2 - 7},12`} fill="none" stroke="currentColor" strokeWidth="1.5" />
      )}
      {kind === "found" && <circle cx="4" cy="8" r="3" fill="currentColor" />}
      {kind === "lost" && <circle cx={x2 + 5} cy="8" r="3" fill="currentColor" />}
      {kind === "destroy" && <path d={`M${x2 + 2} 4l8 8M${x2 + 10} 4l-8 8`} stroke="currentColor" strokeWidth="1.8" />}
    </svg>
  );
}

export interface ToolboxProps {
  diagram: Diagram;
  selection: Selection;
  activeKind: MessageKind;
  onActiveKind: (k: MessageKind) => void;
  onAddParticipant: (k: ParticipantKind) => void;
  onAddMessage: () => void;
  onAddSelfMessage: () => void;
  onAddFragment: (op: FragmentOperator) => void;
  onAddNote: () => void;
  onSelect: (s: Selection) => void;
}

export function Toolbox(p: ToolboxProps) {
  const hasParticipants = p.diagram.participants.length > 0;
  const rowSelected = p.selection.type === "row";
  let n = 0;

  return (
    <aside className="sdx-side sdx-toolbox" aria-label="Caja de herramientas">
      <section>
        <h3>Participantes</h3>
        <div className="sdx-grid2">
          {PARTICIPANT_KINDS.map((k) => (
            <button key={k.kind} className="sdx-tool" onClick={() => p.onAddParticipant(k.kind)} title={`Añadir ${k.label.toLowerCase()}`}>
              <KindGlyph kind={k.kind} />
              <span>{k.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Mensajes</h3>
        <p className="sdx-hint">Elige el tipo y arrastra desde la línea de vida de un participante hasta otro.</p>
        <div className="sdx-list" role="radiogroup" aria-label="Tipo de mensaje">
          {MESSAGE_KINDS.map((k) => (
            <button
              key={k.kind}
              role="radio"
              aria-checked={p.activeKind === k.kind}
              className={`sdx-opt ${p.activeKind === k.kind ? "on" : ""}`}
              onClick={() => p.onActiveKind(k.kind)}
              title={k.hint}
            >
              <MessageGlyph kind={k.kind} />
              <span>{k.label}</span>
            </button>
          ))}
        </div>
        <div className="sdx-row">
          <button className="sdx-btn" disabled={!hasParticipants} onClick={p.onAddMessage}>
            ＋ Mensaje
          </button>
          <button className="sdx-btn" disabled={!hasParticipants} onClick={p.onAddSelfMessage} title="Mensaje del participante seleccionado a sí mismo">
            ↺ A sí mismo
          </button>
        </div>
      </section>

      <section>
        <h3>Fragmentos combinados</h3>
        <p className="sdx-hint">{rowSelected ? "Envuelve el mensaje seleccionado. Ajusta el rango en Propiedades." : "Selecciona un mensaje para envolverlo."}</p>
        <div className="sdx-chips">
          {FRAGMENT_OPERATORS.map((o) => (
            <button key={o.operator} className="sdx-chip" disabled={!rowSelected} onClick={() => p.onAddFragment(o.operator)} title={o.hint}>
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Notas</h3>
        <button className="sdx-btn block" disabled={!hasParticipants} onClick={p.onAddNote}>
          ＋ Nota {rowSelected ? "bajo el mensaje" : "al final"}
        </button>
      </section>

      <section className="sdx-outline-section">
        <h3>Secuencia</h3>
        {p.diagram.rows.length === 0 ? (
          <p className="sdx-hint">Aún no hay mensajes.</p>
        ) : (
          <ol className="sdx-outline">
            {p.diagram.rows.map((r) => {
              if (r.type === "message") n += 1;
              const on = p.selection.type === "row" && p.selection.id === r.id;
              return (
                <li key={r.id}>
                  <button className={on ? "on" : ""} onClick={() => p.onSelect({ type: "row", id: r.id })}>
                    <b>{r.type === "message" ? n : "✎"}</b>
                    <span>{rowTitle(p.diagram, r)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </aside>
  );
}
