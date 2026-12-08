import type { ClassElement, ClassRelation, ClassRelationKind } from '../types';

/** Motivo por el que la relación no es válida, o null. */
export function checkClassRelation(
  kind: ClassRelationKind,
  source: ClassElement,
  target: ClassElement,
  relations: ClassRelation[],
): string | null {
  if (source.id === target.id) return 'Una clase no puede relacionarse consigo misma en este editor.';
  const isIface = (c: ClassElement) => c.kind === 'interface';
  if (kind === 'generalization') {
    if (source.kind === 'enum' || target.kind === 'enum') return 'Las enumeraciones no admiten herencia.';
    if (isIface(source) !== isIface(target))
      return isIface(target) ? 'Una clase implementa una interfaz: usa «Realización».' : 'Una interfaz no puede heredar de una clase.';
  }
  if (kind === 'realization') {
    if (!isIface(target)) return 'La realización apunta a una interfaz.';
    if (source.kind === 'enum' || isIface(source)) return 'Solo una clase puede implementar una interfaz.';
  }
  if ((kind === 'association' || kind === 'aggregation' || kind === 'composition') && source.kind === 'enum' && target.kind !== 'enum')
    return 'Una enumeración no puede tener asociaciones hacia otras clases.';
  if ((kind === 'aggregation' || kind === 'composition') && isIface(source))
    return 'Una interfaz no puede ser el «todo» de una agregación o composición.';

  const symmetric = kind === 'association';
  const duplicated = relations.some(
    (r) =>
      r.kind === kind &&
      ((r.source === source.id && r.target === target.id) || (symmetric && r.source === target.id && r.target === source.id)),
  );
  if (duplicated) return 'Esa relación ya existe.';
  if ((kind === 'generalization' || kind === 'realization') && inherits(target.id, source.id, relations))
    return 'La herencia crearía un ciclo.';
  return null;
}

function inherits(from: string, to: string, relations: ClassRelation[]): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    relations.forEach((r) => {
      if (r.source === id && (r.kind === 'generalization' || r.kind === 'realization')) stack.push(r.target);
    });
  }
  return false;
}

/** Clases base (generalización) e interfaces (realización o interfaz que hereda) de una clase. */
export function supertypes(cls: ClassElement, classes: ClassElement[], relations: ClassRelation[]) {
  const byId = new Map(classes.map((c) => [c.id, c]));
  const bases: ClassElement[] = [];
  const interfaces: ClassElement[] = [];
  for (const r of relations) {
    if (r.source !== cls.id) continue;
    const t = byId.get(r.target);
    if (!t) continue;
    if (r.kind === 'generalization') (t.kind === 'interface' ? interfaces : bases).push(t);
    else if (r.kind === 'realization') interfaces.push(t);
  }
  return { bases, interfaces };
}
