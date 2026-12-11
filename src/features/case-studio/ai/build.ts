import type { CaseProject, ClassElement, RequirementKind } from '../types';
import { NFR_CATEGORIES } from '../types';
import type { Level, Scenario } from '../../use-case-editor/types';
import { createEdge, createNode } from '../../use-case-editor/model/factory';
import { createAttribute, createRequirement, emptyProject, uid } from '../model/factory';
import { generateFromUseCase } from '../model/generate/fromUseCase';
import { suggestEntities } from '../model/generate/suggestEntities';
import { stripAccents, toCamel, toPascal } from '../model/naming';
import { autoLayoutEr, createErAttribute, createErEntity, createErRelationship } from '../er/model';
import { erToClasses } from '../er/convert';
import { ER_CARDINALITIES, ER_TYPES, type ErCardinality } from '../er/types';
import { LIMITS, type Analysis, type AnalysisUseCase, type ErOutput, type GenerationSettings } from './types';

/* ───────── Saneamiento: la salida del modelo es un dato no confiable ───────── */
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 600) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '');
const strs = (v: unknown, n = 30, max = 400) => (Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : []);
const arr = (v: unknown, n: number): any[] => (Array.isArray(v) ? v.filter(isObj).slice(0, n) : []);
const norm = (s: string) => stripAccents(s).toLowerCase().replace(/\s+/g, ' ').trim();
const level = (v: unknown): Level => (v === 'Baja' || v === 'Alta' ? v : 'Media');

export function cleanAnalysis(raw: unknown, settings?: Partial<GenerationSettings>): Analysis {
  const src = isObj(raw) ? raw : {};
  const maxActors = Math.min(settings?.actors || LIMITS.maxActors, LIMITS.maxActors);
  const maxUc = Math.min(settings?.useCases || LIMITS.maxUseCases, LIMITS.maxUseCases);

  const seenActor = new Set<string>();
  const actors = arr(src.actors, 40)
    .map((a) => ({ name: str(a.name, 80), description: str(a.description, 400), type: str(a.type, 30) }))
    .filter((a) => a.name && !seenActor.has(norm(a.name)) && seenActor.add(norm(a.name)))
    .slice(0, maxActors);
  const actorByNorm = new Map(actors.map((a) => [norm(a.name), a.name]));

  const seenKey = new Set<string>();
  const useCases: AnalysisUseCase[] = arr(src.useCases, 60).map((u, i) => {
    let key = str(u.key, 20) || `CU${String(i + 1).padStart(2, '0')}`;
    while (seenKey.has(key)) key += '_';
    seenKey.add(key);
    const flow = (f: any) => ({ name: str(f.name, 120) || 'Flujo alternativo', steps: strs(f.steps, 20) });
    return {
      key, name: str(u.name, 120), description: str(u.description, 1000),
      actors: strs(u.actors, 10, 80).map((n) => actorByNorm.get(norm(n))).filter((n): n is string => !!n),
      priority: str(u.priority, 10),
      preconditions: strs(u.preconditions, 10), postconditions: strs(u.postconditions, 10),
      basicFlow: strs(u.basicFlow, 30),
      alternativeFlows: arr(u.alternativeFlows, 8).map(flow).filter((f) => f.steps.length),
      exceptionFlows: arr(u.exceptionFlows, 8).map(flow).filter((f) => f.steps.length),
      includes: strs(u.includes, 10, 20),
      extends: arr(u.extends, 10).map((e) => ({ key: str(e.key, 20), condition: str(e.condition, 200) })).filter((e) => e.key),
      entities: strs(u.entities, 12, 60),
    };
  }).filter((u) => u.name).slice(0, maxUc);

  const keys = new Set(useCases.map((u) => u.key));
  for (const u of useCases) {
    u.includes = [...new Set(u.includes)].filter((k) => keys.has(k) && k !== u.key);
    u.extends = u.extends.filter((e) => keys.has(e.key) && e.key !== u.key);
    if (!u.actors.length && actors.length) u.actors = [actors[0].name];
  }

  const requirements = arr(src.requirements, 80).map((r) => ({
    kind: r.kind === 'non-functional' ? 'non-functional' : 'functional',
    category: str(r.category, 40), title: str(r.title, 160), description: str(r.description, 1200), priority: str(r.priority, 10),
    acceptanceCriteria: strs(r.acceptanceCriteria, 10), useCaseKeys: strs(r.useCaseKeys, 20, 20).filter((k) => keys.has(k)),
  })).filter((r) => r.title);

  const seenEnt = new Set<string>();
  const entities = arr(src.entities, 60).map((e) => ({
    name: toPascal(str(e.name, 60)), description: str(e.description, 400),
    attributes: arr(e.attributes, 40).map((a) => ({ name: toCamel(str(a.name, 60)), type: str(a.type, 20) || 'string' })).filter((a) => a.name),
  })).filter((e) => e.name && !seenEnt.has(norm(e.name)) && seenEnt.add(norm(e.name)));

  return { projectName: str(src.projectName, 120), description: str(src.description, 1500), actors, useCases, requirements, entities };
}

