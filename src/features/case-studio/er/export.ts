import type { ErCardinality, ErDiagram } from './types';
import { resolveEr, snake } from './model';

const SQL_TYPE: Record<string, string> = {
  string: 'VARCHAR(255)', text: 'TEXT', int: 'INTEGER', integer: 'INTEGER', long: 'BIGINT', decimal: 'NUMERIC(12,2)',
  float: 'REAL', double: 'DOUBLE PRECISION', boolean: 'BOOLEAN', date: 'DATE', datetime: 'TIMESTAMP', uuid: 'UUID', json: 'JSONB',
};
export const sqlType = (t: string) => SQL_TYPE[t.trim().toLowerCase()] ?? 'VARCHAR(255)';

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
const comment = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();

/** Script SQL estándar (PostgreSQL): tablas, claves primarias, foráneas y únicos. */
export function erToSql(er: ErDiagram, projectName = ''): string {
  const r = resolveEr(er);
  const out: string[] = [`-- Esquema generado${projectName ? ` para «${comment(projectName)}»` : ''}. Dialecto: PostgreSQL.`, ''];
  for (const e of r.entities) {
    const cols = e.attributes.map((a) => `  ${q(snake(a.name))} ${sqlType(a.type)}${a.pk || !a.nullable ? ' NOT NULL' : ''}${a.unique && !a.pk ? ' UNIQUE' : ''}`);
    const pks = e.attributes.filter((a) => a.pk).map((a) => q(snake(a.name)));
    if (pks.length) cols.push(`  PRIMARY KEY (${pks.join(', ')})`);
    for (const fk of r.foreignKeys.filter((f) => f.child === e.id)) {
      const parent = r.entities.find((p) => p.id === fk.parent)!;
      cols.push(`  FOREIGN KEY (${q(snake(fk.column))}) REFERENCES ${q(snake(parent.name))} (${q(snake(fk.parentColumn))})`);
    }
    if (e.doc) out.push(`-- ${comment(e.doc)}`);
    out.push(`CREATE TABLE ${q(snake(e.name))} (`, cols.join(',\n'), ');', '');
  }
  return out.join('\n');
}

const MERMAID_CARD: Record<ErCardinality, [string, string]> = {
  '1': ['||', '||'], '0..1': ['|o', 'o|'], '1..*': ['}|', '|{'], '0..*': ['}o', 'o{'],
};

export function erToMermaid(er: ErDiagram): string {
  const r = resolveEr(er);
  const name = (id: string) => snake(r.entities.find((e) => e.id === id)?.name ?? id).replace(/^(\d)/, '_$1');
  const out = ['erDiagram'];
  for (const e of r.entities) {
    out.push(`  ${name(e.id)} {`);
    for (const a of e.attributes) {
      const keys = [a.pk && 'PK', a.fk && 'FK', a.unique && !a.pk && 'UK'].filter(Boolean).join(',');
      out.push(`    ${a.type.replace(/\W/g, '') || 'string'} ${snake(a.name)}${keys ? ` ${keys}` : ''}`);
    }
    out.push('  }');
  }
  for (const rel of r.relationships) {
    out.push(`  ${name(rel.from)} ${MERMAID_CARD[rel.fromCard][0]}${rel.identifying ? '--' : '..'}${MERMAID_CARD[rel.toCard][1]} ${name(rel.to)} : "${(rel.label || 'se relaciona').replace(/"/g, "'")}"`);
  }
  return out.join('\n');
}

const PUML_CARD: Record<ErCardinality, string> = { '1': '||', '0..1': '|o', '1..*': '}|', '0..*': '}o' };
const PUML_CARD_R: Record<ErCardinality, string> = { '1': '||', '0..1': 'o|', '1..*': '|{', '0..*': 'o{' };

export function erToPlantUml(er: ErDiagram): string {
  const r = resolveEr(er);
  const n = (id: string) => snake(r.entities.find((e) => e.id === id)?.name ?? id);
  const out = ['@startuml', 'hide circle', 'skinparam linetype ortho'];
  for (const e of r.entities) {
    out.push(`entity "${e.name}" as ${snake(e.name)} {`);
    for (const a of e.attributes.filter((x) => x.pk)) out.push(`  *${snake(a.name)} : ${a.type} <<PK>>`);
    out.push('  --');
    for (const a of e.attributes.filter((x) => !x.pk)) out.push(`  ${a.nullable ? '' : '*'}${snake(a.name)} : ${a.type}${a.fk ? ' <<FK>>' : ''}`);
    out.push('}');
  }
  for (const rel of r.relationships) {
    out.push(`${n(rel.from)} ${PUML_CARD[rel.fromCard]}${rel.identifying ? '--' : '..'}${PUML_CARD_R[rel.toCard]} ${n(rel.to)}${rel.label ? ` : ${rel.label}` : ''}`);
  }
  out.push('@enduml');
  return out.join('\n');
}
