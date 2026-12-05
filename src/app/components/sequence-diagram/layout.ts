import {
  ACT_STEP,
  BOTTOM_PAD,
  CHAR_W,
  COL_W,
  DIV_GAP,
  FRAG_BOTTOM,
  FRAG_TOP,
  HEAD_H,
  HEAD_W,
  LOST_LEN,
  MARGIN_X,
  NOTE_GAP,
  NOTE_W,
  ROW_CREATE,
  ROW_MSG,
  ROW_SELF,
  TOP_PAD,
} from "./constants";
import type { Diagram, Fragment, MessageRow, NoteRow, Participant, ParticipantKind, Row } from "./types";
import { wrapText } from "./utils";

/**
 * Cálculo puro del layout. Entrada: el modelo. Salida: todas las coordenadas.
 * Lo usan por igual el editor (nodos/aristas) y los exportadores (SVG/PNG).
 *
 * Eje vertical = tiempo. Cada fila (mensaje o nota) ocupa una franja; los
 * fragmentos reservan espacio extra para su pestaña, divisores y cierre.
 */

export interface ParticipantLayout {
  participant: Participant;
  index: number;
  cx: number;
  /** y de la parte superior de la cabecera (>0 si el participante se crea más tarde). */
  top: number;
  /** y donde empieza la línea de vida. */
  lineStart: number;
  /** y donde termina (final del diagrama o destrucción). */
  lineEnd: number;
  createRowId?: string;
  destroyRowId?: string;
  /** Semiancho de la cabecera, para que el mensaje `create` apunte a su borde. */
  headHalf: number;
}

export interface RowLayout {
  row: Row;
  index: number;
  top: number;
  height: number;
  /** Centro vertical de la fila. */
  y: number;
}

export interface MessageLayout {
  row: MessageRow;
  index: number;
  /** Número de secuencia (1, 2, 3…) */
  number: number;
  y: number;
  x1: number;
  x2: number;
  self: boolean;
  /** Sentido de la flecha: 1 = hacia la derecha, -1 = hacia la izquierda. */
  dir: 1 | -1;
  /** Solo mensajes a sí mismo: x máxima del bucle. */
  loopOut: number;
}

export interface NoteLayout {
  row: NoteRow;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
}

export interface ActivationLayout {
  id: string;
  participantId: string;
  cx: number;
  y1: number;
  y2: number;
  depth: number;
  startRowId: string;
  /** `null` si nunca se cierra explícitamente (se dibuja hasta el final). */
  endRowId: string | null;
}

export interface DividerLayout {
  operandId: string;
  y: number;
  guard: string;
}

export interface FragmentLayout {
  fragment: Fragment;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Nivel de anidamiento hacia abajo (0 = hoja). */
  level: number;
  firstGuard: string;
  dividers: DividerLayout[];
}

export interface Layout {
  participants: ParticipantLayout[];
  rows: RowLayout[];
  messages: MessageLayout[];
  notes: NoteLayout[];
  activations: ActivationLayout[];
  fragments: FragmentLayout[];
  height: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  cxById: Record<string, number>;
}

export const headHalfWidth = (kind: ParticipantKind) =>
  kind === "object" || kind === "component" ? HEAD_W / 2 : kind === "database" ? 22 : 16;

const hasActivation = (m: MessageRow) =>
  m.activate ?? (m.kind === "sync");

export function noteGeometry(
  note: NoteRow,
  cxById: Record<string, number>,
  fallbackCx: number,
): { x: number; w: number; h: number; lines: string[] } {
  const xs = note.participantIds.map((id) => cxById[id]).filter((v) => v !== undefined);
  let x1: number;
  let x2: number;
  if (xs.length === 0) {
    x1 = fallbackCx - NOTE_W / 2;
    x2 = fallbackCx + NOTE_W / 2;
  } else if (xs.length === 1) {
    x1 = xs[0] - NOTE_W / 2;
    x2 = xs[0] + NOTE_W / 2;
  } else {
    x1 = Math.min(...xs) - 34;
    x2 = Math.max(...xs) + 34;
  }
  const w = x2 - x1;
  const lines = wrapText(note.text, Math.floor((w - 24) / CHAR_W));
  const h = Math.max(34, lines.length * 15 + 18);
  return { x: x1, w, h, lines };
}

