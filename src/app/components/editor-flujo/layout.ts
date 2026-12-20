// components/editor-flujo/layout.ts
// Convierte un árbol de instrucciones en nodos + flechas con posiciones calculadas.

import type { Edge, Node } from '@xyflow/react';
import { edgeBase } from './templates';
import type { FuncDef, Line, Stmt } from './codegen';

// Forma con la que se dibujan las salidas (printf, println, cout…) al convertir código:
//   'documento' = hoja con la base ondulada   |   'salida' = paralelogramo
const OUTPUT_NODE: 'documento' | 'salida' = 'documento';

const GAP = 56;
const H_DEC = 112;
const W_DEC = 192;

const W: Record<Line['kind'], number> = { process: 176, assign: 224, read: 260, output: 240, comment: 260 };
const H: Record<Line['kind'], number> = { process: 72, assign: 76, read: 104, output: 116, comment: 70 };
const TYPE: Record<Line['kind'], string> = { process: 'process', assign: 'variable', read: 'entrada', output: OUTPUT_NODE, comment: 'comentario' };

// Llamada a función propia = "proceso predefinido" (rectángulo con barras laterales)
const wLine = (s: Line) => (s.call ? 224 : W[s.kind]);
const hLine = (s: Line) =>
  s.kind === 'comment'
    ? 48 + 16 * Math.min(12, Math.max(2, s.raw.split('\n').length))
    : s.call ? 76 : H[s.kind];
const typeLine = (s: Line) => (s.call ? 'call' : TYPE[s.kind]);
const W_RET = 150;
const H_RET = 48;
const W_FUNC = 330;

const swW = (n: number) => Math.max(224, (n + 1) * 60);
const swH = (n: number) => 124 + 34 * n;
const blank = (): Stmt => ({ t: 'line', kind: 'process', raw: '' });
const fixDo = (b: Stmt[]): Stmt[] => (b.length && b[0].t === 'line' ? b : [blank(), ...b]);

interface Ext { l: number; r: number }
interface Exit { id: string; handle: string; label?: string; chX?: number }
interface Res { pending: Exit[]; y: number; entry?: string }

/* ───────────── Medidas (cuánto ocupa cada instrucción a izquierda/derecha del centro) ───────────── */

const elseOff = (a: Ext, b: Ext) => Math.max(a.r + b.l + 40, W_DEC / 2 + 20 + b.l);

function measureSeq(ss: Stmt[]): Ext {
  let l = 0;
  let r = 0;
  for (const s of ss) {
    const e = measure(s);
    l = Math.max(l, e.l);
    r = Math.max(r, e.r);
  }
  return { l, r };
}

function switchCols(s: Extract<Stmt, { t: 'switch' }>) {
  const cols = [...s.cases.map((c) => c.body), ...(s.def ? [s.def] : [])];
  const ws = cols.map((b) => {
    const e = measureSeq(b);
    return 2 * Math.max(e.l, e.r, 100);
  });
  const total = ws.reduce((a, x) => a + x, 0) + 40 * Math.max(0, cols.length - 1);
  return { cols, ws, total };
}

function measure(s: Stmt): Ext {
  switch (s.t) {
    case 'line':
      return { l: wLine(s) / 2, r: wLine(s) / 2 };
    case 'return':
      return { l: W_RET / 2, r: W_RET / 2 };
    case 'if': {
      const a = measureSeq(s.then);
      const l = Math.max(W_DEC / 2, a.l);
      if (!s.else.length) return { l, r: Math.max(W_DEC / 2, a.r) };
      const b = measureSeq(s.else);
      return { l, r: elseOff(a, b) + b.r };
    }
    case 'while':
    case 'for': {
      const b = measureSeq(s.body.length || s.t === 'for' ? s.body : [blank()]);
      return { l: Math.max(W_DEC / 2, b.l, 100) + 60, r: Math.max(W_DEC / 2, b.r, 100) + 50 };
    }
    case 'dowhile': {
      const b = measureSeq(fixDo(s.body));
      return { l: Math.max(W_DEC / 2, b.l) + 60, r: Math.max(W_DEC / 2, b.r) + 50 };
    }
    case 'switch': {
      const { total } = switchCols(s);
      const half = Math.max(total / 2, swW(s.cases.length) / 2);
      return { l: half, r: half };
    }
  }
}

