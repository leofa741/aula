import type { UcDocument, UcNode } from '../types';
import { ownerBoundary } from '../model/geometry';
import { escapeXml as x, lines } from './text';

function documentation(node: UcNode): string {
  const d = node.data;
  const parts = [
    d.description,
    d.preconditions && `Precondiciones: ${d.preconditions}`,
    d.postconditions && `Postcondiciones: ${d.postconditions}`,
    ...d.scenarios.map((s) => `${s.type} - ${s.name}:\n${lines(s.steps).map((l, i) => `${i + 1}. ${l}`).join('\n')}`),
  ].filter(Boolean);
  return parts.join('\n\n');
}

const comment = (id: string, body: string, annotated: string) =>
  body ? `<ownedComment xmi:type="uml:Comment" xmi:id="${id}_doc" body="${x(body)}"><annotatedElement xmi:idref="${annotated}"/></ownedComment>` : '';

/**
 * XMI 2.1 / UML 2.1 con los elementos y relaciones del modelo.
 * No incluye la posición de las figuras.
 */
export function toXmi(doc: UcDocument): string {
  const ids = new Map<string, string>();
  [...doc.nodes, ...doc.edges].forEach((el, i) => ids.set(el.id, `EAID_${i + 1}`));
  const id = (key: string) => ids.get(key)!;
  const pointId = (nodeId: string, index: number) => `${id(nodeId)}_ep${index}`;

  const element = (n: UcNode): string => {
    if (n.type === 'boundary') {
      const children = doc.nodes.filter((c) => ownerBoundary(c, doc.nodes)?.id === n.id);
      return `<packagedElement xmi:type="uml:Package" xmi:id="${id(n.id)}" name="${x(n.data.name)}">` +
        comment(id(n.id), documentation(n), id(n.id)) + children.map(element).join('') + `</packagedElement>`;
    }
    if (n.type === 'note') {
      return `<ownedComment xmi:type="uml:Comment" xmi:id="${id(n.id)}" body="${x(n.data.description || n.data.name)}">` +
        doc.edges
          .filter((e) => e.data?.kind === 'anchor' && (e.source === n.id || e.target === n.id))
          .map((e) => `<annotatedElement xmi:idref="${id(e.source === n.id ? e.target : e.source)}"/>`)
          .join('') +
        `</ownedComment>`;
    }
    let body = comment(id(n.id), documentation(n), id(n.id));
    const out = doc.edges.filter((e) => e.source === n.id);
    for (const e of out) {
      if (e.data?.kind === 'generalization')
        body += `<generalization xmi:type="uml:Generalization" xmi:id="${id(e.id)}" general="${id(e.target)}"/>`;
    }
    if (n.type === 'useCase') {
      lines(n.data.extensionPoints).forEach((p, i) => {
        body += `<extensionPoint xmi:type="uml:ExtensionPoint" xmi:id="${pointId(n.id, i)}" name="${x(p)}"/>`;
      });
      for (const e of out) {
        if (e.data?.kind === 'include')
          body += `<include xmi:type="uml:Include" xmi:id="${id(e.id)}" addition="${id(e.target)}"/>`;
        if (e.data?.kind === 'extend') {
          const base = doc.nodes.find((c) => c.id === e.target)!;
          const index = lines(base.data.extensionPoints).indexOf(e.data.extensionPoint);
          body += `<extend xmi:type="uml:Extend" xmi:id="${id(e.id)}" extendedCase="${id(e.target)}">` +
            (e.data.condition
              ? `<condition xmi:type="uml:Constraint" xmi:id="${id(e.id)}_cond"><specification xmi:type="uml:OpaqueExpression" xmi:id="${id(e.id)}_expr" body="${x(e.data.condition)}"/></condition>`
              : '') +
            (index >= 0 ? `<extensionLocation xmi:idref="${pointId(base.id, index)}"/>` : '') +
            `</extend>`;
        }
      }
    }
    const type = n.type === 'actor' ? 'uml:Actor' : 'uml:UseCase';
    return `<packagedElement xmi:type="${type}" xmi:id="${id(n.id)}" name="${x(n.data.name)}">${body}</packagedElement>`;
  };

  const associations = doc.edges
    .filter((e) => e.data?.kind === 'association')
    .map((e) => {
      const a = id(e.id);
      const end = (suffix: string, nodeId: string) =>
        `<ownedEnd xmi:type="uml:Property" xmi:id="${a}_${suffix}" association="${a}" type="${id(nodeId)}"/>`;
      return `<packagedElement xmi:type="uml:Association" xmi:id="${a}" name="${x(e.data!.label)}">` +
        `<memberEnd xmi:idref="${a}_src"/><memberEnd xmi:idref="${a}_dst"/>` +
        end('src', e.source) + end('dst', e.target) + `</packagedElement>`;
    })
    .join('');

  const roots = doc.nodes.filter((n) => !ownerBoundary(n, doc.nodes));

  return `<?xml version="1.0" encoding="UTF-8"?>
<xmi:XMI xmi:version="2.1" xmlns:xmi="http://schema.omg.org/spec/XMI/2.1" xmlns:uml="http://schema.omg.org/spec/UML/2.1">
<uml:Model xmi:type="uml:Model" xmi:id="EA_Model" name="${x(doc.name)}">
${roots.map(element).join('\n')}
${associations}
</uml:Model>
</xmi:XMI>`;
}
