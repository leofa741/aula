// Barril para código de CLIENTE (componentes "use client", hooks, handlers).
// En una page de servidor importa directamente "./SequenceDiagramEditor".
export { SequenceDiagramEditor, type SequenceDiagramEditorProps } from "./SequenceDiagramEditor";

// Modelo y utilidades, por si quieres generar/leer diagramas desde tu backend o tus lecciones
export type * from "./types";
export { createEmptyDiagram, sampleDiagram, normalize } from "./model";
export { computeLayout } from "./layout";
export { validateDiagram } from "./validate";
export {
  EXPORT_FORMATS,
  downloadBlob,
  exportBlob,
  exportFilename,
  exportJson,
  exportMermaid,
  exportPlantUml,
  exportPng,
  exportSvg,
  exportText,
  parseDiagram,
  type ExportFormat,
} from "./exporters";