/* ───────────── Constructor ───────────── */

class Builder {
  nodes: Node[] = [];
  edges: Edge[] = [];
  n = 0;
  k = 0;

  add(type: string, cx: number, y: number, w: number, data: Record<string, unknown>) {
    const id = `g${this.n++}`;
    this.nodes.push({ id, type, position: { x: Math.round(cx - w / 2), y: Math.round(y) }, data });
    return id;
  }

  link(from: Exit[], to: string, th = 't', data?: Record<string, unknown>) {
    for (const f of from) {
      const d = { ...(f.chX !== undefined ? { chX: f.chX } : {}), ...(data ?? {}) };
      this.edges.push({
        id: `ge${this.k++}`,
        source: f.id,
        target: to,
        sourceHandle: f.handle,
        targetHandle: th,
        label: f.label,
        ...edgeBase,
        ...(Object.keys(d).length ? { data: d } : {}),
      } as Edge);
    }
  }
}

function lineData(s: Line): Record<string, unknown> {
  switch (s.kind) {
    case 'read': return { mode: 'teclado', vtype: s.vtype ?? 'int', name: s.name ?? 'x' };
    case 'assign': return { vtype: s.vtype ?? 'int', name: s.name ?? 'x', value: s.value ?? '' };
    case 'output': return { label: s.raw, fmt: s.fmt ?? 'd', nl: s.nl !== false };
    case 'comment': return { label: s.raw, style: s.cstyle ?? 'block' };
    default: return { label: s.raw, ...(s.tag ? { tag: s.tag } : {}) };
  }
}

function emitSeq(b: Builder, ss: Stmt[], cx: number, y: number, pending: Exit[]): Res {
  let entry: string | undefined;
  for (const s of ss) {
    const r = emit(b, s, cx, y, pending);
    if (!entry) entry = r.entry;
    pending = r.pending;
    y = r.y;
  }
  return { pending, y, entry };
}

