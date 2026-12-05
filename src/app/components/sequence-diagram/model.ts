import { FRAGMENT_OPERATORS, MESSAGE_KINDS, PARTICIPANT_KINDS, operatorMeta } from "./constants";
import type {
  Diagram,
  Fragment,
  FragmentOperator,
  MessageKind,
  MessageRow,
  NoteRow,
  Participant,
  ParticipantKind,
  Row,
} from "./types";
import { uid } from "./utils";

/* ───────────────────────── Creación ───────────────────────── */

export function createEmptyDiagram(title = "Nuevo diagrama de secuencia"): Diagram {
  return {
    title,
    participants: [],
    rows: [],
    fragments: [],
    settings: { showNumbers: true },
  };
}

/** Ejemplo con ids fijos (importante para que SSR e hidratación coincidan). */
export function sampleDiagram(): Diagram {
  return {
    title: "Inicio de sesión",
    settings: { showNumbers: true },
    participants: [
      { id: "p_user", name: "Usuario", kind: "actor" },
      { id: "p_web", name: "WebApp", kind: "boundary" },
      { id: "p_auth", name: "AuthService", kind: "control" },
      { id: "p_db", name: "BaseDatos", kind: "database" },
    ],
    rows: [
      { type: "message", id: "m1", kind: "sync", from: "p_user", to: "p_web", label: "login(email, password)" },
      { type: "message", id: "m2", kind: "sync", from: "p_web", to: "p_auth", label: "authenticate(email, password)" },
      { type: "message", id: "m3", kind: "sync", from: "p_auth", to: "p_db", label: "findUser(email)" },
      { type: "message", id: "m4", kind: "return", from: "p_db", to: "p_auth", label: "user" },
      { type: "note", id: "n1", text: "Compara el hash con bcrypt", participantIds: ["p_auth"] },
      { type: "message", id: "m5", kind: "return", from: "p_auth", to: "p_web", label: "JWT" },
      { type: "message", id: "m6", kind: "return", from: "p_auth", to: "p_web", label: "401 Unauthorized" },
      { type: "message", id: "m7", kind: "return", from: "p_web", to: "p_user", label: "mostrar resultado" },
    ],
    fragments: [
      {
        id: "f1",
        operator: "alt",
        startRowId: "m5",
        endRowId: "m6",
        operands: [
          { id: "o1", guard: "credenciales válidas", startRowId: "m5" },
          { id: "o2", guard: "credenciales inválidas", startRowId: "m6" },
        ],
      },
    ],
  };
}

/* ───────────────────────── Normalización ─────────────────────────
 * Deja el diagrama consistente después de cualquier operación:
 * elimina referencias rotas, ordena operandos, etc.
 */

function messageValid(r: MessageRow, ids: Set<string>): boolean {
  if (r.kind === "found") return !!r.to && ids.has(r.to);
  if (r.kind === "lost") return !!r.from && ids.has(r.from);
  return !!r.from && !!r.to && ids.has(r.from) && ids.has(r.to);
}

export function normalize(d: Diagram): Diagram {
  const ids = new Set(d.participants.map((p) => p.id));
  const first = d.participants[0]?.id;

  const rows: Row[] = [];
  for (const r of d.rows) {
    if (r.type === "message") {
      if (messageValid(r, ids)) rows.push(r);
    } else {
      const participantIds = r.participantIds.filter((id) => ids.has(id));
      if (!participantIds.length && first) participantIds.push(first);
      if (participantIds.length) rows.push({ ...r, participantIds });
    }
  }

  const idx = new Map(rows.map((r, i) => [r.id, i]));
  const fragments: Fragment[] = [];
  for (const f of d.fragments) {
    if (!idx.has(f.startRowId) || !idx.has(f.endRowId)) continue;
    let s = f.startRowId;
    let e = f.endRowId;
    if (idx.get(s)! > idx.get(e)!) [s, e] = [e, s];
    const si = idx.get(s)!;
    const ei = idx.get(e)!;

    const head = f.operands[0] ?? { id: uid("o"), guard: "", startRowId: s };
    const seen = new Set<number>([si]);
    const tail = f.operands
      .slice(1)
      .filter((o) => {
        const oi = idx.get(o.startRowId);
        if (oi === undefined || oi <= si || oi > ei || seen.has(oi)) return false;
        seen.add(oi);
        return true;
      })
      .sort((a, b) => idx.get(a.startRowId)! - idx.get(b.startRowId)!);

    const keepMulti = operatorMeta(f.operator).multi;
    fragments.push({
      ...f,
      startRowId: s,
      endRowId: e,
      coverIds: f.coverIds?.filter((id) => ids.has(id)),
      operands: [{ ...head, startRowId: s }, ...(keepMulti ? tail : [])],
    });
  }

  return { ...d, rows, fragments };
}

