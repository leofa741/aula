import { downloadBlob, downloadText } from "../er-editor/lib/export";
import { linkGeometry, parallelOffset, type Box } from "../er-editor/lib/geometry";
import { classSize } from "./model";
import type { ClassDiagram, ClassNode } from "./types";
import { parseAttribute } from "./generators";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
type P = { x: number; y: number };

const boxOf = (n: ClassNode): Box => {
  const s = classSize(n.data);
  return { x: n.position.x, y: n.position.y, width: n.width ?? s.width, height: n.height ?? s.height, type: "entity" };
};

const marker = (id: string, d: string, fill: string, refX: number) =>
  `<marker id="m-${id}" viewBox="0 0 20 12" refX="${refX}" refY="6" markerWidth="20" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto"><path d="${d}" fill="${fill}" stroke="#334155"/></marker>`;

/** Dibuja el diagrama de clases como SVG autónomo (misma geometría que el lienzo). */
export function toClassSvg(d: ClassDiagram): { svg: string; width: number; height: number } {
  const boxes = new Map(d.nodes.map((n) => [n.id, boxOf(n)]));
  const all = [...boxes.values()];
  const pad = 70;
  const hasLoop = d.edges.some((e) => e.source === e.target);
  const x0 = all.length ? Math.min(...all.map((b) => b.x)) - pad : 0;
  const y0 = all.length ? Math.min(...all.map((b) => b.y)) - pad - (hasLoop ? 70 : 0) : 0; // los lazos suben sobre la clase
  const width = all.length ? Math.max(...all.map((b) => b.x + b.width)) + pad + (hasLoop ? 110 : 0) - x0 : 400;
  const height = all.length ? Math.max(...all.map((b) => b.y + b.height)) + pad - y0 : 300;

  const edges = d.edges.map((e) => {
    const a = boxes.get(e.source), b = boxes.get(e.target);
    if (!a || !b) return "";
    const kind = e.data?.kind ?? "association";
    let path: string, label: P, s: P, t: P;
    if (e.source === e.target) {
      s = { x: a.x + a.width, y: a.y + 20 };
      t = { x: a.x + a.width - 30, y: a.y };
      path = `M ${s.x} ${s.y} C ${s.x + 80} ${s.y}, ${t.x} ${t.y - 80}, ${t.x} ${t.y}`;
      label = { x: s.x + 40, y: t.y - 40 };
    } else {
      ({ path, label } = linkGeometry(a, b, parallelOffset(d.edges, e.id)));
      const v = path.match(/-?\d+(\.\d+)?(e-?\d+)?/g)!.map(Number);
      s = { x: v[0], y: v[1] };
      t = { x: v[4], y: v[5] };
    }
    const near = (from: P, to: P): P => {
      const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const k = Math.min(26 / len, 0.3);
      return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - 10 };
    };
    const text = (v: string | undefined, p: P, italic = false) =>
      v ? `<text x="${p.x}" y="${p.y}" font-size="11.5"${italic ? ' font-style="italic"' : ""} text-anchor="middle" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(v)}</text>` : "";
    const ms = kind === "composition" || kind === "aggregation" ? ` marker-start="url(#m-${kind})"` : "";
    const me = kind === "inheritance" || kind === "dependency" ? ` marker-end="url(#m-${kind})"` : "";
    const self = e.source === e.target;
    return `<path d="${path}" fill="none" stroke="#334155" stroke-width="1.4"${kind === "dependency" ? ' stroke-dasharray="6 4"' : ""}${ms}${me}/>`
      + text(e.data?.label, label, true)
      + text(e.data?.sourceMult, near(s, self ? { x: s.x + 80, y: s.y } : t))
      + text(e.data?.targetMult, near(t, self ? { x: t.x, y: t.y - 80 } : s));
  });

  const classes = d.nodes.map((n) => {
    const { x, y, width: w, height: h } = boxes.get(n.id)!;
    const st = n.data.stereotype;
    const header = 38 + (st ? 16 : 0);
    const attrH = Math.max(1, n.data.attributes.length) * 19 + 10;
    const attrs = n.data.attributes.map((t, i) => `<text x="${x + 10}" y="${y + header + 19 + i * 19}" font-size="12.5">${esc(t)}</text>`);
    const methods = n.data.methods.map((t, i) => `<text x="${x + 10}" y="${y + header + attrH + 19 + i * 19}" font-size="12.5">${esc(t)}</text>`);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffbeb" stroke="#334155" stroke-width="1.5"/>`
      + `<rect x="${x}" y="${y}" width="${w}" height="${header}" fill="#fde68a" stroke="#334155" stroke-width="1.5"/>`
      + `<line x1="${x}" y1="${y + header + attrH}" x2="${x + w}" y2="${y + header + attrH}" stroke="#334155" stroke-width="1.5"/>`
      + (st ? `<text x="${x + w / 2}" y="${y + 17}" font-size="11" text-anchor="middle">«${esc(st)}»</text>` : "")
      + `<text x="${x + w / 2}" y="${y + (st ? 38 : 24)}" font-size="13.5" font-weight="700" text-anchor="middle">${esc(n.data.name)}</text>`
      + attrs.join("") + methods.join("");
  });

  const defs = marker("composition", "M1 6 L10 1 L19 6 L10 11 Z", "#334155", 1)
    + marker("aggregation", "M1 6 L10 1 L19 6 L10 11 Z", "#fff", 1)
    + marker("inheritance", "M7 1 L19 6 L7 11 Z", "#fff", 19)
    + marker("dependency", "M9 1 L19 6 L9 11", "none", 19);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x0} ${y0} ${width} ${height}" font-family="Segoe UI, Arial, sans-serif" fill="#0f172a"><defs>${defs}</defs><rect x="${x0}" y="${y0}" width="${width}" height="${height}" fill="#fff"/>${edges.join("")}${classes.join("")}</svg>`;
  return { svg, width, height };
}

export const downloadClassSvg = (d: ClassDiagram, filename: string) =>
  downloadText(filename, toClassSvg(d).svg, "image/svg+xml");

export async function downloadClassPng(d: ClassDiagram, filename: string, scale = 2) {
  const { svg, width, height } = toClassSvg(d);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const k = Math.min(scale, 8000 / Math.max(width, height)); // los navegadores limitan el tamaño del canvas
  const canvas = document.createElement("canvas");
  canvas.width = width * k;
  canvas.height = height * k;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((b) => b && downloadBlob(filename, b), "image/png");
}
