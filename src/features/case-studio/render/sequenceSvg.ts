import type { FragmentOp, MessageKind, Participant, ParticipantKind, SeqItem, SequenceDiagram } from '../types';
import { escapeXml as x, wrap } from '../../use-case-editor/export/text';

const INK = '#1f2937';
const MARGIN = 40;
const CHAR = 6.6;
const tw = (s: string) => s.length * CHAR;

const ICON_KINDS: ParticipantKind[] = ['boundary', 'control', 'entity'];
const headHeight = (k: ParticipantKind) => (k === 'actor' ? 76 : ICON_KINDS.includes(k) ? 62 : 42);
const MAX_HEAD = 76;

export interface HeadOp { p: Participant; x: number; y: number; w: number; h: number; end: number | null }
export interface MsgOp {
  id: string; kind: MessageKind; y: number; x1: number; x2: number; self: boolean; text: string; doc: string;
  from: number; to: number;
}
export interface NoteOp { id: string; x: number; y: number; w: number; h: number; lines: string[] }
export interface FragOp {
  id: string; op: FragmentOp; x1: number; x2: number; y1: number; y2: number;
  operands: { id: string; guard: string; y: number }[];
}
export interface Activation { x: number; y1: number; y2: number }
export interface SeqLayout {
  width: number; height: number; heads: HeadOp[]; msgs: MsgOp[]; notes: NoteOp[]; frags: FragOp[]; acts: Activation[];
  bottom: number;
}

export interface SequenceOptions { numbering?: boolean }

