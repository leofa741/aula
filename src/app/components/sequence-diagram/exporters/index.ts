import { slugify } from "../utils";
import type { Diagram } from "../types";
import { exportJson, parseDiagram } from "./json";
import { exportMermaid } from "./mermaid";
import { exportPng } from "./png";
import { exportPlantUml } from "./plantuml";
import { exportSvg } from "./svg";

export { exportJson, exportMermaid, exportPlantUml, exportPng, exportSvg, parseDiagram };

export type ExportFormat = "svg" | "png" | "plantuml" | "mermaid" | "json";

export const EXPORT_FORMATS: {
  id: ExportFormat;
  label: string;
  ext: string;
  mime: string;
  /** true = el contenido es texto (se puede previsualizar y copiar). */
  text: boolean;
  hint: string;
}[] = [
  { id: "svg", label: "SVG", ext: "svg", mime: "image/svg+xml", text: true, hint: "Vectorial. Ideal para documentación, README y Confluence." },
  { id: "png", label: "PNG", ext: "png", mime: "image/png", text: false, hint: "Imagen a doble resolución (@2x)." },
  { id: "plantuml", label: "PlantUML", ext: "puml", mime: "text/plain", text: true, hint: "Código para versionar en Git o renderizar con PlantUML." },
  { id: "mermaid", label: "Mermaid", ext: "mmd", mime: "text/plain", text: true, hint: "Código que GitHub, GitLab y Notion renderizan en Markdown." },
  { id: "json", label: "JSON", ext: "json", mime: "application/json", text: true, hint: "Formato nativo de la plataforma: permite volver a importarlo." },
];

export function exportText(format: Exclude<ExportFormat, "png">, d: Diagram): string {
  switch (format) {
    case "svg":
      return exportSvg(d).svg;
    case "plantuml":
      return exportPlantUml(d);
    case "mermaid":
      return exportMermaid(d);
    case "json":
      return exportJson(d);
  }
}

export async function exportBlob(format: ExportFormat, d: Diagram): Promise<Blob> {
  const meta = EXPORT_FORMATS.find((f) => f.id === format)!;
  if (format === "png") return exportPng(d, 2);
  return new Blob([exportText(format, d)], { type: `${meta.mime};charset=utf-8` });
}

export const exportFilename = (d: Diagram, format: ExportFormat) =>
  `${slugify(d.title)}.${EXPORT_FORMATS.find((f) => f.id === format)!.ext}`;

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
