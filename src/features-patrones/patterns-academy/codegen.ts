import { mname } from './validate';
import type { PClass, PDiagram } from './types';

const camel = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (s: string) => (/[aeiou]$/i.test(s) ? s + 's' : s + 'es');
const method = (m: string) => m.trim().replace(/[^A-Za-z0-9_$]/g, '');

/** TypeScript equivalente al diagrama (válido con tsc --strict). */
export function toTypeScript(d: PDiagram): string {
  const byId = new Map(d.classes.map((c) => [c.id, c]));
  const out: string[] = [];
  const order = [...d.classes].sort((a, b) => Number(b.kind === 'interface') - Number(a.kind === 'interface') || Number(b.kind === 'abstract') - Number(a.kind === 'abstract'));
  const noop = new Set<string>();
  for (const c of order) {
    const ms = [...new Set(c.methods.map(method).filter(Boolean))];
    const parents = d.links.filter((l) => l.from === c.id && l.kind === 'inherit').map((l) => byId.get(l.to)!).filter(Boolean);
    const itfs = d.links.filter((l) => l.from === c.id && l.kind === 'implement').map((l) => byId.get(l.to)!).filter(Boolean);
    if (c.kind === 'interface') {
      const ext = parents.length ? ` extends ${parents.map((p) => p.name).join(', ')}` : '';
      out.push(`export interface ${c.name}${ext} {\n${ms.map((m) => `  ${m}(): void;`).join('\n')}\n}`);
      continue;
    }
    const fields = d.links.filter((l) => l.from === c.id && l.kind === 'assoc').map((l) => ({ l, t: byId.get(l.to)! })).filter((x) => x.t);
    const ext = parents.length ? ` extends ${parents[0].name}` : '';
    const imp = itfs.length ? ` implements ${itfs.map((i) => i.name).join(', ')}` : '';
    const deps = d.links.filter((l) => l.from === c.id && l.kind === 'depend').map((l) => byId.get(l.to)?.name).filter(Boolean);
    const lines: string[] = [];
    for (const { l, t } of fields) lines.push(l.many ? `  private readonly ${plural(camel(t.name))}: ${t.name}[] = [];` : `  constructor(private readonly ${camel(t.name)}: ${t.name}) {${parents.length ? ' super(); ' : ''}}`.replace(/ \{\s*\}$/, ' {}'));
    const ctorCount = lines.filter((x) => x.includes('constructor')).length;
    if (ctorCount > 1) { /* varios campos: se dejan como propiedades */
      lines.length = 0;
      for (const { t } of fields) lines.push(`  private readonly ${camel(t.name)}!: ${t.name};`);
    }
    for (const a of c.attrs.map(method).filter(Boolean)) lines.push(`  ${a}: unknown = undefined;`);
    const abs = c.kind === 'abstract';
    for (const m of ms) lines.push(abs ? `  abstract ${m}(): void;` : `  ${m}(): void {\n${deps.length ? `    // usa: ${deps.join(', ')}\n` : ''}    // TODO\n  }`);
    // un abstracto/clase que hereda de un abstracto debe dar cuerpo a sus métodos abstractos
    if (!abs && parents[0]?.kind === 'abstract') for (const m of parents[0].methods.map(method)) if (!ms.map(mname).includes(mname(m))) lines.push(`  ${m}(): void {}`);
    void noop;
    out.push(`export ${abs ? 'abstract ' : ''}class ${c.name}${ext}${imp} {\n${lines.join('\n')}\n}`);
  }
  return out.join('\n\n') + '\n';
}
