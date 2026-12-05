"use client";

import { useEffect, useRef } from "react";
import { FRAGMENT_OPERATORS, HEADER_COLORS, MESSAGE_KINDS, PARTICIPANT_KINDS, operatorMeta } from "./constants";
import {
  addOperand,
  moveParticipant,
  removeFragment,
  removeOperand,
  removeParticipant,
  removeRow,
  rowTitle,
  updateFragment,
  updateMessage,
  updateNote,
  updateOperand,
  updateParticipant,
} from "./model";
import type { Diagnostic, Diagram, FragmentOperator, MessageKind, ParticipantKind, Selection } from "./types";

type Commit = (fn: (d: Diagram) => Diagram, key?: string) => void;

export interface PropertiesPanelProps {
  diagram: Diagram;
  selection: Selection;
  diagnostics: Diagnostic[];
  commit: Commit;
  onSelect: (s: Selection) => void;
  onMoveRow: (id: string, delta: number) => void;
  onDuplicateRow: (id: string) => void;
  /** Cambia cada vez que el usuario hace doble clic: enfoca el campo principal. */
  focusToken: number;
}

export function PropertiesPanel(p: PropertiesPanelProps) {
  const { selection: s } = p;
  return (
    <aside className="sdx-side sdx-props" aria-label="Propiedades">
      {s.type === "participant" && <ParticipantProps {...p} id={s.id} />}
      {s.type === "row" && <RowProps {...p} id={s.id} />}
      {s.type === "fragment" && <FragmentProps {...p} id={s.id} />}
      {s.type === "none" && <DiagramProps {...p} />}
    </aside>
  );
}

/* ─────────── helpers de formulario ─────────── */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="sdx-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Delete({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button className="sdx-btn danger block" onClick={onClick}>
      {label}
    </button>
  );
}

/* ─────────── sin selección: diagrama ─────────── */

