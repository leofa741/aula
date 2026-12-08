import type { Attribute, ClassDiagram, ClassElement, ClassRelation, Method } from '../types';
import { escapeXml as x } from '../../use-case-editor/export/text';

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; width: number; height: number }

const INK = '#1f2937';
const CHAR = 6.7;
const LINE = 16;
const MAX_CHARS = 58;

const fit = (s: string) => (s.length > MAX_CHARS ? `${s.slice(0, MAX_CHARS - 1)}…` : s);

export const attributeText = (a: Attribute) =>
  fit(`${a.visibility} ${a.name || '?'}: ${a.type || 'any'}${a.defaultValue ? ` = ${a.defaultValue}` : ''}${a.isReadOnly ? ' {readOnly}' : ''}`);

export const methodText = (m: Method) =>
  fit(`${m.visibility} ${m.name || '?'}(${m.params.map((p) => `${p.name}: ${p.type}`).join(', ')}): ${m.returnType || 'void'}`);

const literals = (c: ClassElement) => c.literals.split('\n').map((l) => l.trim()).filter(Boolean);

function headerLines(c: ClassElement): string[] {
  const out: string[] = [];
  if (c.kind === 'interface') out.push('«interface»');
  if (c.kind === 'enum') out.push('«enumeration»');
  if (c.stereotype.trim()) out.push(`«${c.stereotype.trim()}»`);
  out.push(c.name || '?');
  return out;
}

const showAttributes = (c: ClassElement) => c.kind !== 'interface' || c.attributes.length > 0;
const showMethods = (c: ClassElement) => c.kind !== 'enum';

function rows(c: ClassElement) {
  const attrs = c.kind === 'enum' ? literals(c) : c.attributes.map(attributeText);
  return { attrs, methods: c.methods.map(methodText) };
}

export function classSize(c: ClassElement): { width: number; height: number } {
  const { attrs, methods } = rows(c);
  const head = headerLines(c);
  const longest = Math.max(...head.map((l) => l.length * 1.15), ...attrs.map((l) => l.length), ...methods.map((l) => l.length), 14);
  const width = Math.round(Math.max(150, longest * CHAR + 24) / 10) * 10;
  const headH = head.length * 17 + 10;
  const comp = (n: number) => Math.max(n, 1) * LINE + 8;
  const height = headH + (showAttributes(c) ? comp(attrs.length) : 0) + (showMethods(c) ? comp(methods.length) : 0);
  return { width, height };
}

export const boxOf = (c: ClassElement): Box => ({ ...c.position, ...classSize(c) });

const FILL: Record<string, string> = {
  boundary: '#dbeafe', control: '#dcfce7', entity: '#fef9c3', repository: '#ede9fe', service: '#ffedd5',
};

/** Figura de una clase en coordenadas locales (0,0 = esquina superior izquierda). */
export function classBoxSvg(c: ClassElement, selected = false): string {
  const { width: w, height: h } = classSize(c);
  const { attrs, methods } = rows(c);
  const head = headerLines(c);
  const headH = head.length * 17 + 10;
  const fill = FILL[c.stereotype.trim().toLowerCase()] ?? (c.kind === 'interface' ? '#f0fdfa' : '#fffbeb');
  const stroke = selected ? '#2563eb' : INK;
  let out = `<rect width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${selected ? 2.5 : 1.5}"/>`;

  head.forEach((l, i) => {
    const isName = i === head.length - 1;
    out += `<text x="${w / 2}" y="${18 + i * 17}" text-anchor="middle" ${isName ? 'font-weight="bold" font-size="13"' : 'font-size="11"'}` +
      `${isName && c.kind === 'abstract' ? ' font-style="italic"' : ''}>${x(l)}</text>`;
  });

  let y = headH;
  const compartment = (list: string[], source: (Attribute | Method)[] | null) => {
    out += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${stroke}"/>`;
    list.forEach((l, i) => {
      const item = source?.[i];
      const deco = item && 'isStatic' in item && item.isStatic ? ' text-decoration="underline"' : '';
      const italic = item && 'isAbstract' in item && item.isAbstract ? ' font-style="italic"' : '';
      out += `<text x="8" y="${y + 17 + i * LINE - 3}" font-size="12"${deco}${italic}>${x(l)}</text>`;
    });
    y += Math.max(list.length, 1) * LINE + 8;
  };
  if (showAttributes(c)) compartment(attrs, c.kind === 'enum' ? null : c.attributes);
  if (showMethods(c)) compartment(methods, c.methods);
  return out;
}

/* ───────── Relaciones ───────── */
export interface RelShape {
  id: string;
  kind: ClassRelation['kind'];
  /** Extremos sobre el borde de las clases */
  a: Point;
  b: Point;
  label: string;
  directed: boolean;
  sourceMultiplicity: string;
  targetMultiplicity: string;
  sourceRole: string;
  targetRole: string;
}

export function rectBorder(box: Box, toward: Point): Point {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const s = Math.min(box.width / 2 / Math.abs(dx || 1e-9), box.height / 2 / Math.abs(dy || 1e-9));
  return { x: cx + dx * s, y: cy + dy * s };
}