/* ───────────────────────── Participantes ───────────────────────── */

export function addParticipant(d: Diagram, kind: ParticipantKind, index?: number): { diagram: Diagram; id: string } {
  const meta = PARTICIPANT_KINDS.find((k) => k.kind === kind)!;
  const n = d.participants.filter((p) => p.kind === kind).length + 1;
  const p: Participant = { id: uid("p"), kind, name: `${meta.base}${n}` };
  const participants = [...d.participants];
  participants.splice(index ?? participants.length, 0, p);
  return { diagram: { ...d, participants }, id: p.id };
}

export function updateParticipant(d: Diagram, id: string, patch: Partial<Omit<Participant, "id">>): Diagram {
  return { ...d, participants: d.participants.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

export function removeParticipant(d: Diagram, id: string): Diagram {
  return normalize({ ...d, participants: d.participants.filter((p) => p.id !== id) });
}

export function moveParticipant(d: Diagram, id: string, toIndex: number): Diagram {
  const from = d.participants.findIndex((p) => p.id === id);
  if (from < 0) return d;
  const to = Math.max(0, Math.min(d.participants.length - 1, toIndex));
  if (from === to) return d;
  const participants = [...d.participants];
  const [p] = participants.splice(from, 1);
  participants.splice(to, 0, p);
  return { ...d, participants };
}

/** Reordena según coordenadas x (al soltar un lifeline arrastrado). */
export function reorderParticipantsByX(d: Diagram, xs: Record<string, number>): Diagram {
  const order = d.participants.map((p, i) => ({ p, i, x: xs[p.id] ?? i * 1e6 }));
  order.sort((a, b) => a.x - b.x || a.i - b.i);
  const same = order.every((o, i) => o.p.id === d.participants[i].id);
  return same ? d : { ...d, participants: order.map((o) => o.p) };
}

/* ───────────────────────── Filas (mensajes y notas) ───────────────────────── */

export function addMessage(
  d: Diagram,
  input: { kind: MessageKind; from: string | null; to: string | null; label?: string },
  atIndex?: number,
): { diagram: Diagram; id: string } {
  const meta = MESSAGE_KINDS.find((m) => m.kind === input.kind)!;
  const row: MessageRow = {
    type: "message",
    id: uid("m"),
    kind: input.kind,
    from: input.kind === "found" ? null : input.from,
    to: input.kind === "lost" ? null : input.to,
    label: input.label ?? meta.defaultLabel,
  };
  const rows = [...d.rows];
  rows.splice(atIndex ?? rows.length, 0, row);
  return { diagram: normalize({ ...d, rows }), id: row.id };
}

/** Actualiza un mensaje garantizando extremos coherentes con su tipo. */
export function updateMessage(d: Diagram, id: string, patch: Partial<Omit<MessageRow, "type" | "id">>): Diagram {
  const p0 = d.participants[0]?.id ?? null;
  const p1 = d.participants[1]?.id ?? p0;
  const rows = d.rows.map((r) => {
    if (r.type !== "message" || r.id !== id) return r;
    const next: MessageRow = { ...r, ...patch };
    if (next.kind === "found") next.from = null;
    else if (!next.from) next.from = p0;
    if (next.kind === "lost") next.to = null;
    else if (!next.to) next.to = p1;
    return next;
  });
  return normalize({ ...d, rows });
}

export function addNote(d: Diagram, participantIds: string[], afterRowId?: string | null): { diagram: Diagram; id: string } {
  const row: NoteRow = {
    type: "note",
    id: uid("n"),
    text: "Nota",
    participantIds: participantIds.length ? participantIds : d.participants[0] ? [d.participants[0].id] : [],
  };
  const rows = [...d.rows];
  const at = afterRowId ? rows.findIndex((r) => r.id === afterRowId) + 1 : rows.length;
  rows.splice(at, 0, row);
  return { diagram: normalize({ ...d, rows }), id: row.id };
}

export function updateNote(d: Diagram, id: string, patch: Partial<Omit<NoteRow, "type" | "id">>): Diagram {
  return normalize({
    ...d,
    rows: d.rows.map((r) => (r.type === "note" && r.id === id ? { ...r, ...patch } : r)),
  });
}

export function removeRow(d: Diagram, id: string): Diagram {
  return normalize({ ...d, rows: d.rows.filter((r) => r.id !== id) });
}

export function moveRow(d: Diagram, id: string, delta: number): Diagram {
  const from = d.rows.findIndex((r) => r.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= d.rows.length) return d;
  const rows = [...d.rows];
  [rows[from], rows[to]] = [rows[to], rows[from]];
  return normalize({ ...d, rows });
}

export function duplicateRow(d: Diagram, id: string): { diagram: Diagram; id: string } {
  const i = d.rows.findIndex((r) => r.id === id);
  if (i < 0) return { diagram: d, id };
  const copy: Row = { ...d.rows[i], id: uid(d.rows[i].type === "note" ? "n" : "m") } as Row;
  const rows = [...d.rows];
  rows.splice(i + 1, 0, copy);
  return { diagram: normalize({ ...d, rows }), id: copy.id };
}

/* ───────────────────────── Fragmentos ───────────────────────── */

export function addFragment(
  d: Diagram,
  operator: FragmentOperator,
  startRowId: string,
  endRowId: string = startRowId,
): { diagram: Diagram; id: string } {
  const meta = FRAGMENT_OPERATORS.find((o) => o.operator === operator)!;
  const f: Fragment = {
    id: uid("f"),
    operator,
    startRowId,
    endRowId,
    operands: [{ id: uid("o"), guard: meta.defaultGuard, startRowId }],
  };
  return { diagram: normalize({ ...d, fragments: [...d.fragments, f] }), id: f.id };
}

export function updateFragment(d: Diagram, id: string, patch: Partial<Omit<Fragment, "id">>): Diagram {
  return normalize({
    ...d,
    fragments: d.fragments.map((f) => (f.id === id ? { ...f, ...patch } : f)),
  });
}

export function removeFragment(d: Diagram, id: string): Diagram {
  return { ...d, fragments: d.fragments.filter((f) => f.id !== id) };
}

export function updateOperand(d: Diagram, fragmentId: string, operandId: string, patch: { guard?: string; startRowId?: string }): Diagram {
  return normalize({
    ...d,
    fragments: d.fragments.map((f) =>
      f.id !== fragmentId ? f : { ...f, operands: f.operands.map((o) => (o.id === operandId ? { ...o, ...patch } : o)) },
    ),
  });
}

/** Añade un operando en la primera fila libre tras el último operando. */
export function addOperand(d: Diagram, fragmentId: string): Diagram {
  const f = d.fragments.find((x) => x.id === fragmentId);
  if (!f) return d;
  const idx = new Map(d.rows.map((r, i) => [r.id, i]));
  const last = Math.max(...f.operands.map((o) => idx.get(o.startRowId) ?? 0));
  const end = idx.get(f.endRowId) ?? last;
  if (last + 1 > end) return d; // no hay filas libres dentro del marco
  const row = d.rows[last + 1];
  return updateFragment(d, fragmentId, {
    operands: [...f.operands, { id: uid("o"), guard: f.operator === "alt" ? "else" : "", startRowId: row.id }],
  });
}

export function removeOperand(d: Diagram, fragmentId: string, operandId: string): Diagram {
  return updateFragment(d, fragmentId, {
    operands: (d.fragments.find((f) => f.id === fragmentId)?.operands ?? []).filter(
      (o, i) => o.id !== operandId || i === 0,
    ),
  });
}

/* ───────────────────────── Consultas ───────────────────────── */

export const rowIndex = (d: Diagram, id: string) => d.rows.findIndex((r) => r.id === id);

/** Etiqueta legible de una fila para listas. */
export function rowTitle(d: Diagram, r: Row): string {
  if (r.type === "note") return `Nota: ${r.text.split("\n")[0]}`;
  const name = (id: string | null) => d.participants.find((p) => p.id === id)?.name ?? "?";
  const arrow = r.kind === "return" || r.kind === "create" ? "⇢" : "→";
  const from = r.kind === "found" ? "●" : name(r.from);
  const to = r.kind === "lost" ? "●" : name(r.to);
  return `${from} ${arrow} ${to}: ${r.label || "(sin texto)"}`;
}
