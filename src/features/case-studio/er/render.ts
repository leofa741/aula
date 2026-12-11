import { escapeXml as x } from '../../use-case-editor/export/text';
import { rectBorder, type Box, type Point } from '../render/classSvg';
import type { ErCardinality, ErDiagram, ErEntity } from './types';
import { resolveEr } from './model';

const INK = '#1f2937';
const CHAR = 6.8;
const ROW = 20;
const HEAD = 30;

const rowText = (a: ErEntity['attributes'][number]) => `${a.name}: ${a.type}${a.nullable ? '?' : ''}`;

export function entitySize(e: ErEntity): { width: number; height: number } {
  const longest = Math.max(e.name.length * 1.2, ...e.attributes.map((a) => rowText(a).length + 6), 12);
  return { width: Math.round(Math.max(170, longest * CHAR + 34) / 10) * 10, height: HEAD + Math.max(e.attributes.length, 1) * ROW + 8 };
}

const boxOf = (e: ErEntity): Box => ({ ...e.position, ...entitySize(e) });

/** Figura de una entidad en coordenadas locales. `derived` marca la tabla intermedia (relación N:M). */
export function entityBoxSvg(e: ErEntity, derived = false, selected = false): string {
  const { width: w, height: h } = entitySize(e);
  const stroke = selected ? '#2563eb' : '#475569';
  const rows = e.attributes.map((a, i) => {
    const y = HEAD + i * ROW + 14;
    const tag = a.pk && a.fk ? 'PK FK' : a.pk ? 'PK' : a.fk ? 'FK' : a.unique ? 'UQ' : '';
    return (
      (i % 2 ? `<rect x="1" y="${HEAD + i * ROW}" width="${w - 2}" height="${ROW}" fill="#f8fafc"/>` : '') +
      `<text x="8" y="${y}" font-size="10" font-weight="700" fill="#b45309">${tag}</text>` +
      `<text x="40" y="${y}" font-size="12" ${a.pk ? 'text-decoration="underline"' : ''}${a.fk ? ' font-style="italic"' : ''}>${x(rowText(a))}</text>`
    );
  }).join('');
  return (
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="4" fill="#fff" stroke="${stroke}" stroke-width="${selected ? 2.5 : 1.5}"/>` +
    `<path d="M0.5 ${HEAD} V4.5 a4 4 0 0 1 4 -4 H${w - 4.5} a4 4 0 0 1 4 4 V${HEAD} Z" fill="${derived ? '#e2e8f0' : '#dbeafe'}" stroke="${stroke}" stroke-width="${selected ? 2.5 : 1.5}"/>` +
    `<text x="${w / 2}" y="20" text-anchor="middle" font-size="13" font-weight="700">${x(e.name)}</text>` +
    (e.attributes.length ? rows : `<text x="8" y="${HEAD + 14}" font-size="11" fill="#9ca3af">sin atributos</text>`) +
    `<line x1="0.5" y1="${HEAD}" x2="${w - 0.5}" y2="${HEAD}" stroke="${stroke}" stroke-width="1"/>`
  );
}

/** Marcador de pata de gallo en `p`; `d` es el vector unitario que sale de la entidad hacia la línea. */
export function crowFoot(p: Point, d: Point, card: ErCardinality): string {
  const n = { x: -d.y, y: d.x };
  const at = (t: number, s = 0): string => `${(p.x + d.x * t + n.x * s).toFixed(1)} ${(p.y + d.y * t + n.y * s).toFixed(1)}`;
  const many = card === '0..*' || card === '1..*';
  const optional = card === '0..1' || card === '0..*';
  const parts: string[] = [];
  if (many) parts.push(`<path d="M${at(14, 0)} L${at(0, -7)} M${at(14, 0)} L${at(0, 7)} M${at(14, 0)} L${at(0, 0)}" fill="none"/>`);
  if (optional) parts.push(`<circle cx="${(p.x + d.x * 21).toFixed(1)}" cy="${(p.y + d.y * 21).toFixed(1)}" r="4.5" fill="#fff"/>`);
  else parts.push(`<path d="M${at(many ? 19 : 8, -6)} L${at(many ? 19 : 8, 6)}" fill="none"/>`);
  if (!many) parts.push(`<path d="M${at(optional ? 8 : 14, -6)} L${at(optional ? 8 : 14, 6)}" fill="none"/>`);
  return `<g stroke="${INK}" stroke-width="1.5">${parts.join('')}</g>`;
}

export function erToSvg(er: ErDiagram, opts: { showDerived?: boolean } = {}): { svg: string; width: number; height: number } {
  const resolved = resolveEr(er);
  const showDerived = opts.showDerived ?? true;
  const entities = showDerived ? resolved.entities : er.entities;
  const relationships = showDerived ? resolved.relationships : er.relationships;
  const junction = new Set(resolved.junctions);
  const boxes = new Map(entities.map((e) => [e.id, boxOf(e)]));
  const all = [...boxes.values()];
  const pad = 40;
  const minX = all.length ? Math.min(...all.map((b) => b.x)) - pad : 0;
  const minY = all.length ? Math.min(...all.map((b) => b.y)) - pad : 0;
  const width = all.length ? Math.ceil(Math.max(...all.map((b) => b.x + b.width)) + pad - minX) : 400;
  const height = all.length ? Math.ceil(Math.max(...all.map((b) => b.y + b.height)) + pad - minY) : 300;

  // Varias relaciones entre el mismo par de entidades se separan un poco
  const pairCount = new Map<string, number>();
  const lines = relationships.map((r) => {
    const a = boxes.get(r.from);
    const b = boxes.get(r.to);
    if (!a || !b) return '';
    const key = [r.from, r.to].sort().join('|');
    const k = pairCount.get(key) ?? 0;
    pairCount.set(key, k + 1);
    const ca = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    const cb = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1;
    const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 18;
    const nx = (-(cb.y - ca.y) / len) * off;
    const ny = ((cb.x - ca.x) / len) * off;
    const pa = rectBorder(a, { x: cb.x + nx, y: cb.y + ny });
    const pb = rectBorder(b, { x: ca.x + nx, y: ca.y + ny });
    const pa2 = { x: pa.x + nx, y: pa.y + ny };
    const pb2 = { x: pb.x + nx, y: pb.y + ny };
    const ux = (pb2.x - pa2.x) / (Math.hypot(pb2.x - pa2.x, pb2.y - pa2.y) || 1);
    const uy = (pb2.y - pa2.y) / (Math.hypot(pb2.x - pa2.x, pb2.y - pa2.y) || 1);
    const mid = { x: (pa2.x + pb2.x) / 2, y: (pa2.y + pb2.y) / 2 };
    return (
      `<g><path d="M${pa2.x.toFixed(1)} ${pa2.y.toFixed(1)} L${pb2.x.toFixed(1)} ${pb2.y.toFixed(1)}" stroke="${INK}" stroke-width="1.5" fill="none"${r.identifying ? '' : ' stroke-dasharray="6 4"'}/>` +
      crowFoot(pa2, { x: ux, y: uy }, r.fromCard) + crowFoot(pb2, { x: -ux, y: -uy }, r.toCard) +
      (r.label ? `<text x="${mid.x.toFixed(1)}" y="${(mid.y - 6).toFixed(1)}" text-anchor="middle" font-size="11" fill="#374151" stroke="#fff" stroke-width="3" paint-order="stroke">${x(r.label)}</text>` : '') +
      `</g>`
    );
  }).join('');

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" font-family="Arial, sans-serif" fill="${INK}">` +
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#fff"/>` +
    lines +
    entities.map((e) => `<g transform="translate(${e.position.x} ${e.position.y})">${entityBoxSvg(e, junction.has(e.id))}</g>`).join('') +
    (all.length ? '' : `<text x="200" y="150" text-anchor="middle" fill="#6b7280">Sin entidades</text>`) +
    `</svg>`;
  return { svg, width, height };
}