export function relationShapes(diagram: ClassDiagram): RelShape[] {
  const boxes = new Map(diagram.classes.map((c) => [c.id, boxOf(c)]));
  const groups = new Map<string, string[]>();
  const key = (r: ClassRelation) => [r.source, r.target].sort().join('|');
  diagram.relations.forEach((r) => groups.set(key(r), [...(groups.get(key(r)) ?? []), r.id]));

  const shapes: RelShape[] = [];
  for (const r of diagram.relations) {
    const sb = boxes.get(r.source);
    const tb = boxes.get(r.target);
    if (!sb || !tb) continue;
    const group = groups.get(key(r))!;
    const offset = (group.indexOf(r.id) - (group.length - 1) / 2) * 26;
    const [first, second] = [r.source, r.target].sort();
    const f = boxes.get(first)!;
    const s = boxes.get(second)!;
    const dx = s.x + s.width / 2 - (f.x + f.width / 2);
    const dy = s.y + s.height / 2 - (f.y + f.height / 2);
    const len = Math.hypot(dx, dy) || 1;
    const shift = { x: (-dy / len) * offset, y: (dx / len) * offset };
    const sc = { x: sb.x + sb.width / 2 + shift.x, y: sb.y + sb.height / 2 + shift.y };
    const tc = { x: tb.x + tb.width / 2 + shift.x, y: tb.y + tb.height / 2 + shift.y };
    shapes.push({
      id: r.id, kind: r.kind, a: rectBorder(sb, tc), b: rectBorder(tb, sc), label: r.label, directed: r.directed,
      sourceMultiplicity: r.sourceMultiplicity, targetMultiplicity: r.targetMultiplicity,
      sourceRole: r.sourceRole, targetRole: r.targetRole,
    });
  }
  return shapes;
}

const HALO = 'stroke="#fff" stroke-width="3" paint-order="stroke"';

/** Línea, terminaciones y etiquetas de una relación. */
export function relationSvg(s: RelShape, selected = false): string {
  const color = selected ? '#2563eb' : INK;
  const dashed = s.kind === 'dependency' || s.kind === 'realization';
  const angle = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x);
  const deg = (angle * 180) / Math.PI;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let la = s.a;
  let lb = s.b;
  let marks = '';

  if (s.kind === 'generalization' || s.kind === 'realization') {
    lb = { x: s.b.x - ux * 14, y: s.b.y - uy * 14 };
    marks += `<g transform="translate(${s.b.x} ${s.b.y}) rotate(${deg})"><path d="M0 0L-14 -8V8Z" fill="#fff" stroke="${color}" stroke-width="1.4"/></g>`;
  } else if (s.kind === 'dependency' || (s.kind === 'association' && s.directed)) {
    marks += `<g transform="translate(${s.b.x} ${s.b.y}) rotate(${deg})"><path d="M-12 -6L0 0L-12 6" fill="none" stroke="${color}" stroke-width="1.4"/></g>`;
  }
  if (s.kind === 'aggregation' || s.kind === 'composition') {
    la = { x: s.a.x + ux * 18, y: s.a.y + uy * 18 };
    marks += `<g transform="translate(${s.a.x} ${s.a.y}) rotate(${deg + 180})"><path d="M0 0L-9 -5L-18 0L-9 5Z" fill="${s.kind === 'composition' ? color : '#fff'}" stroke="${color}" stroke-width="1.4"/></g>`;
  }

  let out = `<line x1="${la.x}" y1="${la.y}" x2="${lb.x}" y2="${lb.y}" stroke="${color}" stroke-width="${selected ? 2 : 1.4}"${dashed ? ' stroke-dasharray="7 4"' : ''}/>${marks}`;

  const near = (p: Point, towardSign: 1 | -1, side: 1 | -1) => ({
    x: p.x + ux * 22 * towardSign - uy * 12 * side,
    y: p.y + uy * 22 * towardSign + ux * 12 * side + 4,
  });
  const text = (p: Point, t: string, anchor = 'middle') =>
    t ? `<text x="${p.x}" y="${p.y}" text-anchor="${anchor}" font-size="11" ${HALO}>${x(t)}</text>` : '';
  out += text(near(s.a, 1, 1), s.sourceMultiplicity) + text(near(s.b, -1, 1), s.targetMultiplicity);
  out += text(near(s.a, 1, -1), s.sourceRole) + text(near(s.b, -1, -1), s.targetRole);
  out += text({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 - 6 }, s.label);
  return out;
}

/** Diagrama completo como SVG independiente. */
export function classDiagramToSvg(diagram: ClassDiagram): { svg: string; width: number; height: number } {
  const boxes = diagram.classes.map(boxOf);
  const pad = 40;
  const minX = boxes.length ? Math.min(...boxes.map((b) => b.x)) - pad : 0;
  const minY = boxes.length ? Math.min(...boxes.map((b) => b.y)) - pad : 0;
  const width = boxes.length ? Math.ceil(Math.max(...boxes.map((b) => b.x + b.width)) + pad - minX) : 400;
  const height = boxes.length ? Math.ceil(Math.max(...boxes.map((b) => b.y + b.height)) + pad - minY) : 300;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" font-family="Arial, sans-serif" fill="${INK}">` +
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#fff"/>` +
    relationShapes(diagram).map((s) => `<g>${relationSvg(s)}</g>`).join('') +
    diagram.classes.map((c) => `<g transform="translate(${c.position.x} ${c.position.y})">${classBoxSvg(c)}</g>`).join('') +
    (boxes.length ? '' : `<text x="200" y="150" text-anchor="middle" fill="#6b7280">Sin clases</text>`) +
    `</svg>`;
  return { svg, width, height };
}
