import { erToSvg } from '../er/render';
import { erToSql } from '../er/export';
import type { CaseProject } from '../types';
import { escapeXml } from '../../use-case-editor/export/text';
import { toSvg } from '../../use-case-editor/export/svg';
import { classDiagramToSvg, attributeText, methodText } from '../render/classSvg';
import { sequenceToSvg } from '../render/sequenceSvg';
import { buildSpec, messageTable } from './spec';

const e = (s: string) => escapeXml(s).replace(/&#10;/g, '<br>');
const ul = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${e(i)}</li>`).join('')}</ul>` : '');

const CSS = `
:root{color-scheme:light}body{font:14px/1.55 system-ui,Segoe UI,Arial,sans-serif;color:#1f2937;max-width:1000px;margin:0 auto;padding:32px 24px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:36px 0 10px;padding-bottom:4px;border-bottom:2px solid #e5e7eb}h3{font-size:16px;margin:22px 0 6px}
table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:13px}th,td{border:1px solid #d1d5db;padding:5px 8px;text-align:left;vertical-align:top}th{background:#f3f4f6}
code{background:#f3f4f6;padding:1px 5px;border-radius:4px;font-size:12px}figure{margin:12px 0;overflow:auto;border:1px solid #e5e7eb;border-radius:6px;padding:8px}
figure svg{max-width:100%;height:auto}figcaption{font-size:12px;color:#6b7280;margin-top:4px}.muted{color:#6b7280}.yes{text-align:center}
nav ol{columns:2;padding-left:18px}@media print{body{max-width:none;padding:0}h2{break-after:avoid}figure,table{break-inside:avoid}}`;

