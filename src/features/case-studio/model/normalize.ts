import { normalizeEr } from '../er/model';
import type { UcDocument } from '../../use-case-editor/types';
import { cleanDocument, fromJson } from '../../use-case-editor/export/serialize';
import { emptyDocument } from '../../use-case-editor/model/factory';
import type {
  Attribute, CaseProject, ClassElement, ClassKind, ClassRelation, ClassRelationKind, FragmentOp, Level, Method,
  MessageKind, Participant, ParticipantKind, Requirement, RequirementKind, RequirementStatus, SeqItem, SequenceDiagram,
  Visibility,
} from '../types';
import { emptyProject, uid } from './factory';

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, d = '', max = 20000) => (typeof v === 'string' ? v.slice(0, max) : d);
const bool = (v: unknown, d = false) => (typeof v === 'boolean' ? v : d);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const list = (v: unknown, max = 2000): any[] => (Array.isArray(v) ? v.slice(0, max) : []);
const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
const id = (v: unknown, prefix: string) => (typeof v === 'string' && v && v.length < 80 ? v : uid(prefix));

const LEVELS = ['Baja', 'Media', 'Alta'] as const;
const STATUSES = ['Propuesto', 'Aprobado', 'Implementado', 'Verificado'] as const;
const VIS = ['+', '-', '#', '~'] as const;
const CLASS_KINDS = ['class', 'abstract', 'interface', 'enum'] as const;
const REL_KINDS = ['association', 'aggregation', 'composition', 'generalization', 'realization', 'dependency'] as const;
const P_KINDS = ['actor', 'boundary', 'control', 'entity', 'repository', 'object', 'external'] as const;
const M_KINDS = ['sync', 'async', 'return', 'create', 'destroy'] as const;
const OPS = ['alt', 'opt', 'loop', 'par', 'break'] as const;

const strings = (v: unknown, valid: Set<string>) => list(v).filter((x): x is string => typeof x === 'string' && valid.has(x));

function requirement(r: any, ucIds: Set<string>): Requirement {
  return {
    id: id(r?.id, 'req'),
    code: str(r?.code, '', 20),
    kind: pick<RequirementKind>(r?.kind, ['functional', 'non-functional'], 'functional'),
    category: str(r?.category, '', 60),
    title: str(r?.title, '', 300),
    description: str(r?.description),
    priority: pick<Level>(r?.priority, LEVELS, 'Media'),
    status: pick<RequirementStatus>(r?.status, STATUSES, 'Propuesto'),
    source: str(r?.source, '', 300),
    acceptanceCriteria: str(r?.acceptanceCriteria),
    useCaseIds: strings(r?.useCaseIds, ucIds),
  };
}

function classElement(c: any, ucIds: Set<string>): ClassElement {
  return {
    id: id(c?.id, 'cls'),
    kind: pick<ClassKind>(c?.kind, CLASS_KINDS, 'class'),
    name: str(c?.name, '', 120),
    stereotype: str(c?.stereotype, '', 60),
    namespace: str(c?.namespace, '', 200),
    doc: str(c?.doc),
    literals: str(c?.literals),
    position: { x: num(c?.position?.x), y: num(c?.position?.y) },
    useCaseIds: strings(c?.useCaseIds, ucIds),
    attributes: list(c?.attributes, 300).map(
      (a): Attribute => ({
        id: id(a?.id, 'att'), name: str(a?.name, '', 120), type: str(a?.type, 'string', 200),
        visibility: pick<Visibility>(a?.visibility, VIS, '-'), isStatic: bool(a?.isStatic), isReadOnly: bool(a?.isReadOnly),
        defaultValue: str(a?.defaultValue, '', 500), doc: str(a?.doc),
      }),
    ),
    methods: list(c?.methods, 300).map(
      (m): Method => ({
        id: id(m?.id, 'met'), name: str(m?.name, '', 120), returnType: str(m?.returnType, 'void', 200),
        visibility: pick<Visibility>(m?.visibility, VIS, '+'), isStatic: bool(m?.isStatic), isAbstract: bool(m?.isAbstract),
        doc: str(m?.doc),
        params: list(m?.params, 50).map((p) => ({ id: id(p?.id, 'par'), name: str(p?.name, '', 120), type: str(p?.type, 'string', 200) })),
      }),
    ),
  };
}

