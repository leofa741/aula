import { erToMermaid, erToSql } from '../er/export';
import type { CaseProject } from '../types';
import { buildSpec, messageTable } from './spec';
import { classesToMermaid, sequenceToMermaid } from './mermaid';
import { methodText, attributeText } from '../render/classSvg';

const cell = (s: string) => (s || '—').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const list = (items: string[]) => items.map((i) => `- ${i}`);

export function toMarkdown(project: CaseProject): string {
  const spec = buildSpec(project);
  const m = project.meta;
  const out: string[] = [`# ${m.name}`, '', `Versión ${m.version}${m.author ? ` · ${m.author}` : ''} · ${spec.today}`, ''];
  if (m.description) out.push(m.description, '');

  out.push('## 1. Resumen', '', '| Elemento | Cantidad |', '|---|---|',
    `| Actores | ${spec.actors.length} |`, `| Casos de uso | ${spec.useCases.length} |`,
    `| Requisitos funcionales | ${spec.functional.length} |`, `| Requisitos no funcionales | ${spec.nonFunctional.length} |`,
    `| Clases | ${project.classes.classes.length} |`, `| Diagramas de secuencia | ${project.sequences.length} |`, '');

  out.push('## 2. Actores', '');
  if (!spec.actors.length) out.push('_Sin actores._', '');
  spec.actors.forEach((a) => out.push(`- **${a.name}**${a.description ? `: ${a.description}` : ''}${a.useCases.length ? ` — casos de uso: ${a.useCases.join(', ')}` : ''}`));
  out.push('');

  const reqTable = (title: string, rows: typeof spec.functional, nfr: boolean) => {
    out.push(title, '');
    if (!rows.length) return out.push('_Sin requisitos._', '');
    out.push(`| Código | ${nfr ? 'Categoría | ' : ''}Título | Prioridad | Estado | Casos de uso |`, `|---|${nfr ? '---|' : ''}---|---|---|---|`);
    for (const r of rows) {
      const ucs = spec.useCases.filter((u) => r.useCaseIds.includes(u.id)).map((u) => u.code).join(', ');
      out.push(`| ${r.code} | ${nfr ? `${cell(r.category)} | ` : ''}${cell(r.title)} | ${r.priority} | ${r.status} | ${cell(ucs)} |`);
    }
    out.push('');
    for (const r of rows) {
      if (!r.description && !r.acceptanceCriteria.trim()) continue;
      out.push(`**${r.code} ${r.title}**`, '');
      if (r.description) out.push(r.description, '');
      const crit = r.acceptanceCriteria.split('\n').map((l) => l.trim()).filter(Boolean);
      if (crit.length) out.push('Criterios de aceptación:', '', ...list(crit), '');
    }
  };
  reqTable('## 3. Requisitos funcionales', spec.functional, false);
  reqTable('## 4. Requisitos no funcionales', spec.nonFunctional, true);

  out.push('## 5. Casos de uso', '');
  for (const u of spec.useCases) {
    out.push(`### ${u.code} ${u.name}`, '');
    if (u.description) out.push(u.description, '');
    if (u.system) out.push(`- Sistema: ${u.system}`);
    out.push(`- Actores: ${u.actors.join(', ') || '—'}`, `- Estado: ${u.status} · Prioridad: ${u.priority} · Complejidad: ${u.complexity} · Versión: ${u.version}`);
    if (u.author) out.push(`- Autor: ${u.author}`);
    if (u.requirements.length) out.push(`- Requisitos: ${u.requirements.join(', ')}`);
    if (u.classes.length) out.push(`- Clases: ${u.classes.join(', ')}`);
    u.relations.forEach((r) => out.push(`- ${r}`));
    const block = (t: string, items: string[]) => items.length && out.push('', `**${t}**`, '', ...list(items));
    block('Precondiciones', u.preconditions);
    block('Postcondiciones', u.postconditions);
    block('Puntos de extensión', u.extensionPoints);
    for (const s of u.scenarios) out.push('', `**Flujo ${s.type.toLowerCase()}: ${s.name}**`, '', ...s.steps.map((l, i) => `${i + 1}. ${l}`));
    out.push('');
  }

  out.push('## 6. Diagrama de clases', '', '```mermaid', classesToMermaid(project.classes), '```', '');
  for (const { cls, relations, useCases } of spec.classes) {
    out.push(`### ${cls.name}`, '', `${cls.kind}${cls.stereotype ? ` «${cls.stereotype}»` : ''}${useCases.length ? ` · soporta: ${useCases.join(', ')}` : ''}`, '');
    if (cls.doc) out.push(cls.doc, '');
    if (cls.kind === 'enum') out.push('Valores: ' + cls.literals.split('\n').filter(Boolean).join(', '), '');
    if (cls.attributes.length) out.push('**Atributos**', '', ...list(cls.attributes.map((a) => `\`${attributeText(a)}\`${a.doc ? ` — ${a.doc}` : ''}`)), '');
    if (cls.methods.length) out.push('**Métodos**', '', ...list(cls.methods.map((x) => `\`${methodText(x)}\`${x.doc ? ` — ${x.doc}` : ''}`)), '');
    if (relations.length) out.push('**Relaciones**', '', ...list(relations), '');
  }

  out.push('## 7. Diagramas de secuencia', '');
  if (!project.sequences.length) out.push('_Sin diagramas de secuencia._', '');
  for (const seq of project.sequences) {
    out.push(`### ${seq.name}`, '');
    if (seq.description) out.push(seq.description, '');
    out.push('```mermaid', sequenceToMermaid(seq), '```', '', '| # | De | A | Mensaje | Descripción |', '|---|---|---|---|---|');
    messageTable(seq).forEach((r) => out.push(`| ${r.n} | ${cell(r.from)} | ${cell(r.to)} | ${cell(r.kind === 'return' ? `↩ ${r.label}` : r.label)} | ${cell(r.doc)} |`));
    out.push('');
  }

  out.push('## 8. Trazabilidad requisitos ↔ casos de uso', '');
  if (!spec.matrix.rows.length || !spec.matrix.columns.length) out.push('_Sin datos._', '');
  else {
    out.push(`| Requisito | ${spec.matrix.columns.map((c) => c.code).join(' | ')} |`, `|---|${spec.matrix.columns.map(() => ':-:').join('|')}|`);
    spec.matrix.rows.forEach((r) => out.push(`| ${r.req.code} ${cell(r.req.title)} | ${r.cells.map((c) => (c ? '✔' : '')).join(' | ')} |`));
    out.push('');
  }
  out.push('## 9. Modelo de datos (entidad-relación)', '');
  if (!project.er.entities.length) out.push('_Sin modelo de datos._', '');
  else {
    out.push('```mermaid', erToMermaid(project.er), '```', '');
    for (const en of project.er.entities) {
      out.push(`### ${en.name}`, '');
      if (en.doc) out.push(en.doc, '');
      out.push('| Atributo | Tipo | Claves | Nulo | Descripción |', '|---|---|---|:-:|---|');
      en.attributes.forEach((a) => out.push(`| \`${a.name}\` | ${a.type} | ${[a.pk && 'PK', a.fk && 'FK', a.unique && 'UQ'].filter(Boolean).join(' ')} | ${a.nullable ? 'sí' : 'no'} | ${cell(a.doc)} |`));
      out.push('');
    }
    out.push('### Script SQL', '', '```sql', erToSql(project.er, project.meta.name).trimEnd(), '```', '');
  }
  return out.join('\n') + '\n';
}
