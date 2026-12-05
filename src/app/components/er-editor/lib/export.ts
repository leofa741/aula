import type { ERDiagram, ERNode, ERNodeType } from "../types";
import { linkGeometry, parallelOffset, type Box } from "./geometry";
import { createLink, createNode } from "./model";
import type { RelationalModel } from "./relational";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const toBox = (n: ERNode): Box => ({
  x: n.position.x, y: n.position.y, width: n.width ?? 120, height: n.height ?? 50, type: n.type as ERNodeType,
});

export function toSvg(d: ERDiagram): { svg: string; width: number; height: number } {
  const boxes = new Map(d.nodes.map((n) => [n.id, toBox(n)]));
  const all = [...boxes.values()];
  const pad = 60;
  const x0 = all.length ? Math.min(...all.map((b) => b.x)) - pad : 0;
  const y0 = all.length ? Math.min(...all.map((b) => b.y)) - pad : 0;
  const width = all.length ? Math.max(...all.map((b) => b.x + b.width)) + pad - x0 : 400;
  const height = all.length ? Math.max(...all.map((b) => b.y + b.height)) + pad - y0 : 300;

  const links = d.edges.map((e) => {
    const a = boxes.get(e.source), b = boxes.get(e.target);
    if (!a || !b) return "";
    const g = linkGeometry(a, b, parallelOffset(d.edges, e.id));
    const line = e.data?.total
      ? `<path d="${g.path}" fill="none" stroke="#475569" stroke-width="5"/><path d="${g.path}" fill="none" stroke="#fff" stroke-width="2"/>`
      : `<path d="${g.path}" fill="none" stroke="#475569" stroke-width="1.5"/>`;
    const text = [e.data?.cardinality, e.data?.role].filter(Boolean).join(" · ");
    const label = text
      ? `<rect x="${g.label.x - text.length * 4 - 5}" y="${g.label.y - 10}" width="${text.length * 8 + 10}" height="20" rx="4" fill="#fff" stroke="#cbd5e1"/><text x="${g.label.x}" y="${g.label.y}" font-size="12" font-weight="700">${esc(text)}</text>`
      : "";
    return line + label;
  });

  const shapes = d.nodes.map((n) => {
    const { x, y, width: w, height: h } = boxes.get(n.id)!;
    const cx = x + w / 2, cy = y + h / 2;
    const k = n.data.attrKind;
    let shape = "";
    if (n.type === "entity") {
      shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.5"/>`;
      if (n.data.weak) shape += `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="#1d4ed8"/>`;
    } else if (n.type === "relationship") {
      const diamond = (i: number) => `${cx},${y + i} ${x + w - i * 1.7},${cy} ${cx},${y + h - i} ${x + i * 1.7},${cy}`;
      shape = `<polygon points="${diamond(1)}" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>`;
      if (n.data.identifying) shape += `<polygon points="${diamond(7)}" fill="none" stroke="#b45309"/>`;
    } else {
      shape = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 1}" ry="${h / 2 - 1}" fill="#dcfce7" stroke="#15803d" stroke-width="1.5"${k === "derived" ? ' stroke-dasharray="6 4"' : ""}/>`;
      if (k === "multivalued") shape += `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 6}" ry="${h / 2 - 6}" fill="none" stroke="#15803d"/>`;
    }
    const half = n.data.name.length * 3.6;
    const underline = k === "key" || k === "partialKey"
      ? `<line x1="${cx - half}" y1="${cy + 10}" x2="${cx + half}" y2="${cy + 10}" stroke="#0f172a"${k === "partialKey" ? ' stroke-dasharray="4 3"' : ""}/>`
      : "";
    return `${shape}<text x="${cx}" y="${cy}" font-size="14"${n.type === "entity" ? ' font-weight="700"' : ""}>${esc(n.data.name)}</text>${underline}`;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x0} ${y0} ${width} ${height}" font-family="Segoe UI, Arial, sans-serif" fill="#0f172a" text-anchor="middle" dominant-baseline="central"><rect x="${x0}" y="${y0}" width="${width}" height="${height}" fill="#fff"/>${links.join("")}${shapes.join("")}</svg>`;
  return { svg, width, height };
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadText = (filename: string, text: string, mime = "text/plain") =>
  downloadBlob(filename, new Blob([text], { type: `${mime};charset=utf-8` }));

export async function downloadPng(d: ERDiagram, filename: string, scale = 2) {
  const { svg, width, height } = toSvg(d);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  // los navegadores limitan el tamaño del canvas
  const k = Math.min(scale, 8000 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = width * k;
  canvas.height = height * k;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((b) => b && downloadBlob(filename, b), "image/png");
}

export const toJson = (d: ERDiagram) =>
  JSON.stringify({
    format: "er-studio", version: 1, name: d.name,
    nodes: d.nodes.map(({ id, type, position, data }) => ({ id, type, position, data })),
    edges: d.edges.map(({ id, source, target, data }) => ({ id, source, target, data })),
  }, null, 2);

export function parseJson(text: string): ERDiagram {
  const raw = JSON.parse(text);
  if (raw?.format !== "er-studio" || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges))
    throw new Error("El archivo no es un diagrama ER válido.");
  const nodes: ERNode[] = raw.nodes.map((n: ERNode) => {
    if (!["entity", "attribute", "relationship"].includes(n.type as string) || typeof n.data?.name !== "string")
      throw new Error("El archivo contiene un elemento inválido.");
    return createNode(n.type as ERNodeType, n.position ?? { x: 0, y: 0 }, n.data, n.id);
  });
  const ids = new Set(nodes.map((n) => n.id));
  return {
    name: String(raw.name ?? "Diagrama"),
    nodes,
    edges: raw.edges
      .filter((e: { source: string; target: string }) => ids.has(e.source) && ids.has(e.target))
      .map((e: { id: string; source: string; target: string; data?: object }) => createLink(e.source, e.target, e.data ?? {}, e.id)),
  };
}

export function toDictionary(name: string, model: RelationalModel): string {
  const tables = model.tables.map((t) => {
    const rows = t.columns.map((c) => {
      const fk = t.foreignKeys.find((f) => f.columns.includes(c.name));
      const key = [t.primaryKey.includes(c.name) ? "PK" : "", fk ? `FK → ${fk.refTable}` : ""].filter(Boolean).join(", ");
      return `| ${c.name} | ${c.dataType}${c.length ? `(${c.length})` : ""} | ${c.nullable ? "Sí" : "No"} | ${key} |`;
    });
    return `## ${t.name}\n\n| Columna | Tipo | Nulo | Clave |\n|---|---|---|---|\n${rows.join("\n")}`;
  });
  return `# Diccionario de datos: ${name}\n\n${tables.join("\n\n")}\n`;
}