function relation(r: any, ids: Set<string>): ClassRelation | null {
  if (!ids.has(r?.source) || !ids.has(r?.target) || r.source === r.target) return null;
  return {
    id: id(r?.id, 'rel'), kind: pick<ClassRelationKind>(r?.kind, REL_KINDS, 'association'), source: r.source, target: r.target,
    label: str(r?.label, '', 200), sourceRole: str(r?.sourceRole, '', 120), targetRole: str(r?.targetRole, '', 120),
    sourceMultiplicity: str(r?.sourceMultiplicity, '', 20), targetMultiplicity: str(r?.targetMultiplicity, '', 20),
    directed: bool(r?.directed),
  };
}

function items(raw: unknown, pids: Set<string>, depth = 0): SeqItem[] {
  const out: SeqItem[] = [];
  for (const it of list(raw, 1000)) {
    if (it?.type === 'message' && pids.has(it.from) && pids.has(it.to)) {
      out.push({
        type: 'message', id: id(it.id, 'msg'), from: it.from, to: it.to, kind: pick<MessageKind>(it.kind, M_KINDS, 'sync'),
        label: str(it.label, '', 300), doc: str(it.doc),
      });
    } else if (it?.type === 'note' && pids.has(it.over)) {
      out.push({ type: 'note', id: id(it.id, 'not'), over: it.over, text: str(it.text, '', 2000) });
    } else if (it?.type === 'fragment' && depth < 6) {
      const operands = list(it.operands, 20).map((o) => ({
        id: id(o?.id, 'opd'), guard: str(o?.guard, '', 300), items: items(o?.items, pids, depth + 1),
      }));
      if (operands.length) out.push({ type: 'fragment', id: id(it.id, 'frg'), op: pick<FragmentOp>(it.op, OPS, 'opt'), operands });
    }
  }
  return out;
}

function sequence(s: any, ucIds: Set<string>, classIds: Set<string>): SequenceDiagram {
  const participants: Participant[] = list(s?.participants, 60).map((p) => ({
    id: id(p?.id, 'prt'), name: str(p?.name, '', 120), kind: pick<ParticipantKind>(p?.kind, P_KINDS, 'object'),
    classId: typeof p?.classId === 'string' && classIds.has(p.classId) ? p.classId : null,
  }));
  return {
    id: id(s?.id, 'seq'), useCaseId: typeof s?.useCaseId === 'string' && ucIds.has(s.useCaseId) ? s.useCaseId : null,
    name: str(s?.name, '', 200), description: str(s?.description), participants,
    items: items(s?.items, new Set(participants.map((p) => p.id))),
  };
}

/** Convierte cualquier JSON (de la base de datos o de un archivo) en un proyecto válido. */
export function normalizeProject(raw: unknown): CaseProject {
  if (!isObj(raw)) throw new Error('El archivo no es un proyecto válido.');

  // Un diagrama de casos de uso suelto (versión 1) se importa como proyecto
  if (raw.schemaVersion === 1) {
    const project = emptyProject(str(raw.name, 'Proyecto importado', 120));
    project.useCases = fromJson(JSON.stringify(raw));
    return project;
  }
  if (raw.schemaVersion !== 2) throw new Error('El archivo no es un proyecto de casos de uso compatible.');

  const useCases: UcDocument = isObj(raw.useCases) ? fromJson(JSON.stringify({ ...raw.useCases, schemaVersion: 1 })) : emptyDocument();
  const ucIds = new Set(useCases.nodes.filter((n) => n.type === 'useCase').map((n) => n.id));

  const classes = list(raw.classes?.classes).map((c) => classElement(c, ucIds));
  const classIds = new Set(classes.map((c) => c.id));
  const meta = isObj(raw.meta) ? raw.meta : {};

  return {
    schemaVersion: 2,
    meta: {
      name: str(meta.name, 'Proyecto sin título', 120) || 'Proyecto sin título',
      description: str(meta.description), version: str(meta.version, '1.0', 40), author: str(meta.author, '', 120),
    },
    useCases,
    requirements: list(raw.requirements).map((r) => requirement(r, ucIds)),
    classes: { classes, relations: list(raw.classes?.relations).map((r) => relation(r, classIds)).filter((r): r is ClassRelation => !!r) },
    sequences: list(raw.sequences, 300).map((s) => sequence(s, ucIds, classIds)),
    er: normalizeEr(raw.er),
  };
}

/** Versión sin estado de interfaz (selección), lista para guardar. */
export function serializeProject(p: CaseProject): CaseProject {
  return { ...p, useCases: cleanDocument(p.useCases) };
}

export const projectToJson = (p: CaseProject) => JSON.stringify(serializeProject(p), null, 2);