function emit(b: Builder, s: Stmt, cx: number, y: number, pending: Exit[]): Res {
  switch (s.t) {
    case 'line': {
      const id = b.add(typeLine(s), cx, y, wLine(s), lineData(s));
      b.link(pending, id);
      return { pending: [{ id, handle: 'b' }], y: y + hLine(s) + GAP, entry: id };
    }

    case 'return': {
      // termina esta rama: no queda ninguna salida pendiente
      const id = b.add('retorno', cx, y, W_RET, { label: s.value });
      b.link(pending, id);
      return { pending: [], y: y + H_RET + GAP, entry: id };
    }

    case 'if': {
      const a = measureSeq(s.then);
      const e = measureSeq(s.else);
      const d = b.add('decision', cx, y, W_DEC, { label: s.cond });
      b.link(pending, d);
      const y0 = y + H_DEC + 44;

      const yesExit: Exit = { id: d, handle: 'yes', label: 'Sí' };
      const thenR: Res = s.then.length ? emitSeq(b, s.then, cx, y0, [yesExit]) : { pending: [yesExit], y: y0 };

      let elseR: Res;
      if (s.else.length) {
        elseR = emitSeq(b, s.else, cx + elseOff(a, e), y0, [{ id: d, handle: 'no', label: 'No' }]);
      } else {
        elseR = {
          pending: [{ id: d, handle: 'no', label: 'No', chX: cx + Math.max(W_DEC / 2, a.r) + 30 }],
          y: y0,
        };
      }
      return { pending: [...thenR.pending, ...elseR.pending], y: Math.max(thenR.y, elseR.y), entry: d };
    }

    case 'while': {
      const body = s.body.length ? s.body : [blank()];
      const be = measureSeq(body);
      const d = b.add('decision', cx, y, W_DEC, { label: s.cond });
      b.link(pending, d);
      const r = emitSeq(b, body, cx, y + H_DEC + GAP, [{ id: d, handle: 'yes', label: 'Sí' }]);
      b.link(r.pending, d, 'l', { chX: cx - Math.max(W_DEC / 2, be.l) - 45 });
      return {
        pending: [{ id: d, handle: 'no', label: 'No', chX: cx + Math.max(W_DEC / 2, be.r) + 30 }],
        y: r.y,
        entry: d,
      };
    }

    case 'for': {
      let pend = pending;
      let entry: string | undefined;
      let yy = y;
      if (s.init) {
        const id = b.add('process', cx, yy, W.process, { label: s.init, tag: 'init' });
        b.link(pend, id);
        pend = [{ id, handle: 'b' }];
        entry = id;
        yy += H.process + GAP;
      }
      const body = s.body.length || s.update ? s.body : [blank()];
      const be = measureSeq(body);
      const d = b.add('decision', cx, yy, W_DEC, { label: s.cond || 'true' });
      b.link(pend, d);
      entry = entry ?? d;
      const r = emitSeq(b, body, cx, yy + H_DEC + GAP, [{ id: d, handle: 'yes', label: 'Sí' }]);
      let back = r.pending;
      let y2 = r.y;
      if (s.update) {
        const u = b.add('process', cx, y2, W.process, { label: s.update, tag: 'update' });
        b.link(back, u);
        back = [{ id: u, handle: 'b' }];
        y2 += H.process + GAP;
      }
      b.link(back, d, 'l', { chX: cx - Math.max(W_DEC / 2, be.l) - 45 });
      return {
        pending: [{ id: d, handle: 'no', label: 'No', chX: cx + Math.max(W_DEC / 2, be.r) + 30 }],
        y: y2,
        entry,
      };
    }

    case 'dowhile': {
      const body = fixDo(s.body);
      const be = measureSeq(body);
      const r = emitSeq(b, body, cx, y, pending);
      const d = b.add('decision', cx, r.y, W_DEC, { label: s.cond });
      b.link(r.pending, d);
      b.link([{ id: d, handle: 'yes', label: 'Sí' }], r.entry!, 'l', { chX: cx - Math.max(W_DEC / 2, be.l) - 45 });
      return {
        pending: [{ id: d, handle: 'no', label: 'No', chX: cx + Math.max(W_DEC / 2, be.r) + 30 }],
        y: r.y + H_DEC + GAP,
        entry: r.entry,
      };
    }

    case 'switch': {
      const n = s.cases.length;
      const { cols, ws, total } = switchCols(s);
      const sw = b.add('switch', cx, y, swW(n), { label: s.expr, cases: s.cases.map((c) => c.label) });
      b.link(pending, sw);
      const y0 = y + swH(n) + GAP;

      let x = cx - total / 2;
      let yMax = y0;
      const pend: Exit[] = [];
      cols.forEach((body, i) => {
        const ccx = x + ws[i] / 2;
        x += ws[i] + 40;
        const handle = i < n ? `case-${i}` : 'default';
        const r: Res = body.length ? emitSeq(b, body, ccx, y0, [{ id: sw, handle }]) : { pending: [{ id: sw, handle }], y: y0 };
        pend.push(...r.pending);
        yMax = Math.max(yMax, r.y);
      });
      return { pending: pend, y: yMax, entry: sw };
    }
  }
}

/* ───────────── API ───────────── */

// Dibuja main y, al costado, cada función como su propio diagrama
export function programToGraph(main: Stmt[], functions: FuncDef[] = []): { nodes: Node[]; edges: Edge[] } {
  const b = new Builder();

  // main
  const s = b.add('start', 0, 0, 110, {});
  const r = emitSeq(b, main, 0, 90, [{ id: s, handle: 'b' }]);
  if (r.pending.length) {
    const e = b.add('end', 0, r.y, 110, {});
    b.link(r.pending, e);
  }
  let cursor = measureSeq(main).r + 160;

  // funciones, una al lado de otra
  for (const f of functions) {
    const ext = measureSeq(f.body);
    const cx = cursor + Math.max(ext.l, W_FUNC / 2);
    const fn = b.add('funcion', cx, 0, W_FUNC, { ret: f.ret, name: f.name, params: f.params });
    const fr = emitSeq(b, f.body, cx, 100, [{ id: fn, handle: 'b' }]);
    if (fr.pending.length) {
      const e = b.add('end', cx, fr.y, 110, {});
      b.link(fr.pending, e);
    }
    cursor = cx + Math.max(ext.r, W_FUNC / 2) + 160;
  }
  return { nodes: b.nodes, edges: b.edges };
}

export function stmtsToGraph(stmts: Stmt[]) {
  return programToGraph(stmts, []);
}