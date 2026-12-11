import type {
  Attribute, CaseProject, ClassElement, ClassKind, ClassRelation, ClassRelationKind, Method, Participant,
  ParticipantKind, SeqItem, SequenceDiagram,
} from '../../types';
import { createAttribute, createClass, createFragment, createMessage, createMethod, createNote, createParticipant,
  createRelation, createSequence } from '../factory';
import { stripAccents, toCamel, toPascal } from '../naming';
import { getUseCaseInfo, type UseCaseInfo } from './suggestEntities';

export interface GenerateOptions {
  /** Nombres de entidad (la lista que el usuario confirma) */
  entities: string[];
  withRepositories: boolean;
  /** Si ya hay una secuencia para el caso de uso: reemplazarla o añadir otra */
  replaceSequence: boolean;
}

export interface GenerateResult {
  project: CaseProject;
  summary: { classesCreated: number; classesUpdated: number; relationsCreated: number; messages: number; sequenceId: string };
}

const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'e', 'o', 'que', 'al', 'a', 'en', 'con', 'por', 'para', 'su', 'sus', 'se', 'lo']);
const WRITE = /\b(guarda|registra|crea|inscribe|elimina|borra|actualiza|modifica|confirma|almacena|persiste|genera|envia|asigna|aplica|agrega|anade|cancela|publica|paga)/i;
const READ = /\b(muestra|valida|verifica|busca|consulta|obtiene|lista|recupera|carga|comprueba|calcula|presenta|comprueba)/i;

const plain = (s: string) => stripAccents(s).toLowerCase();

/** Quita el sujeto ("El sistema…", "El estudiante…") y devuelve el predicado. */
function predicate(step: string, actors: string[]): { text: string; isActor: boolean } {
  const subjects = ['sistema', 'plataforma', 'aplicacion', 'servidor', ...actors.map(plain), 'usuario', 'actor'];
  const p = plain(step).trim();
  const m = p.match(new RegExp(`^(?:el |la |los |las )?(${subjects.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b\\s*`));
  const rest = (m ? step.trim().slice(m[0].length) : step.trim()).replace(/[.;:]+$/, '');
  const system = m ? ['sistema', 'plataforma', 'aplicacion', 'servidor'].includes(m[1]) : true;
  return { text: rest, isActor: !!m && !system };
}

export function methodFromStep(step: string, n: number): string {
  const ws = plain(step).split(/[^a-z0-9]+/).filter((w) => w && !STOPWORDS.has(w)).slice(0, 4);
  if (!ws.length) return `paso${n}`;
  return ws[0] + ws.slice(1).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
}

interface Spec {
  name: string;
  kind: ClassKind;
  stereotype: string;
  doc: string;
  attributes?: Partial<Attribute>[];
  methods?: Partial<Method>[];
  /** Fila de la rejilla donde se coloca si es nueva */
  row?: string;
}

