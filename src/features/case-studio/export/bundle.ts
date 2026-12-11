import type { CaseProject } from '../types';
import { slug } from '../model/naming';
import { toSvg } from '../../use-case-editor/export/svg';
import { toPlantUml as useCasesPlantUml } from '../../use-case-editor/export/plantuml';
import { classDiagramToSvg } from '../render/classSvg';
import { sequenceToSvg } from '../render/sequenceSvg';
import { classesToPlantUml, sequenceToPlantUml } from './plantuml';
import { classesToMermaid, sequenceToMermaid } from './mermaid';
import { toMarkdown } from './markdown';
import { toHtml } from './html';
import { erToSvg } from '../er/render';
import { erToMermaid, erToPlantUml, erToSql } from '../er/export';
import { toXmiProject } from './xmi';
import { projectToJson } from '../model/normalize';
import { generateCode, LANGUAGE_LABELS, type Language } from '../codegen';
import type { ZipEntry } from './zip';

export type PngRenderer = (svg: string, width: number, height: number) => Promise<Uint8Array>;

export const LANGUAGES = Object.keys(LANGUAGE_LABELS) as Language[];

export const codeFolder: Record<Language, string> = { csharp: 'csharp', java: 'java', typescript: 'typescript' };

export function codeEntries(project: CaseProject, lang: Language, prefix = ''): ZipEntry[] {
  return generateCode(project, lang).map((f) => ({ path: `${prefix}${f.path}`, data: f.content }));
}

/** Todos los archivos del paquete de entrega. `png` es opcional (solo existe en el navegador). */
export async function buildBundle(project: CaseProject, png?: PngRenderer): Promise<ZipEntry[]> {
  const root = slug(project.meta.name);
  const f = (p: string, data: string | Uint8Array): ZipEntry => ({ path: `${root}/${p}`, data });
  const out: ZipEntry[] = [
    f('proyecto.json', projectToJson(project)),
    f('documentacion/especificacion.md', toMarkdown(project)),
    f('documentacion/especificacion.html', toHtml(project)),
    f('modelo/modelo.xmi', toXmiProject(project)),
  ];

  const diagram = async (path: string, r: { svg: string; width: number; height: number }) => {
    out.push(f(`diagramas/${path}.svg`, r.svg));
    if (png) out.push(f(`diagramas/${path}.png`, await png(r.svg, r.width, r.height)));
  };
  await diagram('casos-de-uso', toSvg(project.useCases));
  out.push(f('diagramas/casos-de-uso.puml', useCasesPlantUml(project.useCases)));
  await diagram('clases', classDiagramToSvg(project.classes));
  out.push(f('diagramas/clases.puml', classesToPlantUml(project.classes, project.meta.name)));
  out.push(f('diagramas/clases.mmd', classesToMermaid(project.classes)));
  if (project.er.entities.length) {
    await diagram('entidad-relacion', erToSvg(project.er));
    out.push(f('diagramas/entidad-relacion.puml', erToPlantUml(project.er)));
    out.push(f('diagramas/entidad-relacion.mmd', erToMermaid(project.er)));
    out.push(f('modelo/esquema.sql', erToSql(project.er, project.meta.name)));
  }
  for (const [i, seq] of project.sequences.entries()) {
    const base = `secuencia-${String(i + 1).padStart(2, '0')}-${slug(seq.name, 'diagrama')}`;
    await diagram(base, sequenceToSvg(seq));
    out.push(f(`diagramas/${base}.puml`, sequenceToPlantUml(seq)));
    out.push(f(`diagramas/${base}.mmd`, sequenceToMermaid(seq)));
  }
  for (const lang of LANGUAGES) out.push(...codeEntries(project, lang, `${root}/codigo/${codeFolder[lang]}/`));
  return out;
}