/** Quita los «include» que cerrarían un ciclo. */
function acyclicIncludes(useCases: AnalysisUseCase[]) {
  const graph = new Map<string, string[]>();
  for (const u of useCases) {
    const kept: string[] = [];
    for (const target of u.includes) {
      const reaches = (from: string, goal: string, seen = new Set<string>()): boolean => {
        if (from === goal) return true;
        if (seen.has(from)) return false;
        seen.add(from);
        return (graph.get(from) ?? []).some((n) => reaches(n, goal, seen));
      };
      if (!reaches(target, u.key)) { kept.push(target); graph.set(u.key, kept); }
    }
    u.includes = kept;
  }
}

/* ───────── Disposición automática ───────── */
function layoutClasses(classes: ClassElement[]): ClassElement[] {
  const order = ['boundary', 'control', 'repository', 'entity'];
  const rank = (c: ClassElement) => { const i = order.indexOf(c.stereotype); return i < 0 ? order.length : i; };
  const COLS = 5;
  let y = 40;
  const out = new Map<string, ClassElement>();
  for (let band = 0; band <= order.length; band++) {
    const group = classes.filter((c) => rank(c) === band);
    group.forEach((c, i) => out.set(c.id, { ...c, position: { x: 40 + (i % COLS) * 310, y: y + Math.floor(i / COLS) * 280 } }));
    if (group.length) y += Math.ceil(group.length / COLS) * 280 + 20;
  }
  return classes.map((c) => out.get(c.id) ?? c);
}

export interface BuildStats { actors: number; useCases: number; requirements: number; classes: number; sequences: number }

/** Etapa 1 → proyecto: casos de uso, requisitos, clases y secuencias. */
export function buildProject(analysisRaw: unknown, settings: GenerationSettings, fallbackName = 'Proyecto'): { project: CaseProject; analysis: Analysis; stats: BuildStats } {
  const analysis = cleanAnalysis(analysisRaw, settings);
  if (!analysis.useCases.length) throw new Error('La IA no encontró casos de uso en las fuentes. Revisa que el enunciado describa lo que el sistema debe hacer.');
  acyclicIncludes(analysis.useCases);

  const project = emptyProject(analysis.projectName || fallbackName);
  project.meta.description = analysis.description;
  project.meta.author = 'Generado con IA a partir del cuaderno';
  const doc = project.useCases;
  doc.name = project.meta.name;

  // Diagrama de casos de uso
  const cols = analysis.useCases.length > 12 ? 3 : analysis.useCases.length > 4 ? 2 : 1;
  const rows = Math.ceil(analysis.useCases.length / cols);
  const bx = 240;
  const bw = cols * 240 + 40;
  const bh = Math.max(rows * 130 + 60, 260);
  const boundary = createNode('boundary', { x: bx, y: 0 }, project.meta.name);
  boundary.width = bw;
  boundary.height = bh;
  doc.nodes.push(boundary);

  const ucNode = new Map<string, ReturnType<typeof createNode>>();
  analysis.useCases.forEach((u, i) => {
    const n = createNode('useCase', { x: bx + 30 + (i % cols) * 240, y: 50 + Math.floor(i / cols) * 130 }, u.name);
    const d = n.data;
    d.description = u.description;
    d.priority = level(u.priority);
    d.preconditions = u.preconditions.join('\n');
    d.postconditions = u.postconditions.join('\n');
    d.author = 'IA';
    const scenarios: Scenario[] = [
      { id: uid('esc'), name: 'Flujo principal', type: 'Básico', steps: u.basicFlow.join('\n') },
      ...u.alternativeFlows.map((f) => ({ id: uid('esc'), name: f.name, type: 'Alternativo' as const, steps: f.steps.join('\n') })),
      ...u.exceptionFlows.map((f) => ({ id: uid('esc'), name: f.name, type: 'Excepción' as const, steps: f.steps.join('\n') })),
    ];
    d.scenarios = scenarios.filter((s) => s.steps.trim());
    ucNode.set(u.key, n);
    doc.nodes.push(n);
  });

  const left = analysis.actors.filter((a) => a.type !== 'sistema externo');
  const right = analysis.actors.filter((a) => a.type === 'sistema externo');
  const actorNode = new Map<string, ReturnType<typeof createNode>>();
  const place = (list: typeof analysis.actors, x: number) => list.forEach((a, i) => {
    const y = 40 + (i * Math.max(bh - 160, 140)) / Math.max(list.length - 1, 1) * (list.length > 1 ? 1 : 0) + (list.length === 1 ? (bh - 160) / 2 : 0);
    const n = createNode('actor', { x, y }, a.name);
    n.data.description = a.description;
    n.data.stereotype = a.type === 'sistema externo' ? 'system' : '';
    actorNode.set(norm(a.name), n);
    doc.nodes.push(n);
  });
  place(left, 40);
  place(right, bx + bw + 60);

  for (const u of analysis.useCases) {
    const node = ucNode.get(u.key)!;
    for (const a of u.actors) {
      const an = actorNode.get(norm(a));
      if (an) doc.edges.push(createEdge('association', an.id, node.id));
    }
    for (const k of u.includes) doc.edges.push(createEdge('include', node.id, ucNode.get(k)!.id));
    for (const e of u.extends) {
      const edge = createEdge('extend', node.id, ucNode.get(e.key)!.id);
      edge.data = { kind: 'extend', label: '', condition: e.condition, extensionPoint: '' };
      doc.edges.push(edge);
    }
  }

  // Requisitos
  for (const r of analysis.requirements) {
    const kind: RequirementKind = r.kind === 'non-functional' ? 'non-functional' : 'functional';
    const req = createRequirement(kind, project.requirements);
    req.title = r.title;
    req.description = r.description;
    req.priority = level(r.priority);
    req.category = kind === 'non-functional' ? ((NFR_CATEGORIES as readonly string[]).find((c) => norm(c) === norm(r.category)) ?? 'Otro') : '';
    req.acceptanceCriteria = r.acceptanceCriteria.join('\n');
    req.source = 'Fuentes del cuaderno';
    req.useCaseIds = r.useCaseKeys.map((k) => ucNode.get(k)?.id).filter((x): x is string => !!x);
    project.requirements.push(req);
  }

  // Clases y secuencias, caso de uso por caso de uso
  let current = project;
  for (const u of analysis.useCases) {
    const id = ucNode.get(u.key)!.id;
    const entities = u.entities.length ? u.entities : suggestEntities(current, id);
    current = generateFromUseCase(current, id, { entities, withRepositories: settings.withRepositories, replaceSequence: true }).project;
  }

  // Atributos de las entidades según el análisis
  const classes = current.classes.classes.map((c) => ({ ...c, attributes: [...c.attributes] }));
  for (const e of analysis.entities) {
    const cls = classes.find((c) => c.stereotype === 'entity' && norm(c.name) === norm(e.name));
    if (!cls) continue;
    if (e.description) cls.doc = e.description;
    for (const a of e.attributes) if (!cls.attributes.some((x) => norm(x.name) === norm(a.name))) cls.attributes.push(createAttribute({ name: a.name, type: a.type }));
  }
  current = { ...current, classes: { ...current.classes, classes: layoutClasses(classes) } };

  return {
    project: current,
    analysis,
    stats: {
      actors: analysis.actors.length, useCases: analysis.useCases.length, requirements: project.requirements.length,
      classes: current.classes.classes.length, sequences: current.sequences.length,
    },
  };
}