export function layoutSequence(seq: SequenceDiagram, options: SequenceOptions = {}): SeqLayout {
  const numbering = options.numbering ?? true;
  const ps = seq.participants;
  const n = ps.length;
  if (!n) return { width: 420, height: 220, heads: [], msgs: [], notes: [], frags: [], acts: [], bottom: 180 };
  const index = new Map(ps.map((p, i) => [p.id, i]));

  // Numeración y texto de cada mensaje
  const texts = new Map<string, string>();
  let counter = 0;
  const label = (m: Extract<SeqItem, { type: 'message' }>) => {
    const base = m.kind === 'create' ? `«create» ${m.label}`.trim() : m.kind === 'destroy' ? `«destroy» ${m.label}`.trim() : m.label;
    if (m.kind === 'return' || !numbering) return base;
    counter += 1;
    return `${counter}: ${base}`;
  };
  const prepare = (items: SeqItem[]) => items.forEach((it) => {
    if (it.type === 'message') texts.set(it.id, label(it));
    else if (it.type === 'fragment') it.operands.forEach((o) => prepare(o.items));
  });
  prepare(seq.items);

  // Anchos de cabecera y separación entre líneas de vida
  const hw = ps.map((p) => Math.max(ICON_KINDS.includes(p.kind) || p.kind === 'actor' ? 90 : 120, tw(p.name) + 26));
  const gap = Array.from({ length: Math.max(n - 1, 0) }, (_, i) => Math.max(200, (hw[i] + hw[i + 1]) / 2 + 40));
  const widen = (items: SeqItem[]) => items.forEach((it) => {
    if (it.type === 'message') {
      const a = index.get(it.from)!;
      const b = index.get(it.to)!;
      const need = tw(texts.get(it.id) ?? '') + 70;
      if (a === b) { if (a < n - 1) gap[a] = Math.max(gap[a], need + hw[a + 1] / 2); }
      else {
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        for (let g = lo; g < hi; g++) gap[g] = Math.max(gap[g], need / (hi - lo));
      }
    } else if (it.type === 'fragment') it.operands.forEach((o) => widen(o.items));
  });
  widen(seq.items);

  const xs: number[] = [MARGIN + hw[0] / 2];
  for (let i = 1; i < n; i++) xs.push(xs[i - 1] + gap[i - 1]);

  // Pasada vertical
  const msgs: MsgOp[] = [];
  const notes: NoteOp[] = [];
  const frags: FragOp[] = [];
  const createdY = new Map<number, number>();
  const destroyedY = new Map<number, number>();
  let cursor = MARGIN + MAX_HEAD + 8;
  let maxX = xs[n - 1] + hw[n - 1] / 2;

  type Span = { min: number; max: number; levels: number } | null;
  const merge = (a: Span, b: Span): Span =>
    !a ? b : !b ? a : { min: Math.min(a.min, b.min), max: Math.max(a.max, b.max), levels: Math.max(a.levels, b.levels) };

  const place = (items: SeqItem[]): Span => {
    let span: Span = null;
    for (const it of items) {
      if (it.type === 'message') {
        const a = index.get(it.from)!;
        const b = index.get(it.to)!;
        const y = cursor + 30;
        const self = a === b;
        const dir = b > a ? 1 : -1;
        const headEdge = ICON_KINDS.includes(ps[b].kind) || ps[b].kind === 'actor' ? 16 : hw[b] / 2;
        const x1 = xs[a] + (self ? 5 : 5 * dir);
        const x2 = self ? xs[a] + 5 : it.kind === 'create' ? xs[b] - dir * headEdge : xs[b] - 5 * dir;
        msgs.push({ id: it.id, kind: it.kind, y, x1, x2, self, text: texts.get(it.id) ?? '', doc: it.doc, from: a, to: b });
        if (it.kind === 'create' && !createdY.has(b)) createdY.set(b, y);
        if (it.kind === 'destroy' && !destroyedY.has(b)) destroyedY.set(b, y);
        if (self) maxX = Math.max(maxX, xs[a] + 40 + tw(texts.get(it.id) ?? '') + 20);
        cursor += self ? 56 : 42;
        span = merge(span, { min: Math.min(a, b), max: Math.max(a, b), levels: 0 });
      } else if (it.type === 'note') {
        const i = index.get(it.over)!;
        const lines = wrap(it.text, 32);
        const w = 210;
        const h = lines.length * 15 + 14;
        notes.push({ id: it.id, x: Math.max(10, xs[i] - w / 2), y: cursor + 6, w, h, lines });
        cursor += h + 16;
        span = merge(span, { min: i, max: i, levels: 0 });
      } else {
        cursor += 8;
        const y1 = cursor;
        cursor += 6;
        let inner: Span = null;
        const operands: FragOp['operands'] = [];
        it.operands.forEach((o) => {
          operands.push({ id: o.id, guard: o.guard, y: cursor });
          cursor += 26;
          inner = merge(inner, place(o.items));
          cursor += 10;
        });
        const own: NonNullable<Span> = inner ?? { min: 0, max: n - 1, levels: 0 };
        const levels = own.levels + 1;
        const x1 = xs[own.min] - 30 - (levels - 1) * 12;
        const x2 = xs[own.max] + 30 + (levels - 1) * 12;
        frags.push({ id: it.id, op: it.op, x1, x2, y1, y2: cursor, operands });
        maxX = Math.max(maxX, x2);
        cursor += 14;
        span = merge(span, { min: own.min, max: own.max, levels });
      }
    }
    return span;
  };
  place(seq.items);
  const bottom = cursor + 20;

  // Cabeceras (las de objetos creados bajan hasta el mensaje «create»)
  const heads: HeadOp[] = ps.map((p, i) => {
    const h = headHeight(p.kind);
    const created = createdY.get(i);
    return { p, x: xs[i], y: created !== undefined ? created - h / 2 : MARGIN, w: hw[i], h, end: destroyedY.get(i) ?? null };
  });
  notes.forEach((nt) => { maxX = Math.max(maxX, nt.x + nt.w); });

  // Barras de activación: cada mensaje síncrono se cierra con su retorno
  const acts: Activation[] = [];
  const open: { lane: number; caller: number; y: number; depth: number }[] = [];
  for (const m of msgs) {
    if (m.kind === 'sync') {
      open.push({ lane: m.to, caller: m.from, y: m.y - 6, depth: open.filter((o) => o.lane === m.to).length });
    } else if (m.kind === 'return') {
      for (let i = open.length - 1; i >= 0; i--) {
        if (open[i].lane === m.from && open[i].caller === m.to) {
          const o = open.splice(i, 1)[0];
          acts.push({ x: xs[o.lane] - 5 + o.depth * 5, y1: o.y, y2: m.y });
          break;
        }
      }
    }
  }
  open.forEach((o) => acts.push({ x: xs[o.lane] - 5 + o.depth * 5, y1: o.y, y2: o.y + 30 }));

  return { width: Math.ceil(maxX + MARGIN), height: Math.ceil(bottom + MARGIN), heads, msgs, notes, frags, acts, bottom };
}

