import type { UcDocument, UcEdge, UcNode } from '../types';
import { boxOf, edgePoints } from '../model/geometry';
import { escapeXml, lines, wrap } from './text';

const INK = '#1f2937';

function textBlock(content: string[], x: number, y: number, attrs = '') {
  return content
    .map((l, i) => `<text x="${x}" y="${y + i * 15}" ${attrs}>${escapeXml(l)}</text>`)
    .join('');
}

function drawNode(node: UcNode): string {
  const { x, y, width: w, height: h } = boxOf(node);
  const { name, stereotype, extensionPoints } = node.data;
  const cx = x + w / 2;
  const st = stereotype ? [`«${stereotype}»`] : [];
  const mid = 'text-anchor="middle"';

  switch (node.type) {
    case 'boundary':
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="1.5"/>` +
        textBlock([...st, name], cx, y + 22, `${mid} font-weight="bold"`);
    case 'actor': {
      const label = [...st, ...wrap(name, 18)];
      const figure = Math.max(40, h - label.length * 15 - 6);
      const s = figure / 80;
      return `<g transform="translate(${cx} ${y}) scale(${s})" fill="none" stroke="${INK}" stroke-width="2">` +
        `<circle cx="0" cy="13" r="11" fill="#fef3c7"/><path d="M0 24V52M-22 34H22M0 52L-18 78M0 52L18 78"/></g>` +
        textBlock(label, cx, y + figure + 15, mid);
    }
    case 'note':
      return `<path d="M${x} ${y}H${x + w - 14}L${x + w} ${y + 14}V${y + h}H${x}Z" fill="#fefce8" stroke="${INK}"/>` +
        `<path d="M${x + w - 14} ${y}V${y + 14}H${x + w}" fill="none" stroke="${INK}"/>` +
        textBlock(wrap(node.data.description || name, Math.floor((w - 16) / 7)), x + 8, y + 22);
    default: {
      const points = lines(extensionPoints);
      const content = [...st, ...wrap(name, Math.floor(w / 8.5))];
      if (points.length) content.push('— puntos de extensión —', ...points);
      const top = y + h / 2 - ((content.length - 1) * 15) / 2 + 4;
      return `<ellipse cx="${cx}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="#eff6ff" stroke="${INK}" stroke-width="1.5"/>` +
        textBlock(content, cx, top, mid);
    }
  }
}

export function edgeCaption(edge: UcEdge): string[] {
  const d = edge.data!;
  const out: string[] = [];
  if (d.kind === 'include' || d.kind === 'extend') out.push(`«${d.kind}»`);
  if (d.label) out.push(d.label);
  if (d.kind === 'extend' && d.condition) out.push(`[${d.condition}]`);
  if (d.kind === 'extend' && d.extensionPoint) out.push(`(${d.extensionPoint})`);
  return out;
}

function drawEdge(edge: UcEdge, byId: Map<string, UcNode>): string {
  const source = byId.get(edge.source);
  const target = byId.get(edge.target);
  if (!source || !target || !edge.data) return '';
  const [a, b] = edgePoints(source, target);
  const kind = edge.data.kind;
  const dashed = kind === 'include' || kind === 'extend' || kind === 'anchor';
  let head = '';
  if (kind === 'include' || kind === 'extend' || kind === 'generalization') {
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const shape = kind === 'generalization'
      ? `<path d="M0 0L-14 -8V8Z" fill="#fff" stroke="${INK}"/>`
      : `<path d="M-11 -6L0 0L-11 6" fill="none" stroke="${INK}"/>`;
    head = `<g transform="translate(${b.x} ${b.y}) rotate(${angle})">${shape}</g>`;
  }
  return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${INK}"${dashed ? ' stroke-dasharray="6 4"' : ''}/>` +
    head +
    textBlock(edgeCaption(edge), (a.x + b.x) / 2, (a.y + b.y) / 2 - 6,
      'text-anchor="middle" font-size="11" stroke="#fff" stroke-width="3" paint-order="stroke"');
}

/** SVG vectorial generado desde el modelo (independiente del DOM y del zoom). */
export function toSvg(doc: UcDocument): { svg: string; width: number; height: number } {
  const boxes = doc.nodes.map(boxOf);
  const pad = 40;
  const minX = boxes.length ? Math.min(...boxes.map((b) => b.x)) - pad : 0;
  const minY = boxes.length ? Math.min(...boxes.map((b) => b.y)) - pad : 0;
  const width = boxes.length ? Math.ceil(Math.max(...boxes.map((b) => b.x + b.width)) + pad - minX) : 400;
  const height = boxes.length ? Math.ceil(Math.max(...boxes.map((b) => b.y + b.height)) + pad - minY) : 300;
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const boundaries = doc.nodes.filter((n) => n.type === 'boundary');
  const others = doc.nodes.filter((n) => n.type !== 'boundary');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" font-family="Arial, sans-serif" font-size="13" fill="${INK}">` +
    `<title>${escapeXml(doc.name)}</title>` +
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#fff"/>` +
    boundaries.map(drawNode).join('') +
    doc.edges.map((e) => drawEdge(e, byId)).join('') +
    others.map(drawNode).join('') +
    `</svg>`;
  return { svg, width, height };
}