/** Etapa 2 → modelo entidad-relación aplicado al proyecto (y clases derivadas). */
export function applyEr(project: CaseProject, raw: unknown): { project: CaseProject; entities: number; relationships: number } {
  const src: Partial<ErOutput> = isObj(raw) ? (raw as Partial<ErOutput>) : {};
  const seen = new Set<string>();
  const entities = arr(src.entities, 60).map((e) => {
    const ent = createErEntity(toPascal(str(e.name, 60)) || 'Entidad');
    ent.doc = str(e.description, 400);
    const names = new Set<string>();
    const attrs = arr(e.attributes, 40).map((a) => createErAttribute({
      name: toCamel(str(a.name, 60)) || 'campo',
      type: (ER_TYPES as readonly string[]).includes(a.type) ? a.type : 'string',
      pk: !!a.pk, nullable: !!a.nullable && !a.pk, unique: !!a.unique, doc: str(a.description, 300),
    })).filter((a) => !names.has(a.name) && names.add(a.name));
    ent.attributes = attrs.length ? attrs : ent.attributes;
    if (!ent.attributes.some((a) => a.pk)) {
      ent.attributes = ent.attributes.some((a) => a.name === 'id') ? ent.attributes.map((a) => (a.name === 'id' ? { ...a, pk: true, nullable: false } : a)) : [createErAttribute({ name: 'id', type: 'uuid', pk: true }), ...ent.attributes];
    }
    return ent;
  }).filter((e) => !seen.has(norm(e.name)) && seen.add(norm(e.name)));
  if (!entities.length) throw new Error('La IA no devolvió entidades para el modelo de datos.');

  const byName = new Map(entities.map((e) => [norm(e.name), e]));
  const card = (v: unknown, d: ErCardinality): ErCardinality => ((ER_CARDINALITIES as string[]).includes(v as string) ? (v as ErCardinality) : d);
  const pairs = new Set<string>();
  const relationships = arr(src.relationships, 120).flatMap((r) => {
    const a = byName.get(norm(toPascal(str(r.from, 60))));
    const b = byName.get(norm(toPascal(str(r.to, 60))));
    if (!a || !b || a === b) return [];
    const key = `${a.id}|${b.id}|${str(r.label, 40)}`;
    if (pairs.has(key)) return [];
    pairs.add(key);
    return [createErRelationship(a.id, b.id, { fromCard: card(r.fromCard, '1'), toCard: card(r.toCard, '0..*'), label: str(r.label, 80), identifying: !!r.identifying })];
  });

  const er = autoLayoutEr({ entities, relationships });
  const converted = erToClasses({ ...project, er });
  return { project: { ...converted.project, classes: { ...converted.project.classes, classes: layoutClasses(converted.project.classes.classes) } }, entities: entities.length, relationships: relationships.length };
}