/* ───────── Dibujo ───────── */
const HALO = 'stroke="#fff" stroke-width="3" paint-order="stroke"';

function headSvg(h: HeadOp): string {
  const { p, x: cx, y, w } = h;
  const name = (ty: number) => `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="12" font-weight="bold">${x(p.name)}</text>`;
  const stroke = `stroke="${INK}" stroke-width="1.6"`;
  let body = '';
  switch (p.kind) {
    case 'actor':
      body = `<circle cx="${cx}" cy="${y + 10}" r="9" ${stroke} fill="#fef3c7"/><path d="M${cx} ${y + 19}V${y + 42}M${cx - 14} ${y + 27}H${cx + 14}M${cx} ${y + 42}L${cx - 12} ${y + 60}M${cx} ${y + 42}L${cx + 12} ${y + 60}" ${stroke} fill="none"/>` + name(y + 73);
      break;
    case 'boundary':
      body = `<circle cx="${cx + 6}" cy="${y + 15}" r="11" ${stroke} fill="#dbeafe"/><path d="M${cx - 12} ${y + 3}V${y + 27}M${cx - 12} ${y + 15}H${cx - 5}" ${stroke} fill="none"/>` + name(y + 52);
      break;
    case 'control':
      body = `<circle cx="${cx}" cy="${y + 17}" r="11" ${stroke} fill="#dcfce7"/><path d="M${cx - 3} ${y + 3}L${cx + 3} ${y + 6}L${cx - 3} ${y + 9}" ${stroke} fill="none"/>` + name(y + 54);
      break;
    case 'entity':
      body = `<circle cx="${cx}" cy="${y + 14}" r="11" ${stroke} fill="#fef9c3"/><path d="M${cx - 11} ${y + 28}H${cx + 11}" ${stroke} fill="none"/>` + name(y + 52);
      break;
    default: {
      const label = p.kind === 'object' ? [] : [`«${p.kind === 'repository' ? 'repository' : 'external'}»`];
      body = `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h.h}" fill="${p.kind === 'repository' ? '#ede9fe' : '#f3f4f6'}" stroke="${INK}" stroke-width="1.5"/>` +
        (label.length ? `<text x="${cx}" y="${y + 15}" text-anchor="middle" font-size="10">${label[0]}</text>${name(y + 31)}` : name(y + 25));
    }
  }
  return `<g data-sel="${x(p.id)}">${body}</g>`;
}

