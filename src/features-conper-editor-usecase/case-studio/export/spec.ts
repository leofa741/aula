import type { CaseProject, ClassElement, Requirement, SequenceDiagram } from '../types';
import { lines } from '../../use-case-editor/export/text';
import { ownerBoundary } from '../../use-case-editor/model/geometry';
import { flattenMessages } from '../model/sequenceTree';

export interface SpecUseCase {
  id: string; code: string; name: string; description: string; system: string; actors: string[];
  status: string; priority: string; complexity: string; version: string; author: string;
  relations: string[]; preconditions: string[]; postconditions: string[]; extensionPoints: string[];
  scenarios: { type: string; name: string; steps: string[] }[];
  requirements: string[]; classes: string[]; sequences: SequenceDiagram[];
}

export interface Spec {
  project: CaseProject;
  actors: { name: string; description: string; useCases: string[] }[];
  functional: Requirement[];
  nonFunctional: Requirement[];
  useCases: SpecUseCase[];
  classes: { cls: ClassElement; relations: string[]; useCases: string[] }[];
  matrix: { columns: { code: string; name: string }[]; rows: { req: Requirement; cells: boolean[] }[] };
  today: string;
}

export function buildSpec(project: CaseProject, today = new Date().toISOString().slice(0, 10)): Spec {
  const { nodes, edges } = project.useCases;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const name = (id: string) => byId.get(id)?.data.name || '?';
  const classById = new Map(project.classes.classes.map((c) => [c.id, c]));

  const ucNodes = nodes.filter((n) => n.type === 'useCase');
  const codes = new Map(ucNodes.map((n, i) => [n.id, `CU-${String(i + 1).padStart(2, '0')}`]));

  const useCases: SpecUseCase[] = ucNodes.map((u) => {
    const d = u.data;
    const actors = edges.filter((e) => e.data?.kind === 'association' && (e.source === u.id || e.target === u.id))
      .map((e) => name(e.source === u.id ? e.target : e.source));
    const relations = edges.filter((e) => e.source === u.id && ['include', 'extend', 'generalization'].includes(e.data!.kind)).map((e) => {
      const verb = { include: 'Incluye', extend: 'Extiende', generalization: 'Especializa' }[e.data!.kind as 'include' | 'extend' | 'generalization'];
      return `${verb} ${name(e.target)}${e.data!.condition ? ` (si: ${e.data!.condition})` : ''}`;
    });
    return {
      id: u.id, code: codes.get(u.id)!, name: d.name, description: d.description, system: ownerBoundary(u, nodes)?.data.name ?? '',
      actors, status: d.status, priority: d.priority, complexity: d.complexity, version: d.version, author: d.author, relations,
      preconditions: lines(d.preconditions), postconditions: lines(d.postconditions), extensionPoints: lines(d.extensionPoints),
      scenarios: d.scenarios.map((s) => ({ type: s.type, name: s.name, steps: lines(s.steps) })),
      requirements: project.requirements.filter((r) => r.useCaseIds.includes(u.id)).map((r) => r.code),
      classes: project.classes.classes.filter((c) => c.useCaseIds.includes(u.id)).map((c) => c.name),
      sequences: project.sequences.filter((s) => s.useCaseId === u.id),
    };
  });

  const actors = nodes.filter((n) => n.type === 'actor').map((a) => ({
    name: a.data.name, description: a.data.description,
    useCases: edges.filter((e) => e.data?.kind === 'association' && (e.source === a.id || e.target === a.id))
      .map((e) => name(e.source === a.id ? e.target : e.source)),
  }));

  const classes = project.classes.classes.map((cls) => ({
    cls,
    relations: project.classes.relations.filter((r) => r.source === cls.id || r.target === cls.id).map((r) => {
      const other = classById.get(r.source === cls.id ? r.target : r.source)?.name ?? '?';
      const dir = r.source === cls.id ? '→' : '←';
      const mult = r.source === cls.id ? r.targetMultiplicity : r.sourceMultiplicity;
      return `${r.kind} ${dir} ${other}${mult ? ` [${mult}]` : ''}${r.label ? ` (${r.label})` : ''}`;
    }),
    useCases: cls.useCaseIds.map(name),
  }));

  return {
    project, actors, useCases, classes, today,
    functional: project.requirements.filter((r) => r.kind === 'functional'),
    nonFunctional: project.requirements.filter((r) => r.kind === 'non-functional'),
    matrix: {
      columns: useCases.map((u) => ({ code: u.code, name: u.name })),
      rows: project.requirements.map((req) => ({ req, cells: ucNodes.map((u) => req.useCaseIds.includes(u.id)) })),
    },
  };
}

/** Tabla de mensajes de una secuencia para la documentación. */
export function messageTable(seq: SequenceDiagram) {
  const name = (id: string) => seq.participants.find((p) => p.id === id)?.name ?? '?';
  let n = 0;
  return flattenMessages(seq.items).map((m) => ({
    n: m.kind === 'return' ? '' : String(++n), from: name(m.from), to: name(m.to), kind: m.kind, label: m.label, doc: m.doc,
  }));
}
