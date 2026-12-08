import type { ClassDiagram, SequenceDiagram, SeqItem } from '../types';

const id = (s: string, fallback: string) => s.replace(/[^A-Za-z0-9_]/g, '_').replace(/^(?=[0-9])/, '_') || fallback;
const txt = (s: string) => s.replace(/[;#\n]/g, ' ').replace(/"/g, "'");

export function classesToMermaid(d: ClassDiagram): string {
  const name = new Map(d.classes.map((c, i) => [c.id, id(c.name, `Clase${i + 1}`)]));
  const out = ['classDiagram'];
  for (const c of d.classes) {
    out.push(`class ${name.get(c.id)} {`);
    const note = c.kind === 'interface' ? 'interface' : c.kind === 'enum' ? 'enumeration' : c.kind === 'abstract' ? 'abstract' : c.stereotype.trim();
    if (note) out.push(`  <<${txt(note)}>>`);
    if (c.kind === 'enum') c.literals.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => out.push(`  ${id(l, 'VALOR')}`));
    else {
      c.attributes.forEach((a) => out.push(`  ${a.visibility}${id(a.name, 'campo')} : ${txt(a.type).replace(/[<>]/g, '')}`));
      c.methods.forEach((m) => out.push(`  ${m.visibility}${id(m.name, 'metodo')}(${m.params.map((p) => `${id(p.name, 'a')} ${txt(p.type).replace(/[<>]/g, '')}`).join(', ')}) ${txt(m.returnType).replace(/[<>]/g, '')}`));
    }
    out.push('}');
  }
  for (const r of d.relations) {
    const s = name.get(r.source);
    const t = name.get(r.target);
    if (!s || !t) continue;
    const sm = r.sourceMultiplicity ? ` "${txt(r.sourceMultiplicity)}"` : '';
    const tm = r.targetMultiplicity ? ` "${txt(r.targetMultiplicity)}"` : '';
    const label = r.label ? ` : ${txt(r.label)}` : '';
    if (r.kind === 'generalization') out.push(`${t} <|-- ${s}${label}`);
    else if (r.kind === 'realization') out.push(`${t} <|.. ${s}${label}`);
    else if (r.kind === 'composition') out.push(`${s}${sm} *--${tm} ${t}${label}`);
    else if (r.kind === 'aggregation') out.push(`${s}${sm} o--${tm} ${t}${label}`);
    else if (r.kind === 'dependency') out.push(`${s}${sm} ..>${tm} ${t}${label}`);
    else out.push(`${s}${sm} ${r.directed ? '-->' : '--'}${tm} ${t}${label}`);
  }
  return out.join('\n');
}

export function sequenceToMermaid(seq: SequenceDiagram, numbering = true): string {
  const alias = new Map(seq.participants.map((p, i) => [p.id, `p${i + 1}`]));
  const out = ['sequenceDiagram', ...(numbering ? ['  autonumber'] : [])];
  for (const p of seq.participants) out.push(`  ${p.kind === 'actor' ? 'actor' : 'participant'} ${alias.get(p.id)} as ${txt(p.name)}`);
  const walk = (items: SeqItem[], pad: string) => {
    for (const it of items) {
      if (it.type === 'message') {
        const a = alias.get(it.from);
        const b = alias.get(it.to);
        if (it.kind === 'create') out.push(`${pad}create participant ${b}`);
        const arrow = it.kind === 'return' ? '-->>' : it.kind === 'async' ? '-)' : '->>';
        out.push(`${pad}${a}${arrow}${b}: ${txt(it.label) || ' '}`);
        if (it.kind === 'destroy') out.push(`${pad}destroy ${b}`);
      } else if (it.type === 'note') out.push(`${pad}Note over ${alias.get(it.over)}: ${txt(it.text)}`);
      else {
        it.operands.forEach((o, i) => {
          const word = i === 0 ? it.op : it.op === 'par' ? 'and' : 'else';
          out.push(`${pad}${word} ${txt(o.guard)}`);
          walk(o.items, pad + '  ');
        });
        out.push(`${pad}end`);
      }
    }
  };
  walk(seq.items, '  ');
  return out.join('\n');
}
