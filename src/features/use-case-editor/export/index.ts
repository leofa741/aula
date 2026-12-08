import type { UcDocument } from '../types';
import { toMarkdown } from './markdown';
import { toPlantUml } from './plantuml';
import { toJson } from './serialize';
import { toSvg } from './svg';
import { toXmi } from './xmi';

export type ExportFormat = 'png' | 'svg' | 'json' | 'xmi' | 'puml' | 'md';

export const EXPORT_LABELS: Record<ExportFormat, string> = {
  png: 'Imagen PNG',
  svg: 'Vectorial SVG',
  json: 'Proyecto JSON (reimportable)',
  xmi: 'XMI 2.1 (herramientas UML)',
  puml: 'PlantUML',
  md: 'Especificación Markdown',
};

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function svgToPng(svg: string, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // Límite para no superar el tamaño máximo de canvas del navegador
    const scale = Math.min(2, 8000 / Math.max(width, height));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo generar el PNG.'))), 'image/png');
    };
    img.onerror = () => reject(new Error('No se pudo generar el PNG.'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function exportDocument(doc: UcDocument, format: ExportFormat) {
  const base = doc.name.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'diagrama';
  if (format === 'png') {
    const { svg, width, height } = toSvg(doc);
    download(await svgToPng(svg, width, height), `${base}.png`);
    return;
  }
  const content = {
    svg: () => [toSvg(doc).svg, 'image/svg+xml'],
    json: () => [toJson(doc), 'application/json'],
    xmi: () => [toXmi(doc), 'application/xml'],
    puml: () => [toPlantUml(doc), 'text/plain'],
    md: () => [toMarkdown(doc), 'text/markdown'],
  }[format]();
  download(new Blob([content[0]], { type: `${content[1]};charset=utf-8` }), `${base}.${format}`);
}

export { toJson, toMarkdown, toPlantUml, toSvg, toXmi };
export { fromJson, cleanDocument } from './serialize';