export function generateFromUseCase(project: CaseProject, ucId: string, options: GenerateOptions): GenerateResult {
  const info = getUseCaseInfo(project, ucId);
  if (!info) throw new Error('El caso de uso no existe.');

  const classes: ClassElement[] = project.classes.classes.map((c) => ({ ...c, attributes: [...c.attributes], methods: [...c.methods], useCaseIds: [...c.useCaseIds] }));
  const relations: ClassRelation[] = [...project.classes.relations];
  let created = 0;
  let updated = 0;
  let relCreated = 0;

  // Nueva fila de clases a la derecha de lo que ya existe
  const baseX = classes.length ? Math.max(...classes.map((c) => c.position.x)) + 320 : 40;
  const rowOf: Record<string, number> = { related: 0, boundary: 0, control: 1, repository: 2, entity: 3 };
  const perRow: Record<number, number> = {};
  const nextPosition = (stereotype: string) => {
    const row = rowOf[stereotype] ?? 3;
    const col = perRow[row] ?? 0;
    perRow[row] = col + 1;
    return { x: baseX + col * 300, y: 40 + row * 260 };
  };

  const upsert = (spec: Spec): ClassElement => {
    let cls = classes.find((c) => c.name.toLowerCase() === spec.name.toLowerCase());
    if (!cls) {
      cls = createClass(spec.kind, nextPosition(spec.row ?? spec.stereotype), spec.name);
      cls.stereotype = spec.stereotype;
      cls.doc = spec.doc;
      classes.push(cls);
      created++;
    } else updated++;
    for (const a of spec.attributes ?? []) if (!cls.attributes.some((x) => x.name === a.name)) cls.attributes.push(createAttribute(a));
    for (const m of spec.methods ?? []) if (!cls.methods.some((x) => x.name === m.name)) cls.methods.push(createMethod(m));
    if (!cls.useCaseIds.includes(ucId)) cls.useCaseIds.push(ucId);
    return cls;
  };

  const link = (kind: ClassRelationKind, source: ClassElement, target: ClassElement, patch: Partial<ClassRelation> = {}) => {
    if (relations.some((r) => r.kind === kind && r.source === source.id && r.target === target.id)) return;
    relations.push({ ...createRelation(kind, source.id, target.id), ...patch });
    relCreated++;
  };

  const ucName = toPascal(info.name) || 'CasoDeUso';
  const entityNames = [...new Set(options.entities.map((e) => toPascal(e)).filter(Boolean))];
  const ctrlDoc = [
    info.description,
    info.preconditions && `Precondiciones: ${info.preconditions}`,
    info.postconditions && `Postcondiciones: ${info.postconditions}`,
    info.actors.length && `Actores: ${info.actors.join(', ')}`,
  ].filter(Boolean).join('\n');

  const view = upsert({ name: `${ucName}View`, kind: 'class', stereotype: 'boundary', doc: `Interfaz de usuario del caso de uso «${info.name}».` });
  perRow[0] = Math.max(perRow[0] ?? 0, 1); // los controladores relacionados van a la derecha de la vista
  const ctrl = upsert({ name: `${ucName}Controller`, kind: 'class', stereotype: 'control', doc: ctrlDoc });
  link('association', view, ctrl, { directed: true });

  const entities = new Map<string, ClassElement>();
  const repos = new Map<string, ClassElement>();
  for (const name of entityNames) {
    const entity = upsert({ name, kind: 'class', stereotype: 'entity', doc: `Entidad «${name}» del dominio.`, attributes: [{ name: 'id', type: 'string' }] });
    entities.set(name, entity);
    if (options.withRepositories) {
      const repo = upsert({
        name: `${name}Repository`, kind: 'class', stereotype: 'repository', doc: `Acceso a datos de ${name}.`,
        methods: [
          { name: 'buscarPorId', returnType: name, params: [{ id: 'p1', name: 'id', type: 'string' }], doc: `Devuelve ${name} por su identificador.` },
          { name: 'guardar', returnType: 'void', params: [{ id: 'p2', name: 'entidad', type: name }], doc: `Persiste ${name}.` },
        ],
      });
      repos.set(name, repo);
      link('association', ctrl, repo, { directed: true });
      link('dependency', repo, entity);
    } else link('dependency', ctrl, entity);
  }

  // Casos de uso incluidos / extendidos → controladores relacionados
  const relatedCtrl = (ref: { id: string; name: string }, doc: string) => {
    const pas = toPascal(ref.name);
    const c = upsert({ name: `${pas}Controller`, kind: 'class', stereotype: 'control', row: 'related', doc: `Controlador del caso de uso «${ref.name}».` });
    if (!c.useCaseIds.includes(ref.id)) c.useCaseIds.push(ref.id);
    return { cls: c, doc };
  };
  const includes = info.included.map((r) => ({ ref: r, ...relatedCtrl(r, `«include» ${r.name}`) }));
  const extensions = info.extensions.map((r) => ({ ref: r, ...relatedCtrl(r, `«extend» ${r.name}`) }));
  includes.forEach((i) => link('dependency', ctrl, i.cls, { label: '«include»' }));
  extensions.forEach((x) => link('dependency', x.cls, ctrl, { label: '«extend»' }));

  /* ───── Diagrama de secuencia ───── */
  const seq: SequenceDiagram = { ...createSequence(info.name, ucId), description: info.description };
  const participants: Participant[] = [];
  const ensure = (kind: ParticipantKind, name: string, cls: ClassElement | null): Participant => {
    let p = participants.find((x) => x.name === name && x.kind === kind);
    if (!p) {
      p = createParticipant(kind, name, cls?.id ?? null);
      participants.push(p);
    }
    return p;
  };
  const actors = (info.actors.length ? info.actors : ['Usuario']).map((a) => ensure('actor', a, null));
  const pView = ensure('boundary', view.name, view);
  const pCtrl = ensure('control', ctrl.name, ctrl);
  let messageCount = 0;
  const msg = (list: SeqItem[], ...args: Parameters<typeof createMessage>) => {
    list.push(createMessage(...args));
    messageCount++;
  };
  const addMethod = (cls: ClassElement, name: string, doc: string) => {
    if (!cls.methods.some((m) => m.name === name)) cls.methods.push(createMethod({ name, doc }));
  };
  const uniqueName = (cls: ClassElement, base: string) => {
    let name = base;
    let n = 2;
    while (cls.methods.some((m) => m.name === name)) name = `${base}${n++}`;
    return name;
  };

  const actorNames = info.actors;
  const buildSteps = (steps: string[], list: SeqItem[]) => {
    steps.forEach((step, i) => {
      const { text, isActor } = predicate(step, actorNames);
      const base = methodFromStep(text || step, i + 1);
      if (isActor) {
        const name = uniqueName(view, base);
        addMethod(view, name, step);
        msg(list, actors[0].id, pView.id, 'sync', `${name}()`, step);
        return;
      }
      const name = uniqueName(ctrl, base);
      addMethod(ctrl, name, step);
      msg(list, pView.id, pCtrl.id, 'sync', `${name}()`, step);
      const p = plain(step);
      const hits = entityNames.filter((n) => p.includes(plain(n).slice(0, Math.max(4, plain(n).length - 1)))).slice(0, 2);
      const write = WRITE.test(p);
      const read = READ.test(p) || (!write && hits.length > 0);
      for (const hit of hits) {
        const entity = entities.get(hit)!;
        const repo = repos.get(hit);
        if (write) {
          const pe = ensure('entity', hit, entity);
          msg(list, pCtrl.id, pe.id, 'create', `${hit}()`, `Crea ${hit}`);
          if (repo) msg(list, pCtrl.id, ensure('repository', repo.name, repo).id, 'sync', 'guardar(entidad)', `Persiste ${hit}`);
        } else if (read) {
          if (repo) {
            const pr = ensure('repository', repo.name, repo);
            msg(list, pCtrl.id, pr.id, 'sync', 'buscarPorId(id)', `Consulta ${hit}`);
            msg(list, pr.id, pCtrl.id, 'return', hit, '');
          } else {
            addMethod(entity, 'consultar', `Consulta ${hit}`);
            msg(list, pCtrl.id, ensure('entity', hit, entity).id, 'sync', 'consultar()', `Consulta ${hit}`);
          }
        }
      }
      msg(list, pCtrl.id, pView.id, 'return', 'resultado', '');
    });
  };

  const items: SeqItem[] = [];
  if (info.preconditions.trim()) items.push(createNote(actors[0].id, `Precondiciones: ${info.preconditions.replace(/\s*\n\s*/g, ' ')}`));
  const basic = info.scenarios.filter((s) => s.type === 'Básico');
  buildSteps(basic.flatMap((s) => s.steps), items);

  for (const inc of includes) {
    const name = toCamel(inc.ref.name) || 'ejecutar';
    addMethod(inc.cls, name, inc.doc);
    msg(items, pCtrl.id, ensure('control', inc.cls.name, inc.cls).id, 'sync', `${name}()`, inc.doc);
  }
  for (const ext of extensions) {
    const name = toCamel(ext.ref.name) || 'ejecutar';
    addMethod(ext.cls, name, ext.doc);
    const inner: SeqItem[] = [];
    msg(inner, pCtrl.id, ensure('control', ext.cls.name, ext.cls).id, 'sync', `${name}()`, ext.doc);
    items.push(createFragment('opt', ext.ref.condition || `extiende: ${ext.ref.name}`, inner));
  }
  for (const s of info.scenarios.filter((x) => x.type !== 'Básico' && x.steps.length)) {
    const inner: SeqItem[] = [];
    buildSteps(s.steps, inner);
    items.push(createFragment(s.type === 'Excepción' ? 'break' : 'opt', s.name || s.type, inner));
  }
  if (basic.some((s) => s.steps.length)) msg(items, pView.id, actors[0].id, 'return', 'resultado', 'Muestra el resultado al actor');
  if (info.postconditions.trim()) items.push(createNote(pView.id, `Postcondiciones: ${info.postconditions.replace(/\s*\n\s*/g, ' ')}`));

  seq.participants = participants;
  seq.items = items;

  const existing = project.sequences.findIndex((s) => s.useCaseId === ucId);
  let sequences = [...project.sequences];
  if (existing >= 0 && options.replaceSequence) sequences[existing] = { ...seq, id: sequences[existing].id };
  else {
    if (existing >= 0) seq.name = `${seq.name} (${sequences.filter((s) => s.useCaseId === ucId).length + 1})`;
    sequences = [...sequences, seq];
  }

  return {
    project: { ...project, classes: { classes, relations }, sequences },
    summary: { classesCreated: created, classesUpdated: updated, relationsCreated: relCreated, messages: messageCount, sequenceId: existing >= 0 && options.replaceSequence ? sequences[existing].id : seq.id },
  };
}