function arrow(kind: MessageKind, x2: number, y: number, dir: number): string {
  const tip = `${x2},${y}`;
  const back = x2 - 11 * dir;
  return kind === 'sync' || kind === 'destroy'
    ? `<polygon points="${tip} ${back},${y - 5} ${back},${y + 5}" fill="${INK}"/>`
    : `<polyline points="${back},${y - 5} ${tip} ${back},${y + 5}" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
}

export function sequenceToSvg(seq: SequenceDiagram, options: SequenceOptions = {}): { svg: string; width: number; height: number } {
  const L = layoutSequence(seq, options);
  let out = '';
  if (!L.heads.length) out += `<text x="${L.width / 2}" y="${L.height / 2}" text-anchor="middle" fill="#6b7280">Sin participantes</text>`;

  for (const h of L.heads) {
    const y1 = h.y + h.h;
    const y2 = h.end ?? L.bottom;
    out += `<line x1="${h.x}" y1="${y1}" x2="${h.x}" y2="${y2}" stroke="#6b7280" stroke-dasharray="6 5"/>`;
    if (h.end !== null) out += `<path d="M${h.x - 8} ${y2 - 8}L${h.x + 8} ${y2 + 8}M${h.x + 8} ${y2 - 8}L${h.x - 8} ${y2 + 8}" stroke="${INK}" stroke-width="2"/>`;
  }

  for (const a of L.acts) out += `<rect x="${a.x}" y="${a.y1}" width="10" height="${Math.max(a.y2 - a.y1, 8)}" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;

  for (const f of L.frags) {
    out += `<g data-sel="${x(f.id)}"><rect x="${f.x1}" y="${f.y1}" width="${f.x2 - f.x1}" height="${f.y2 - f.y1}" fill="none" stroke="${INK}" stroke-width="1.3"/>` +
      `<path d="M${f.x1} ${f.y1}H${f.x1 + 14 + f.op.length * 8}V${f.y1 + 13}L${f.x1 + 6 + f.op.length * 8} ${f.y1 + 20}H${f.x1}Z" fill="#e5e7eb" stroke="${INK}"/>` +
      `<text x="${f.x1 + 6}" y="${f.y1 + 15}" font-size="11" font-weight="bold">${f.op}</text>`;
    f.operands.forEach((o, i) => {
      if (i > 0) out += `<line x1="${f.x1}" y1="${o.y}" x2="${f.x2}" y2="${o.y}" stroke="${INK}" stroke-dasharray="7 4"/>`;
      if (o.guard) out += `<text x="${f.x1 + (i === 0 ? 24 + f.op.length * 8 : 8)}" y="${o.y + (i === 0 ? 15 : 17)}" font-size="11" ${HALO}>[${x(o.guard)}]</text>`;
    });
    out += '</g>';
  }

  for (const m of L.msgs) {
    const dashed = m.kind === 'return' || m.kind === 'create';
    const dir = m.self ? 1 : m.x2 > m.x1 ? 1 : -1;
    let g = '';
    if (m.self) {
      g = `<path d="M${m.x1} ${m.y}H${m.x1 + 34}V${m.y + 20}H${m.x1}" fill="none" stroke="${INK}" stroke-width="1.4"/>${arrow(m.kind, m.x1, m.y + 20, -1)}` +
        `<text x="${m.x1 + 40}" y="${m.y + 4}" font-size="12" ${HALO}>${x(m.text)}</text>`;
    } else {
      g = `<line x1="${m.x1}" y1="${m.y}" x2="${m.x2 - 11 * dir * (dashed ? 0 : 1)}" y2="${m.y}" stroke="${INK}" stroke-width="1.4"${dashed ? ' stroke-dasharray="6 4"' : ''}/>` +
        arrow(m.kind, m.x2, m.y, dir) +
        `<text x="${(m.x1 + m.x2) / 2}" y="${m.y - 7}" text-anchor="middle" font-size="12" ${HALO}>${x(m.text)}</text>`;
    }
    const title = m.doc ? `<title>${x(m.doc)}</title>` : '';
    const hitX1 = Math.min(m.x1, m.x2);
    const hitW = Math.max(Math.abs(m.x2 - m.x1), 40);
    out += `<g data-sel="${x(m.id)}">${title}<rect x="${hitX1}" y="${m.y - 22}" width="${hitW}" height="${m.self ? 46 : 30}" fill="transparent"/>${g}</g>`;
  }

  for (const nt of L.notes) {
    out += `<g data-sel="${x(nt.id)}"><path d="M${nt.x} ${nt.y}H${nt.x + nt.w - 12}L${nt.x + nt.w} ${nt.y + 12}V${nt.y + nt.h}H${nt.x}Z" fill="#fefce8" stroke="${INK}"/>` +
      `<path d="M${nt.x + nt.w - 12} ${nt.y}V${nt.y + 12}H${nt.x + nt.w}" fill="none" stroke="${INK}"/>` +
      nt.lines.map((l, i) => `<text x="${nt.x + 8}" y="${nt.y + 18 + i * 15}" font-size="11">${x(l)}</text>`).join('') + '</g>';
  }

  out += L.heads.map(headSvg).join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}" font-family="Arial, sans-serif" fill="${INK}">` +
    `<title>${x(seq.name)}</title><rect width="${L.width}" height="${L.height}" fill="#fff"/>${out}</svg>`;
  return { svg, width: L.width, height: L.height };
}
