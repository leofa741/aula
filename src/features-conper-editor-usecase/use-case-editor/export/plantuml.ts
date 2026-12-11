import type { UcDocument, UcNode } from '../types';
import { ownerBoundary } from '../model/geometry';

const q = (s: string) => s.replace(/"/g, "'").replace(/\n/g, ' ');

export function toPlantUml(doc: UcDocument): string {
  const alias = new Map(doc.nodes.map((n, i) => [n.id, `e${i + 1}`]));
  const out = ['@startuml', `title ${q(doc.name)}`, 'left to right direction'];

  const declare = (n: UcNode, indent: string) => {
    const a = alias.get(n.id)!;
    const st = n.data.stereotype ? ` <<${q(n.data.stereotype)}>>` : '';
    if (n.type === 'actor') out.push(`${indent}actor "${q(n.data.name)}" as ${a}${st}`);
    else if (n.type === 'useCase') out.push(`${indent}usecase "${q(n.data.name)}" as ${a}${st}`);
    else if (n.type === 'note') out.push(`${indent}note "${q(n.data.description || n.data.name)}" as ${a}`);
    else {
      out.push(`${indent}rectangle "${q(n.data.name)}" as ${a} {`);
      doc.nodes.filter((c) => ownerBoundary(c, doc.nodes)?.id === n.id).forEach((c) => declare(c, `${indent}  `));
      out.push(`${indent}}`);
    }
  };
  doc.nodes.filter((n) => !ownerBoundary(n, doc.nodes)).forEach((n) => declare(n, ''));

  for (const e of doc.edges) {
    const a = alias.get(e.source);
    const b = alias.get(e.target);
    const d = e.data!;
    const label = d.label ? ` : ${q(d.label)}` : '';
    if (d.kind === 'association') out.push(`${a} -- ${b}${label}`);
    else if (d.kind === 'generalization') out.push(`${a} --|> ${b}${label}`);
    else if (d.kind === 'anchor') out.push(`${a} .. ${b}`);
    else {
      const condition = d.condition ? ` [${q(d.condition)}]` : '';
      out.push(`${a} ..> ${b} : <<${d.kind}>>${condition}`);
    }
  }
  out.push('@enduml');
  return out.join('\n');
}
