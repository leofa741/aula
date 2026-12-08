import type { CaseProject, ClassElement, Visibility } from '../types';
import { toXmi as useCaseXmi } from '../../use-case-editor/export/xmi';
import { escapeXml as x } from '../../use-case-editor/export/text';
import { supertypes } from '../model/classRules';

const VIS: Record<Visibility, string> = { '+': 'public', '-': 'private', '#': 'protected', '~': 'package' };
const PRIMITIVES: Record<string, string> = {
  string: 'String', text: 'String', int: 'Integer', integer: 'Integer', long: 'Integer', boolean: 'Boolean', bool: 'Boolean',
  double: 'Real', float: 'Real', decimal: 'Real', number: 'Real',
};

/** XMI 2.1 con los casos de uso y el modelo de clases. Las posiciones no se incluyen. */
export function toXmiProject(project: CaseProject): string {
  const { classes, relations } = project.classes;
  const id = new Map<string, string>();
  classes.forEach((c, i) => id.set(c.id, `EAID_K${i + 1}`));
  const byName = new Map(classes.map((c) => [c.name, c]));

  const typeRef = (t: string) => {
    const cls = byName.get(t.trim());
    return cls ? ` type="${id.get(cls.id)}"` : '';
  };
  const primitive = (t: string) => {
    const p = PRIMITIVES[t.trim().toLowerCase()];
    return p && !byName.has(t.trim()) ? `<type xmi:type="uml:PrimitiveType" href="http://schema.omg.org/spec/UML/2.1/uml.xml#${p}"/>` : '';
  };

  const element = (c: ClassElement): string => {
    const cid = id.get(c.id)!;
    const type = c.kind === 'interface' ? 'uml:Interface' : c.kind === 'enum' ? 'uml:Enumeration' : 'uml:Class';
    let body = c.doc ? `<ownedComment xmi:type="uml:Comment" xmi:id="${cid}_doc" body="${x(c.doc)}"><annotatedElement xmi:idref="${cid}"/></ownedComment>` : '';
    const { bases, interfaces } = supertypes(c, classes, relations);
    for (const [i, g] of [...bases, ...interfaces.filter(() => c.kind === 'interface')].entries())
      body += `<generalization xmi:type="uml:Generalization" xmi:id="${cid}_g${i}" general="${id.get(g.id)}"/>`;
    if (c.kind !== 'interface')
      for (const [i, g] of interfaces.entries())
        body += `<interfaceRealization xmi:type="uml:InterfaceRealization" xmi:id="${cid}_r${i}" client="${cid}" supplier="${id.get(g.id)}" contract="${id.get(g.id)}"/>`;
    if (c.kind === 'enum') {
      c.literals.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
        body += `<ownedLiteral xmi:type="uml:EnumerationLiteral" xmi:id="${cid}_l${i}" name="${x(l)}"/>`;
      });
    } else {
      c.attributes.forEach((a, i) => {
        body += `<ownedAttribute xmi:type="uml:Property" xmi:id="${cid}_a${i}" name="${x(a.name)}" visibility="${VIS[a.visibility]}"${a.isStatic ? ' isStatic="true"' : ''}${a.isReadOnly ? ' isReadOnly="true"' : ''}${typeRef(a.type)}>` +
          primitive(a.type) +
          (a.defaultValue ? `<defaultValue xmi:type="uml:LiteralString" xmi:id="${cid}_a${i}_v" value="${x(a.defaultValue)}"/>` : '') + `</ownedAttribute>`;
      });
      c.methods.forEach((m, i) => {
        const params = m.params.map((p, j) => `<ownedParameter xmi:type="uml:Parameter" xmi:id="${cid}_m${i}_p${j}" name="${x(p.name)}" direction="in"${typeRef(p.type)}>${primitive(p.type)}</ownedParameter>`).join('');
        const ret = m.returnType && m.returnType !== 'void'
          ? `<ownedParameter xmi:type="uml:Parameter" xmi:id="${cid}_m${i}_r" direction="return"${typeRef(m.returnType)}>${primitive(m.returnType)}</ownedParameter>` : '';
        body += `<ownedOperation xmi:type="uml:Operation" xmi:id="${cid}_m${i}" name="${x(m.name)}" visibility="${VIS[m.visibility]}"${m.isStatic ? ' isStatic="true"' : ''}${m.isAbstract ? ' isAbstract="true"' : ''}>${params}${ret}</ownedOperation>`;
      });
    }
    return `<packagedElement xmi:type="${type}" xmi:id="${cid}" name="${x(c.name)}"${c.kind === 'abstract' ? ' isAbstract="true"' : ''}>${body}</packagedElement>`;
  };

  const links = relations.map((r, i) => {
    const rid = `EAID_KR${i + 1}`;
    if (r.kind === 'dependency')
      return `<packagedElement xmi:type="uml:Dependency" xmi:id="${rid}" name="${x(r.label)}" client="${id.get(r.source)}" supplier="${id.get(r.target)}"/>`;
    if (r.kind !== 'association' && r.kind !== 'aggregation' && r.kind !== 'composition') return '';
    const agg = r.kind === 'composition' ? ' aggregation="composite"' : r.kind === 'aggregation' ? ' aggregation="shared"' : '';
    const bound = (m: string) => {
      const [lo, hi] = m.includes('..') ? m.split('..') : [m === '*' ? '0' : m, m];
      return (lo ? `<lowerValue xmi:type="uml:LiteralInteger" xmi:id="@@_lo" value="${x(lo)}"/>` : '') + (hi ? `<upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="@@_hi" value="${x(hi)}"/>` : '');
    };
    const end = (suffix: string, cls: string, role: string, mult: string, extra = '') =>
      `<ownedEnd xmi:type="uml:Property" xmi:id="${rid}_${suffix}" name="${x(role)}" association="${rid}" type="${id.get(cls)}"${extra}>${bound(mult).replace(/@@/g, `${rid}_${suffix}`)}</ownedEnd>`;
    return `<packagedElement xmi:type="uml:Association" xmi:id="${rid}" name="${x(r.label)}"><memberEnd xmi:idref="${rid}_src"/><memberEnd xmi:idref="${rid}_dst"/>` +
      end('src', r.source, r.sourceRole, r.sourceMultiplicity, agg) + end('dst', r.target, r.targetRole, r.targetMultiplicity, r.directed ? '' : '') + `</packagedElement>`;
  }).join('');

  const block = `<packagedElement xmi:type="uml:Package" xmi:id="EAID_CLASSES" name="Modelo de clases">${classes.map(element).join('')}${links}</packagedElement>\n`;
  return useCaseXmi(project.useCases).replace('</uml:Model>', `${block}</uml:Model>`).replace(/name="[^"]*"/, `name="${x(project.meta.name)}"`);
}
