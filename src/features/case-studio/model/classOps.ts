import type { CaseProject, ClassElement, ClassRelation } from '../types';
import { uid } from './factory';

const mapClasses = (p: CaseProject, fn: (c: ClassElement[]) => ClassElement[]): CaseProject => ({
  ...p, classes: { ...p.classes, classes: fn(p.classes.classes) },
});

export const addClass = (p: CaseProject, cls: ClassElement) => mapClasses(p, (c) => [...c, cls]);

export const updateClass = (p: CaseProject, id: string, patch: Partial<ClassElement>) =>
  mapClasses(p, (c) => c.map((x) => (x.id === id ? { ...x, ...patch } : x)));

export const moveClasses = (p: CaseProject, moves: { id: string; position: { x: number; y: number } }[]) =>
  mapClasses(p, (c) => c.map((x) => {
    const m = moves.find((v) => v.id === x.id);
    return m ? { ...x, position: m.position } : x;
  }));

/** Quita la clase, sus relaciones y la vinculación de los participantes de secuencia. */
export function removeClass(p: CaseProject, id: string): CaseProject {
  return {
    ...p,
    classes: {
      classes: p.classes.classes.filter((c) => c.id !== id),
      relations: p.classes.relations.filter((r) => r.source !== id && r.target !== id),
    },
    sequences: p.sequences.map((s) => ({
      ...s, participants: s.participants.map((x) => (x.classId === id ? { ...x, classId: null } : x)),
    })),
  };
}

export function duplicateClass(p: CaseProject, id: string): { project: CaseProject; id: string | null } {
  const src = p.classes.classes.find((c) => c.id === id);
  if (!src) return { project: p, id: null };
  const copy: ClassElement = {
    ...structuredClone(src), id: uid('cls'), name: `${src.name}Copia`,
    position: { x: src.position.x + 40, y: src.position.y + 40 },
    attributes: src.attributes.map((a) => ({ ...a, id: uid('att') })),
    methods: src.methods.map((m) => ({ ...m, id: uid('met'), params: m.params.map((x) => ({ ...x, id: uid('par') })) })),
  };
  return { project: addClass(p, copy), id: copy.id };
}

export const addRelation = (p: CaseProject, r: ClassRelation): CaseProject => ({
  ...p, classes: { ...p.classes, relations: [...p.classes.relations, r] },
});

export const updateRelation = (p: CaseProject, id: string, patch: Partial<ClassRelation>): CaseProject => ({
  ...p, classes: { ...p.classes, relations: p.classes.relations.map((r) => (r.id === id ? { ...r, ...patch } : r)) },
});

export const removeRelation = (p: CaseProject, id: string): CaseProject => ({
  ...p, classes: { ...p.classes, relations: p.classes.relations.filter((r) => r.id !== id) },
});

/** Quita referencias a casos de uso que ya no existen. Devuelve el mismo objeto si no hay nada que limpiar. */
export function pruneUseCaseRefs(p: CaseProject): CaseProject {
  const ids = new Set(p.useCases.nodes.filter((n) => n.type === 'useCase').map((n) => n.id));
  const stale = (list: string[]) => list.some((x) => !ids.has(x));
  const dirty =
    p.requirements.some((r) => stale(r.useCaseIds)) ||
    p.classes.classes.some((c) => stale(c.useCaseIds)) ||
    p.sequences.some((s) => s.useCaseId && !ids.has(s.useCaseId));
  if (!dirty) return p;
  const keep = (list: string[]) => list.filter((x) => ids.has(x));
  return {
    ...p,
    requirements: p.requirements.map((r) => ({ ...r, useCaseIds: keep(r.useCaseIds) })),
    classes: { ...p.classes, classes: p.classes.classes.map((c) => ({ ...c, useCaseIds: keep(c.useCaseIds) })) },
    sequences: p.sequences.map((s) => (s.useCaseId && !ids.has(s.useCaseId) ? { ...s, useCaseId: null } : s)),
  };
}
