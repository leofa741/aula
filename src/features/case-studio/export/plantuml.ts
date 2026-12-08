import type { ClassDiagram, SequenceDiagram, SeqItem, Visibility } from '../types';

const q = (s: string) => s.replace(/"/g, "'").replace(/\n/g, ' ');
const VIS: Record<Visibility, string> = { '+': '+', '-': '-', '#': '#', '~': '~' };

export function classesToPlantUml(d: ClassDiagram, title: string): string {
  const alias = new Map(d.classes.map((c, i) => [c.id, `c${i + 1}`]));
  const out = ['@startuml', `title ${q(title)}`, 'skinparam classAttributeIconSize 0'];
  for (const c of d.classes) {
    const a = alias.get(c.id)!;
    const st = c.stereotype ? ` <<${q(c.stereotype)}>>` : '';
    const kw = c.kind === 'interface' ? 'interface' : c.kind === 'enum' ? 'enum' : c.kind === 'abstract' ? 'abstract class' : 'class';
    out.push(`${kw} "${q(c.name)}" as ${a}${st} {`);
    if (c.kind === 'enum') c.literals.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => out.push(`  ${l}`));
    else {
      c.attributes.forEach((x) => out.push(`  ${x.isStatic ? '{static} ' : ''}${VIS[x.visibility]} ${x.name} : ${x.type}${x.defaultValue ? ` = ${x.defaultValue}` : ''}`));
      c.methods.forEach((m) => out.push(`  ${m.isStatic ? '{static} ' : ''}${m.isAbstract ? '{abstract} ' : ''}${VIS[m.visibility]} ${m.name}(${m.params.map((p) => `${p.name} : ${p.type}`).join(', ')}) : ${m.returnType}`));
    }
    out.push('}');
  }
  for (const r of d.relations) {
    const s = alias.get(r.source);
    const t = alias.get(r.target);
    if (!s || !t) continue;
    const sm = r.sourceMultiplicity ? ` "${q(r.sourceMultiplicity)}"` : '';
    const tm = r.targetMultiplicity ? ` "${q(r.targetMultiplicity)}" ` : ' ';
    const label = r.label ? ` : ${q(r.label)}` : '';
    if (r.kind === 'generalization') out.push(`${t} <|-- ${s}${label}`);
    else if (r.kind === 'realization') out.push(`${t} <|.. ${s}${label}`);
    else if (r.kind === 'composition') out.push(`${s}${sm} *--${tm}${t}${label}`);
    else if (r.kind === 'aggregation') out.push(`${s}${sm} o--${tm}${t}${label}`);
    else if (r.kind === 'dependency') out.push(`${s}${sm} ..>${tm}${t}${label}`);
    else out.push(`${s}${sm} ${r.directed ? '-->' : '--'}${tm}${t}${label}`);
  }
  out.push('@enduml');
  return out.join('\n');
}

export function sequenceToPlantUml(seq: SequenceDiagram, numbering = true): string {
  const alias = new Map(seq.participants.map((p, i) => [p.id, `p${i + 1}`]));
  const out = ['@startuml', `title ${q(seq.name)}`, ...(numbering ? ['autonumber'] : [])];
  for (const p of seq.participants) {
    const kw = p.kind === 'actor' ? 'actor' : p.kind === 'boundary' ? 'boundary' : p.kind === 'control' ? 'control'
      : p.kind === 'entity' ? 'entity' : p.kind === 'repository' ? 'database' : 'participant';
    out.push(`${kw} "${q(p.name)}" as ${alias.get(p.id)}`);
  }
  const walk = (items: SeqItem[], pad: string) => {
    for (const it of items) {
      if (it.type === 'message') {
        const a = alias.get(it.from);
        const b = alias.get(it.to);
        const arrow = it.kind === 'return' ? '-->' : it.kind === 'async' ? '->>' : '->';
        if (it.kind === 'create') out.push(`${pad}create ${b}`);
        out.push(`${pad}${a} ${arrow} ${b} : ${q(it.label)}`);
        if (it.kind === 'destroy') out.push(`${pad}destroy ${b}`);
      } else if (it.type === 'note') out.push(`${pad}note over ${alias.get(it.over)} : ${q(it.text)}`);
      else {
        it.operands.forEach((o, i) => {
          const sep = it.op === 'par' ? 'else' : 'else';
          out.push(i === 0 ? `${pad}${it.op} ${q(o.guard)}` : `${pad}${sep} ${q(o.guard)}`);
          walk(o.items, pad + '  ');
        });
        out.push(`${pad}end`);
      }
    }
  };
  walk(seq.items, '');
  out.push('@enduml');
  return out.join('\n');
}