/** Añade a las clases los métodos que la secuencia invoca y aún no existen. */
export function syncSequenceMethods(project: CaseProject, sequenceId: string): { project: CaseProject; added: number; skipped: number } {
  const seq = project.sequences.find((s) => s.id === sequenceId);
  if (!seq) return { project, added: 0, skipped: 0 };
  const classes = project.classes.classes.map((c) => ({ ...c, methods: [...c.methods] }));
  const byId = new Map(classes.map((c) => [c.id, c]));
  let added = 0;
  let skipped = 0;
  const walk = (items: SeqItem[]) => {
    for (const it of items) {
      if (it.type === 'fragment') it.operands.forEach((o) => walk(o.items));
      if (it.type !== 'message' || (it.kind !== 'sync' && it.kind !== 'async')) continue;
      const target = seq.participants.find((p) => p.id === it.to);
      const cls = target?.classId ? byId.get(target.classId) : undefined;
      if (!cls) continue;
      const m = it.label.trim().match(/^([A-Za-z_]\w*)\s*(?:\((.*)\))?\s*(?::\s*(.+))?$/);
      if (!m) { skipped++; continue; }
      if (cls.methods.some((x) => x.name === m[1])) continue;
      const params = (m[2] ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s, i) => {
        const [n, t] = s.split(':').map((x) => x.trim());
        return { id: `p${i}${Date.now().toString(36)}`, name: /^[A-Za-z_]\w*$/.test(n) ? n : `arg${i + 1}`, type: t || 'any' };
      });
      cls.methods.push(createMethod({ name: m[1], returnType: m[3]?.trim() || 'void', params, doc: it.doc }));
      added++;
    }
  };
  walk(seq.items);
  return { project: added ? { ...project, classes: { ...project.classes, classes } } : project, added, skipped };
}