export function toHtml(project: CaseProject): string {
  const spec = buildSpec(project);
  const m = project.meta;
  const body: string[] = [`<h1>${e(m.name)}</h1>`, `<p class="muted">Versión ${e(m.version)}${m.author ? ` · ${e(m.author)}` : ''} · ${spec.today}</p>`];
  if (m.description) body.push(`<p>${e(m.description)}</p>`);

  const titles = ['Resumen', 'Actores', 'Requisitos funcionales', 'Requisitos no funcionales', 'Casos de uso', 'Diagrama de clases', 'Diagramas de secuencia', 'Trazabilidad', 'Modelo de datos (entidad-relación)'];
  body.push(`<nav><ol>${titles.map((t, i) => `<li><a href="#s${i + 1}">${t}</a></li>`).join('')}</ol></nav>`);
  const h2 = (i: number) => `<h2 id="s${i + 1}">${i + 1}. ${titles[i]}</h2>`;

  body.push(h2(0), `<table><tr><th>Elemento</th><th>Cantidad</th></tr>${[
    ['Actores', spec.actors.length], ['Casos de uso', spec.useCases.length], ['Requisitos funcionales', spec.functional.length],
    ['Requisitos no funcionales', spec.nonFunctional.length], ['Clases', project.classes.classes.length], ['Diagramas de secuencia', project.sequences.length],
  ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`);

  body.push(h2(1), spec.actors.length
    ? `<table><tr><th>Actor</th><th>Descripción</th><th>Casos de uso</th></tr>${spec.actors.map((a) => `<tr><td><b>${e(a.name)}</b></td><td>${e(a.description)}</td><td>${e(a.useCases.join(', '))}</td></tr>`).join('')}</table>`
    : '<p class="muted">Sin actores.</p>');

  const reqs = (idx: number, rows: typeof spec.functional, nfr: boolean) => {
    body.push(h2(idx));
    if (!rows.length) return body.push('<p class="muted">Sin requisitos.</p>');
    body.push(`<table><tr><th>Código</th>${nfr ? '<th>Categoría</th>' : ''}<th>Título</th><th>Descripción</th><th>Prioridad</th><th>Estado</th><th>Criterios de aceptación</th><th>Casos de uso</th></tr>${rows.map((r) =>
      `<tr><td><b>${e(r.code)}</b></td>${nfr ? `<td>${e(r.category)}</td>` : ''}<td>${e(r.title)}</td><td>${e(r.description)}</td><td>${r.priority}</td><td>${r.status}</td>` +
      `<td>${ul(r.acceptanceCriteria.split('\n').map((l) => l.trim()).filter(Boolean))}</td><td>${e(spec.useCases.filter((u) => r.useCaseIds.includes(u.id)).map((u) => u.code).join(', '))}</td></tr>`).join('')}</table>`);
  };
  reqs(2, spec.functional, false);
  reqs(3, spec.nonFunctional, true);

  body.push(h2(4), `<figure>${toSvg(project.useCases).svg}<figcaption>Diagrama de casos de uso</figcaption></figure>`);
  for (const u of spec.useCases) {
    body.push(`<h3>${u.code} ${e(u.name)}</h3>`);
    if (u.description) body.push(`<p>${e(u.description)}</p>`);
    body.push(`<table>${[
      ['Sistema', u.system], ['Actores', u.actors.join(', ')], ['Estado', u.status], ['Prioridad', u.priority], ['Complejidad', u.complexity],
      ['Versión', u.version], ['Autor', u.author], ['Requisitos', u.requirements.join(', ')], ['Clases', u.classes.join(', ')], ['Relaciones', u.relations.join('; ')],
    ].filter(([, v]) => v).map(([k, v]) => `<tr><th style="width:150px">${k}</th><td>${e(v as string)}</td></tr>`).join('')}</table>`);
    const block = (t: string, items: string[]) => items.length && body.push(`<p><b>${t}</b></p>${ul(items)}`);
    block('Precondiciones', u.preconditions);
    block('Postcondiciones', u.postconditions);
    block('Puntos de extensión', u.extensionPoints);
    for (const s of u.scenarios) body.push(`<p><b>Flujo ${e(s.type.toLowerCase())}: ${e(s.name)}</b></p><ol>${s.steps.map((l) => `<li>${e(l)}</li>`).join('')}</ol>`);
  }

  body.push(h2(5), `<figure>${classDiagramToSvg(project.classes).svg}<figcaption>Diagrama de clases</figcaption></figure>`);
  for (const { cls, relations, useCases } of spec.classes) {
    body.push(`<h3>${e(cls.name)} <span class="muted">${cls.kind}${cls.stereotype ? ` «${e(cls.stereotype)}»` : ''}</span></h3>`);
    if (cls.doc) body.push(`<p>${e(cls.doc)}</p>`);
    if (useCases.length) body.push(`<p class="muted">Soporta: ${e(useCases.join(', '))}</p>`);
    if (cls.kind === 'enum') body.push(`<p>Valores: ${e(cls.literals.split('\n').filter(Boolean).join(', '))}</p>`);
    const rows = [...cls.attributes.map((a) => [attributeText(a), a.doc]), ...cls.methods.map((x) => [methodText(x), x.doc])];
    if (rows.length) body.push(`<table><tr><th>Miembro</th><th>Descripción</th></tr>${rows.map(([a, b]) => `<tr><td><code>${e(a)}</code></td><td>${e(b)}</td></tr>`).join('')}</table>`);
    body.push(ul(relations));
  }

  body.push(h2(6));
  if (!project.sequences.length) body.push('<p class="muted">Sin diagramas de secuencia.</p>');
  for (const seq of project.sequences) {
    body.push(`<h3>${e(seq.name)}</h3>`, `<figure>${sequenceToSvg(seq).svg}</figure>`);
    body.push(`<table><tr><th>#</th><th>De</th><th>A</th><th>Mensaje</th><th>Descripción</th></tr>${messageTable(seq).map((r) =>
      `<tr><td>${r.n}</td><td>${e(r.from)}</td><td>${e(r.to)}</td><td>${r.kind === 'return' ? '↩ ' : ''}${e(r.label)}</td><td>${e(r.doc)}</td></tr>`).join('')}</table>`);
  }

  body.push(h2(7));
  if (spec.matrix.rows.length && spec.matrix.columns.length)
    body.push(`<table><tr><th>Requisito</th>${spec.matrix.columns.map((c) => `<th title="${e(c.name)}">${c.code}</th>`).join('')}</tr>${spec.matrix.rows.map((r) =>
      `<tr><td>${e(r.req.code)} ${e(r.req.title)}</td>${r.cells.map((c) => `<td class="yes">${c ? '✔' : ''}</td>`).join('')}</tr>`).join('')}</table>`);
  else body.push('<p class="muted">Sin datos.</p>');

  body.push(h2(8));
  if (!project.er.entities.length) body.push('<p class="muted">Sin modelo de datos.</p>');
  else {
    body.push(`<figure>${erToSvg(project.er).svg}<figcaption>Diagrama entidad-relación</figcaption></figure>`);
    for (const en of project.er.entities) {
      body.push(`<h3>${e(en.name)}</h3>`);
      if (en.doc) body.push(`<p>${e(en.doc)}</p>`);
      body.push(`<table><tr><th>Atributo</th><th>Tipo</th><th>Claves</th><th>Nulo</th><th>Descripción</th></tr>${en.attributes.map((a) =>
        `<tr><td><code>${e(a.name)}</code></td><td>${e(a.type)}</td><td>${[a.pk && 'PK', a.fk && 'FK', a.unique && 'UQ'].filter(Boolean).join(' ')}</td><td>${a.nullable ? 'sí' : 'no'}</td><td>${e(a.doc)}</td></tr>`).join('')}</table>`);
    }
    body.push('<h3>Script SQL</h3>', `<pre><code>${e(erToSql(project.er, m.name))}</code></pre>`);
  }

  return `<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(m.name)}</title><style>${CSS}</style></head><body>${body.join('\n')}</body></html>`;
}