export function computeLayout(d: Diagram, override?: Record<string, number>): Layout {
  const parts = d.participants;
  const cxById: Record<string, number> = {};
  parts.forEach((p, i) => {
    cxById[p.id] = override?.[p.id] ?? MARGIN_X + i * COL_W;
  });
  const fallbackCx = parts.length ? cxById[parts[0].id] : MARGIN_X;

  const rowIdx = new Map(d.rows.map((r, i) => [r.id, i]));

  /* ── fragmentos válidos y sus relaciones de anidamiento ── */
  type F = { fragment: Fragment; order: number; s: number; e: number };
  const frags: F[] = [];
  d.fragments.forEach((fragment, order) => {
    const s = rowIdx.get(fragment.startRowId);
    const e = rowIdx.get(fragment.endRowId);
    if (s !== undefined && e !== undefined && e >= s) frags.push({ fragment, order, s, e });
  });
  const outerFirst = (a: F, b: F) => b.e - b.s - (a.e - a.s) || a.order - b.order;
  const innerFirst = (a: F, b: F) => outerFirst(b, a);

  const startsAt = new Map<number, F[]>();
  const endsAt = new Map<number, F[]>();
  const dividersAt = new Map<number, { f: F; operandId: string; guard: string }[]>();
  for (const f of frags) {
    (startsAt.get(f.s) ?? startsAt.set(f.s, []).get(f.s)!).push(f);
    (endsAt.get(f.e) ?? endsAt.set(f.e, []).get(f.e)!).push(f);
    f.fragment.operands.slice(1).forEach((o) => {
      const oi = rowIdx.get(o.startRowId);
      if (oi !== undefined && oi > f.s && oi <= f.e) {
        (dividersAt.get(oi) ?? dividersAt.set(oi, []).get(oi)!).push({ f, operandId: o.id, guard: o.guard });
      }
    });
  }
  startsAt.forEach((l) => l.sort(outerFirst));
  endsAt.forEach((l) => l.sort(innerFirst));

  /* ── altura de cada fila y posición vertical ── */
  const createAt = new Map<string, string>(); // participantId → rowId
  const destroyAt = new Map<string, string>();
  for (const r of d.rows) {
    if (r.type !== "message") continue;
    if (r.kind === "create" && r.to && !createAt.has(r.to)) createAt.set(r.to, r.id);
    if (r.kind === "destroy" && r.to && !destroyAt.has(r.to)) destroyAt.set(r.to, r.id);
  }

  const noteGeo = new Map<string, ReturnType<typeof noteGeometry>>();
  const rowHeight = (r: Row): number => {
    if (r.type === "note") {
      const g = noteGeometry(r, cxById, fallbackCx);
      noteGeo.set(r.id, g);
      return g.h + NOTE_GAP;
    }
    if (r.from && r.from === r.to) return ROW_SELF;
    if (r.kind === "create") return ROW_CREATE;
    return ROW_MSG;
  };

  const rows: RowLayout[] = [];
  const fragTop = new Map<string, number>();
  const fragBottom = new Map<string, number>();
  const dividerY = new Map<string, number>(); // operandId → y
  let cursor = HEAD_H + TOP_PAD;

  d.rows.forEach((row, index) => {
    const starting = startsAt.get(index) ?? [];
    starting.forEach((f, k) => fragTop.set(f.fragment.id, cursor + k * FRAG_TOP));
    cursor += starting.length * FRAG_TOP;

    for (const dv of dividersAt.get(index) ?? []) {
      cursor += DIV_GAP;
      dividerY.set(dv.operandId, cursor - DIV_GAP + 6);
    }

    const height = rowHeight(row);
    const top = cursor;
    rows.push({ row, index, top, height, y: top + height / 2 });
    cursor += height;

    (endsAt.get(index) ?? []).forEach((f, j) => fragBottom.set(f.fragment.id, cursor + (j + 1) * FRAG_BOTTOM - 4));
    cursor += (endsAt.get(index) ?? []).length * FRAG_BOTTOM;
  });

  const height = cursor + BOTTOM_PAD;
  const rowById = new Map(rows.map((r) => [r.row.id, r]));

  /* ── mensajes + activaciones (pila por participante) ── */
  type Open = { y: number; caller: string | null; depth: number; startRowId: string };
  const stacks: Record<string, Open[]> = {};
  const activations: ActivationLayout[] = [];
  const messages: MessageLayout[] = [];
  let actSeq = 0;
  const closeAct = (pid: string, o: Open, y2: number, endRowId: string | null) =>
    activations.push({
      id: `act${actSeq++}`,
      participantId: pid,
      cx: cxById[pid],
      y1: o.y,
      y2: Math.max(y2, o.y + 14),
      depth: o.depth,
      startRowId: o.startRowId,
      endRowId,
    });

  let num = 0;
  for (const rl of rows) {
    const m = rl.row;
    if (m.type !== "message") continue;
    const { y } = rl;
    const from = m.from;
    const to = m.to;
    const self = !!from && from === to;
    num += 1;

    const srcStack = from ? (stacks[from] ??= []) : [];
    let srcDepth = srcStack.length ? srcStack[srcStack.length - 1].depth : -1;

    // Retorno: cierra la activación del emisor que corresponde al receptor.
    if (m.kind === "return" && from && srcStack.length) {
      let i = -1;
      for (let k = srcStack.length - 1; k >= 0; k--) {
        if (srcStack[k].caller === to) {
          i = k;
          break;
        }
      }
      if (i < 0) i = srcStack.length - 1;
      const [open] = srcStack.splice(i, 1);
      srcDepth = open.depth;
      closeAct(from, open, y, m.id);
    }

    const dir: 1 | -1 = from && to && !self ? (cxById[to] >= cxById[from] ? 1 : -1) : 1;

    // Destino: destrucción cierra todo; activación nueva si procede.
    let tgtDepth = -1;
    if (to) {
      const tStack = (stacks[to] ??= []);
      if (m.kind === "destroy") {
        while (tStack.length) closeAct(to, tStack.pop()!, y, m.id);
      } else if (m.kind !== "return" && hasActivation(m)) {
        tgtDepth = tStack.length ? tStack[tStack.length - 1].depth + 1 : 0;
        tStack.push({ y, caller: from, depth: tgtDepth, startRowId: m.id });
      } else {
        tgtDepth = tStack.length ? tStack[tStack.length - 1].depth : -1;
      }
    }

    const edge = (cx: number, depth: number, side: 1 | -1) => cx + (depth >= 0 ? depth * ACT_STEP + side * 5 : 0);

    let x1: number;
    let x2: number;
    let loopOut = 0;
    if (self && from) {
      x1 = edge(cxById[from], srcDepth, 1);
      x2 = edge(cxById[from], tgtDepth, 1);
      loopOut = Math.max(x1, x2) + 34;
    } else if (m.kind === "found" && to) {
      x2 = edge(cxById[to], tgtDepth, -1);
      x1 = x2 - LOST_LEN;
    } else if (m.kind === "lost" && from) {
      x1 = edge(cxById[from], srcDepth, 1);
      x2 = x1 + LOST_LEN;
    } else {
      const fcx = cxById[from!];
      const tcx = cxById[to!];
      x1 = edge(fcx, srcDepth, dir);
      if (m.kind === "create") {
        const p = parts.find((q) => q.id === to)!;
        x2 = tcx - dir * headHalfWidth(p.kind);
      } else if (m.kind === "destroy") {
        x2 = tcx - dir * 8;
      } else {
        x2 = edge(tcx, tgtDepth, (-dir) as 1 | -1);
      }
    }

    messages.push({ row: m, index: rl.index, number: num, y, x1, x2, self, dir, loopOut });
  }

  const lastY = rows.length ? rows[rows.length - 1].y : HEAD_H + TOP_PAD;
  for (const [pid, st] of Object.entries(stacks)) {
    for (const o of st) closeAct(pid, o, lastY + 16, null);
  }

  /* ── cabeceras y líneas de vida ── */
  const participants: ParticipantLayout[] = parts.map((p, index) => {
    const createRow = createAt.has(p.id) ? rowById.get(createAt.get(p.id)!) : undefined;
    const destroyRow = destroyAt.has(p.id) ? rowById.get(destroyAt.get(p.id)!) : undefined;
    const top = createRow ? createRow.y - HEAD_H / 2 : 0;
    return {
      participant: p,
      index,
      cx: cxById[p.id],
      top,
      lineStart: top + HEAD_H,
      lineEnd: destroyRow ? destroyRow.y : height - 24,
      createRowId: createRow?.row.id,
      destroyRowId: destroyRow?.row.id,
      headHalf: headHalfWidth(p.kind),
    };
  });

  /* ── notas ── */
  const notes: NoteLayout[] = [];
  for (const rl of rows) {
    if (rl.row.type !== "note") continue;
    const g = noteGeo.get(rl.row.id)!;
    notes.push({ row: rl.row, x: g.x, y: rl.y - g.h / 2, w: g.w, h: g.h, lines: g.lines });
  }

  /* ── marcos de fragmento ── */
  // nivel de anidamiento (hoja = 0)
  const level = new Map<string, number>();
  const byInner = [...frags].sort(innerFirst);
  byInner.forEach((f, i) => {
    let l = 0;
    for (let k = 0; k < i; k++) {
      const g = byInner[k];
      if (g.s >= f.s && g.e <= f.e) l = Math.max(l, (level.get(g.fragment.id) ?? 0) + 1);
    }
    level.set(f.fragment.id, l);
  });

  const msgByRow = new Map(messages.map((m) => [m.row.id, m]));
  const noteByRow = new Map(notes.map((n) => [n.row.id, n]));
  const fragments: FragmentLayout[] = frags.map((f) => {
    const xs: number[] = [];
    for (let i = f.s; i <= f.e; i++) {
      const r = d.rows[i];
      const m = msgByRow.get(r.id);
      if (m) {
        xs.push(m.x1, m.x2);
        if (m.row.from) xs.push(cxById[m.row.from]);
        if (m.row.to) xs.push(cxById[m.row.to]);
        if (m.self) xs.push(m.loopOut + 40);
      }
      const n = noteByRow.get(r.id);
      if (n) xs.push(n.x, n.x + n.w);
    }
    for (const id of f.fragment.coverIds ?? []) if (cxById[id] !== undefined) xs.push(cxById[id]);
    if (!xs.length) xs.push(fallbackCx);

    const lv = level.get(f.fragment.id) ?? 0;
    const pad = 22 + 12 * lv;
    const x = Math.min(...xs) - pad;
    const w = Math.max(...xs) + pad - x;
    const y = fragTop.get(f.fragment.id) ?? 0;
    const bottom = fragBottom.get(f.fragment.id) ?? y + 40;
    return {
      fragment: f.fragment,
      x,
      y,
      w: Math.max(w, 150),
      h: bottom - y,
      level: lv,
      firstGuard: f.fragment.operands[0]?.guard ?? "",
      dividers: f.fragment.operands.slice(1).flatMap((o) => {
        const dy = dividerY.get(o.id);
        return dy === undefined ? [] : [{ operandId: o.id, y: dy, guard: o.guard }];
      }),
    };
  });

  /* ── límites ── */
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of participants) {
    minX = Math.min(minX, p.cx - HEAD_W / 2);
    maxX = Math.max(maxX, p.cx + HEAD_W / 2);
  }
  for (const f of fragments) {
    minX = Math.min(minX, f.x);
    maxX = Math.max(maxX, f.x + f.w);
  }
  for (const n of notes) {
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x + n.w);
  }
  for (const m of messages) {
    minX = Math.min(minX, m.x1, m.x2);
    maxX = Math.max(maxX, m.x1, m.x2, m.self ? m.loopOut + 160 : -Infinity);
  }
  if (!isFinite(minX)) {
    minX = 0;
    maxX = 2 * MARGIN_X;
  }

  return {
    participants,
    rows,
    messages,
    notes,
    activations,
    fragments,
    height,
    bounds: { minX, minY: 0, maxX, maxY: height },
    cxById,
  };
}