function DiagramProps({ diagram, commit, diagnostics, onSelect }: PropertiesPanelProps) {
  const messages = diagram.rows.filter((r) => r.type === "message").length;
  return (
    <>
      <h3>Diagrama</h3>
      <Field label="Título">
        <input value={diagram.title} onChange={(e) => commit((d) => ({ ...d, title: e.target.value }), "title")} />
      </Field>
      <label className="sdx-check">
        <input
          type="checkbox"
          checked={diagram.settings.showNumbers}
          onChange={(e) => commit((d) => ({ ...d, settings: { ...d.settings, showNumbers: e.target.checked } }))}
        />
        Numerar mensajes
      </label>
      <p className="sdx-hint">
        {diagram.participants.length} participantes · {messages} mensajes · {diagram.fragments.length} fragmentos
      </p>

      <h3>Diagnóstico</h3>
      {diagnostics.length === 0 ? (
        <p className="sdx-ok">✓ Sin problemas detectados</p>
      ) : (
        <ul className="sdx-diag">
          {diagnostics.map((d, i) => (
            <li key={i} className={d.level}>
              <button disabled={!d.target} onClick={() => d.target && onSelect(d.target)}>
                <b>{d.level === "error" ? "Error" : "Aviso"}</b> {d.message}
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3>Atajos</h3>
      <dl className="sdx-keys">
        <dt>Supr</dt><dd>Eliminar selección</dd>
        <dt>Alt + ↑ / ↓</dt><dd>Mover mensaje en el tiempo</dd>
        <dt>Ctrl + D</dt><dd>Duplicar mensaje</dd>
        <dt>Ctrl + Z / Y</dt><dd>Deshacer / rehacer</dd>
        <dt>Doble clic</dt><dd>Renombrar / editar texto</dd>
        <dt>Esc</dt><dd>Quitar selección</dd>
      </dl>
    </>
  );
}

/* ─────────── participante ─────────── */

function ParticipantProps({ diagram, commit, id }: PropertiesPanelProps & { id: string }) {
  const idx = diagram.participants.findIndex((x) => x.id === id);
  const part = diagram.participants[idx];
  if (!part) return null;
  const used = diagram.rows.filter((r) => (r.type === "message" ? r.from === id || r.to === id : r.participantIds.includes(id))).length;
  return (
    <>
      <h3>Participante</h3>
      <Field label="Nombre">
        <input value={part.name} onChange={(e) => commit((d) => updateParticipant(d, id, { name: e.target.value }), `${id}:name`)} />
      </Field>
      <Field label="Clasificador (opcional)">
        <input
          placeholder="p. ej. UserService"
          value={part.classifier ?? ""}
          onChange={(e) => commit((d) => updateParticipant(d, id, { classifier: e.target.value || undefined }), `${id}:cls`)}
        />
      </Field>
      <Field label="Tipo">
        <select value={part.kind} onChange={(e) => commit((d) => updateParticipant(d, id, { kind: e.target.value as ParticipantKind }))}>
          {PARTICIPANT_KINDS.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="sdx-field">
        <span>Color de cabecera</span>
        <div className="sdx-swatches">
          {HEADER_COLORS.map((c) => (
            <button
              key={c}
              aria-label={`Color ${c}`}
              className={(part.color ?? "#ffffff") === c ? "on" : ""}
              style={{ background: c }}
              onClick={() => commit((d) => updateParticipant(d, id, { color: c === "#ffffff" ? undefined : c }))}
            />
          ))}
        </div>
      </div>
      <div className="sdx-row">
        <button className="sdx-btn" disabled={idx === 0} onClick={() => commit((d) => moveParticipant(d, id, idx - 1))}>
          ← Izquierda
        </button>
        <button className="sdx-btn" disabled={idx === diagram.participants.length - 1} onClick={() => commit((d) => moveParticipant(d, id, idx + 1))}>
          Derecha →
        </button>
      </div>
      <Delete
        label={used ? `Eliminar (y sus ${used} mensajes)` : "Eliminar participante"}
        onClick={() => commit((d) => removeParticipant(d, id))}
      />
    </>
  );
}

/* ─────────── mensaje o nota ─────────── */

function RowProps({ diagram, commit, id, onMoveRow, onDuplicateRow, focusToken }: PropertiesPanelProps & { id: string }) {
  const row = diagram.rows.find((r) => r.id === id);
  const labelRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!focusToken) return;
    (labelRef.current ?? textRef.current)?.focus();
    (labelRef.current ?? textRef.current)?.select();
  }, [focusToken]);
  if (!row) return null;
  const pos = diagram.rows.findIndex((r) => r.id === id);

  const actions = (
    <>
      <div className="sdx-row">
        <button className="sdx-btn" disabled={pos === 0} onClick={() => onMoveRow(id, -1)} title="Alt + ↑">
          ↑ Antes
        </button>
        <button className="sdx-btn" disabled={pos === diagram.rows.length - 1} onClick={() => onMoveRow(id, 1)} title="Alt + ↓">
          ↓ Después
        </button>
      </div>
      <button className="sdx-btn block" onClick={() => onDuplicateRow(id)} title="Ctrl + D">
        Duplicar
      </button>
      <Delete label="Eliminar" onClick={() => commit((d) => removeRow(d, id))} />
    </>
  );

  if (row.type === "note") {
    return (
      <>
        <h3>Nota</h3>
        <Field label="Texto">
          <textarea
            ref={textRef}
            rows={4}
            value={row.text}
            onChange={(e) => commit((d) => updateNote(d, id, { text: e.target.value }), `${id}:text`)}
          />
        </Field>
        <div className="sdx-field">
          <span>Colocada sobre</span>
          <div className="sdx-checks">
            {diagram.participants.map((pt) => (
              <label key={pt.id} className="sdx-check">
                <input
                  type="checkbox"
                  checked={row.participantIds.includes(pt.id)}
                  onChange={(e) =>
                    commit((d) =>
                      updateNote(d, id, {
                        participantIds: diagram.participants
                          .map((q) => q.id)
                          .filter((qid) => (qid === pt.id ? e.target.checked : row.participantIds.includes(qid))),
                      }),
                    )
                  }
                />
                {pt.name}
              </label>
            ))}
          </div>
        </div>
        {actions}
      </>
    );
  }

  const kindMeta = MESSAGE_KINDS.find((k) => k.kind === row.kind)!;
  const activateValue = row.activate === undefined ? "auto" : row.activate ? "on" : "off";
  const number = diagram.rows.slice(0, pos + 1).filter((r) => r.type === "message").length;
  const options = diagram.participants.map((pt) => (
    <option key={pt.id} value={pt.id}>
      {pt.name}
    </option>
  ));

  return (
    <>
      <h3>Mensaje #{number}</h3>
      <Field label="Texto (firma de la operación)">
        <input
          ref={labelRef}
          value={row.label}
          placeholder="operacion(param: Tipo): Resultado"
          onChange={(e) => commit((d) => updateMessage(d, id, { label: e.target.value }), `${id}:label`)}
        />
      </Field>
      <Field label="Tipo">
        <select value={row.kind} onChange={(e) => commit((d) => updateMessage(d, id, { kind: e.target.value as MessageKind }))}>
          {MESSAGE_KINDS.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <p className="sdx-hint">{kindMeta.hint}</p>
      <div className="sdx-row two">
        <Field label="Origen">
          <select disabled={row.kind === "found"} value={row.from ?? ""} onChange={(e) => commit((d) => updateMessage(d, id, { from: e.target.value }))}>
            {row.kind === "found" && <option value="">● desconocido</option>}
            {options}
          </select>
        </Field>
        <Field label="Destino">
          <select disabled={row.kind === "lost"} value={row.to ?? ""} onChange={(e) => commit((d) => updateMessage(d, id, { to: e.target.value }))}>
            {row.kind === "lost" && <option value="">● desconocido</option>}
            {options}
          </select>
        </Field>
      </div>
      <Field label="Barra de activación en el destino">
        <select
          value={activateValue}
          onChange={(e) =>
            commit((d) => updateMessage(d, id, { activate: e.target.value === "auto" ? undefined : e.target.value === "on" }))
          }
        >
          <option value="auto">Automática (solo en síncronos)</option>
          <option value="on">Siempre</option>
          <option value="off">Nunca</option>
        </select>
      </Field>
      {actions}
    </>
  );
}

/* ─────────── fragmento ─────────── */

function FragmentProps({ diagram, commit, id }: PropertiesPanelProps & { id: string }) {
  const frag = diagram.fragments.find((f) => f.id === id);
  if (!frag) return null;
  const idx = new Map(diagram.rows.map((r, i) => [r.id, i]));
  const s = idx.get(frag.startRowId) ?? 0;
  const e = idx.get(frag.endRowId) ?? 0;
  const meta = operatorMeta(frag.operator);
  let n = 0;
  const numbered = diagram.rows.map((r) => {
    if (r.type === "message") n += 1;
    return { r, label: `${r.type === "message" ? n : "✎"}. ${rowTitle(diagram, r)}` };
  });
  const rowOptions = (from: number, to: number) =>
    numbered.slice(from, to + 1).map(({ r, label }) => (
      <option key={r.id} value={r.id}>
        {label}
      </option>
    ));
  const canAddOperand = meta.multi && frag.operands.length < Math.max(1, e - s + 1);

  return (
    <>
      <h3>Fragmento combinado</h3>
      <Field label="Operador">
        <select value={frag.operator} onChange={(ev) => commit((d) => updateFragment(d, id, { operator: ev.target.value as FragmentOperator }))}>
          {FRAGMENT_OPERATORS.map((o) => (
            <option key={o.operator} value={o.operator}>
              {o.label} — {o.hint}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Desde">
        <select value={frag.startRowId} onChange={(ev) => commit((d) => updateFragment(d, id, { startRowId: ev.target.value }))}>
          {rowOptions(0, diagram.rows.length - 1)}
        </select>
      </Field>
      <Field label="Hasta">
        <select value={frag.endRowId} onChange={(ev) => commit((d) => updateFragment(d, id, { endRowId: ev.target.value }))}>
          {rowOptions(0, diagram.rows.length - 1)}
        </select>
      </Field>

      <h3>{meta.multi ? "Operandos" : "Condición"}</h3>
      {frag.operands.map((o, i) => (
        <div key={o.id} className="sdx-operand">
          <Field label={i === 0 ? (frag.operator === "loop" ? "Condición del bucle" : "Guarda") : `Guarda del operando ${i + 1}`}>
            <input
              value={o.guard}
              placeholder="condición"
              onChange={(ev) => commit((d) => updateOperand(d, id, o.id, { guard: ev.target.value }), `${o.id}:g`)}
            />
          </Field>
          {i > 0 && (
            <div className="sdx-row">
              <select
                aria-label="Fila donde empieza el operando"
                value={o.startRowId}
                onChange={(ev) => commit((d) => updateOperand(d, id, o.id, { startRowId: ev.target.value }))}
              >
                {rowOptions(s + 1, e)}
              </select>
              <button className="sdx-btn" onClick={() => commit((d) => removeOperand(d, id, o.id))} title="Quitar operando">
                ✕
              </button>
            </div>
          )}
        </div>
      ))}
      {meta.multi && (
        <button className="sdx-btn block" disabled={!canAddOperand} onClick={() => commit((d) => addOperand(d, id))}>
          ＋ Añadir operando
        </button>
      )}

      <div className="sdx-field">
        <span>Cubrir además a</span>
        <div className="sdx-checks">
          {diagram.participants.map((pt) => (
            <label key={pt.id} className="sdx-check">
              <input
                type="checkbox"
                checked={frag.coverIds?.includes(pt.id) ?? false}
                onChange={(ev) =>
                  commit((d) =>
                    updateFragment(d, id, {
                      coverIds: ev.target.checked
                        ? [...(frag.coverIds ?? []), pt.id]
                        : (frag.coverIds ?? []).filter((x) => x !== pt.id),
                    }),
                  )
                }
              />
              {pt.name}
            </label>
          ))}
        </div>
      </div>
      <Delete label="Eliminar fragmento (conserva los mensajes)" onClick={() => commit((d) => removeFragment(d, id))} />
    </>
  );
}
