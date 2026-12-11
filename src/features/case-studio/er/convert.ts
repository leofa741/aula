import type { CaseProject, ClassElement, ClassRelation } from '../types';
import { createAttribute, createClass, createRelation } from '../model/factory';
import { toPascal, toCamel } from '../model/naming';
import { isMany } from './model';
import type { ErCardinality } from './types';

const mult = (c: ErCardinality) => (c === '0..*' ? '*' : c);
const CLASS_TYPE: Record<string, string> = { json: 'any', integer: 'int' };

/**
 * Convierte el diagrama ER en clases de entidad y asociaciones.
 * Las claves foráneas se omiten (la relación las reemplaza) y las N:M quedan como asociación directa.
 */
export function erToClasses(project: CaseProject): { project: CaseProject; created: number; updated: number; relations: number } {
  const classes: ClassElement[] = project.classes.classes.map((c) => ({ ...c, attributes: [...c.attributes] }));
  const relations: ClassRelation[] = [...project.classes.relations];
  let created = 0;
  let updated = 0;
  let rels = 0;
  const baseX = classes.length ? Math.max(...classes.map((c) => c.position.x)) + 320 : 40;
  const cols = Math.max(1, Math.ceil(Math.sqrt(project.er.entities.length)));
  const idMap = new Map<string, ClassElement>();

  project.er.entities.forEach((e, i) => {
    const name = toPascal(e.name) || 'Entidad';
    let cls = classes.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!cls) {
      cls = createClass('class', { x: baseX + (i % cols) * 300, y: 40 + Math.floor(i / cols) * 260 }, name);
      cls.stereotype = 'entity';
      cls.doc = e.doc || `Entidad «${e.name}».`;
      classes.push(cls);
      created++;
    } else updated++;
    for (const a of e.attributes) {
      if (a.fk) continue;
      const attrName = toCamel(a.name) || a.name;
      if (cls.attributes.some((x) => x.name === attrName)) continue;
      cls.attributes.push(createAttribute({ name: attrName, type: CLASS_TYPE[a.type] ?? a.type, doc: [a.doc, a.pk && 'Clave primaria', a.unique && 'Único'].filter(Boolean).join('. ') }));
    }
    idMap.set(e.id, cls);
  });

  for (const r of project.er.relationships) {
    const a = idMap.get(r.from);
    const b = idMap.get(r.to);
    if (!a || !b || a === b) continue;
    if (relations.some((x) => (x.source === a.id && x.target === b.id) || (x.source === b.id && x.target === a.id))) continue;
    const whole = r.identifying && !(isMany(r.fromCard) && isMany(r.toCard));
    // En una composición el «todo» (lado 1) es el origen
    const flip = whole && isMany(r.fromCard) && !isMany(r.toCard);
    const [src, dst, sm, dm] = flip ? [b, a, r.toCard, r.fromCard] : [a, b, r.fromCard, r.toCard];
    relations.push({
      ...createRelation(whole ? 'composition' : 'association', src.id, dst.id),
      label: r.label, sourceMultiplicity: mult(sm), targetMultiplicity: mult(dm),
    });
    rels++;
  }
  return { project: { ...project, classes: { classes, relations } }, created, updated, relations: rels };
}
