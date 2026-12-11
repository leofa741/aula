import type { CaseProject } from '../types';
import { slug } from '../model/naming';
import { download, svgToPng } from '../../use-case-editor/export';
import { toSvg } from '../../use-case-editor/export/svg';
import { toPlantUml as useCasesPlantUml } from '../../use-case-editor/export/plantuml';
import { erToSvg } from '../er/render';
import { erToMermaid, erToPlantUml, erToSql } from '../er/export';
import { classDiagramToSvg } from '../render/classSvg';
import { sequenceToSvg } from '../render/sequenceSvg';
import { classesToPlantUml, sequenceToPlantUml } from './plantuml';
import { classesToMermaid, sequenceToMermaid } from './mermaid';
import { toMarkdown } from './markdown';
import { toHtml } from './html';
import { toXmiProject } from './xmi';
import { projectToJson } from '../model/normalize';
import { buildBundle, codeEntries, type PngRenderer } from './bundle';
import { createZip } from './zip';
import { generateCode, LANGUAGE_EXT, type Language } from '../codegen';

export type DiagramFormat = 'png' | 'svg' | 'puml' | 'mmd';

export const DIAGRAM_FORMATS: { value: DiagramFormat; label: string }[] = [
  { value: 'png', label: 'Imagen PNG' },
  { value: 'svg', label: 'Vectorial SVG' },
  { value: 'puml', label: 'PlantUML (.puml)' },
  { value: 'mmd', label: 'Mermaid (.mmd)' },
];

const text = (content: string, type: string) => new Blob([content], { type: `${type};charset=utf-8` });

/** Convierte un SVG en bytes PNG usando el canvas del navegador. */
export const browserPng: PngRenderer = async (svg, width, height) =>
  new Uint8Array(await (await svgToPng(svg, width, height)).arrayBuffer());

async function saveDiagram(base: string, format: DiagramFormat, svg: { svg: string; width: number; height: number }, puml: string, mmd: string) {
  if (format === 'png') download(await svgToPng(svg.svg, svg.width, svg.height), `${base}.png`);
  else if (format === 'svg') download(text(svg.svg, 'image/svg+xml'), `${base}.svg`);
  else if (format === 'puml') download(text(puml, 'text/plain'), `${base}.puml`);
  else download(text(mmd, 'text/plain'), `${base}.mmd`);
}

export async function exportUseCaseDiagram(p: CaseProject, format: DiagramFormat) {
  const puml = useCasesPlantUml(p.useCases);
  await saveDiagram(`${slug(p.meta.name)}-casos-de-uso`, format, toSvg(p.useCases), puml, puml);
}

export async function exportClassDiagram(p: CaseProject, format: DiagramFormat) {
  await saveDiagram(`${slug(p.meta.name)}-clases`, format, classDiagramToSvg(p.classes), classesToPlantUml(p.classes, p.meta.name), classesToMermaid(p.classes));
}

export async function exportSequence(p: CaseProject, sequenceId: string, format: DiagramFormat) {
  const seq = p.sequences.find((s) => s.id === sequenceId);
  if (!seq) return;
  await saveDiagram(`${slug(p.meta.name)}-secuencia-${slug(seq.name, 'diagrama')}`, format, sequenceToSvg(seq), sequenceToPlantUml(seq), sequenceToMermaid(seq));
}

export async function exportEr(p: CaseProject, format: DiagramFormat) {
  await saveDiagram(`${slug(p.meta.name)}-entidad-relacion`, format, erToSvg(p.er), erToPlantUml(p.er), erToMermaid(p.er));
}
export function exportSql(p: CaseProject) {
  download(text(erToSql(p.er, p.meta.name), 'application/sql'), `${slug(p.meta.name)}.sql`);
}

export function exportProjectJson(p: CaseProject) {
  download(text(projectToJson(p), 'application/json'), `${slug(p.meta.name)}.json`);
}
export function exportXmi(p: CaseProject) {
  download(text(toXmiProject(p), 'application/xml'), `${slug(p.meta.name)}.xmi`);
}
export function exportMarkdown(p: CaseProject) {
  download(text(toMarkdown(p), 'text/markdown'), `${slug(p.meta.name)}-especificacion.md`);
}
export function exportHtml(p: CaseProject) {
  download(text(toHtml(p), 'text/html'), `${slug(p.meta.name)}-especificacion.html`);
}

export function exportCodeZip(p: CaseProject, lang: Language) {
  const bytes = createZip(codeEntries(p, lang));
  download(new Blob([bytes as BlobPart], { type: 'application/zip' }), `${slug(p.meta.name)}-${lang}.zip`);
}

export function exportSingleFile(p: CaseProject, lang: Language) {
  const files = generateCode(p, lang);
  const content = files.filter((f) => f.path !== 'index.ts').map((f) => `// ===== ${f.path} =====\n${f.content}`).join('\n');
  download(text(content, 'text/plain'), `${slug(p.meta.name)}-todo.${LANGUAGE_EXT[lang]}`);
}

export async function exportBundle(p: CaseProject) {
  const bytes = createZip(await buildBundle(p, browserPng));
  download(new Blob([bytes as BlobPart], { type: 'application/zip' }), `${slug(p.meta.name)}-paquete.zip`);
}

export { buildBundle, createZip, toMarkdown, toHtml, toXmiProject };
