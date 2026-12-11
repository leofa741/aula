import { uid } from '../../use-case-editor/model/factory';
import { emptyDocument } from '../../use-case-editor/model/factory';
import { emptyEr } from '../er/model';
import type {
  Attribute, CaseProject, ClassElement, ClassKind, ClassRelation, ClassRelationKind, FragmentOp, Method,
  Parameter, Participant, ParticipantKind, Requirement, RequirementKind, SeqFragment, SeqMessage, SeqNote,
  SequenceDiagram, MessageKind,
} from '../types';

export { uid };

export const emptyProject = (name = 'Proyecto sin título'): CaseProject => ({
  schemaVersion: 2,
  meta: { name, description: '', version: '1.0', author: '' },
  useCases: emptyDocument(),
  requirements: [],
  classes: { classes: [], relations: [] },
  sequences: [],
  er: emptyEr(),
});

export const CLASS_KIND_LABELS: Record<ClassKind, string> = {
  class: 'Clase', abstract: 'Clase abstracta', interface: 'Interfaz', enum: 'Enumeración',
};

export const RELATION_LABELS: Record<ClassRelationKind, string> = {
  association: 'Asociación', aggregation: 'Agregación', composition: 'Composición',
  generalization: 'Generalización (herencia)', realization: 'Realización (implementa)', dependency: 'Dependencia',
};

export const PARTICIPANT_LABELS: Record<ParticipantKind, string> = {
  actor: 'Actor', boundary: 'Boundary (interfaz)', control: 'Control', entity: 'Entidad',
  repository: 'Repositorio', object: 'Objeto', external: 'Sistema externo',
};

export const FRAGMENT_LABELS: Record<FragmentOp, string> = {
  alt: 'alt (alternativas)', opt: 'opt (opcional)', loop: 'loop (repetir)', par: 'par (paralelo)', break: 'break (interrumpir)',
};

export const MESSAGE_LABELS: Record<MessageKind, string> = {
  sync: 'Síncrono', async: 'Asíncrono', return: 'Retorno', create: 'Creación «create»', destroy: 'Destrucción «destroy»',
};

export const createAttribute = (patch: Partial<Attribute> = {}): Attribute => ({
  id: uid('att'), name: 'atributo', type: 'string', visibility: '-', isStatic: false, isReadOnly: false,
  defaultValue: '', doc: '', ...patch,
});

export const createParameter = (patch: Partial<Parameter> = {}): Parameter => ({
  id: uid('par'), name: 'param', type: 'string', ...patch,
});

export const createMethod = (patch: Partial<Method> = {}): Method => ({
  id: uid('met'), name: 'metodo', returnType: 'void', params: [], visibility: '+', isStatic: false,
  isAbstract: false, doc: '', ...patch,
});

export const createClass = (kind: ClassKind, position: { x: number; y: number }, name?: string): ClassElement => ({
  id: uid('cls'), kind, name: name ?? (kind === 'interface' ? 'IInterfaz' : kind === 'enum' ? 'Enumeracion' : 'NuevaClase'),
  stereotype: '', namespace: '', doc: '', attributes: [], methods: [], literals: '', position, useCaseIds: [],
});

export const createRelation = (kind: ClassRelationKind, source: string, target: string): ClassRelation => ({
  id: uid('rel'), kind, source, target, label: '', sourceRole: '', targetRole: '',
  sourceMultiplicity: '', targetMultiplicity: '', directed: kind === 'association' ? false : false,
});

export function createRequirement(kind: RequirementKind, existing: Requirement[]): Requirement {
  const prefix = kind === 'functional' ? 'RF' : 'RNF';
  const max = existing
    .filter((r) => r.kind === kind)
    .reduce((m, r) => Math.max(m, Number(r.code.replace(/\D/g, '')) || 0), 0);
  return {
    id: uid('req'), code: `${prefix}-${String(max + 1).padStart(2, '0')}`, kind,
    category: kind === 'non-functional' ? 'Rendimiento' : '', title: '', description: '', priority: 'Media',
    status: 'Propuesto', source: '', acceptanceCriteria: '', useCaseIds: [],
  };
}

export const createParticipant = (kind: ParticipantKind, name?: string, classId: string | null = null): Participant => ({
  id: uid('prt'), kind, name: name ?? PARTICIPANT_LABELS[kind].split(' ')[0], classId,
});

export const createMessage = (from: string, to: string, kind: MessageKind = 'sync', label = '', doc = ''): SeqMessage => ({
  type: 'message', id: uid('msg'), from, to, kind, label, doc,
});

export const createNote = (over: string, text: string): SeqNote => ({ type: 'note', id: uid('not'), over, text });

export const createFragment = (op: FragmentOp, guard = '', items: SeqFragment['operands'][number]['items'] = []): SeqFragment => ({
  type: 'fragment', id: uid('frg'), op, operands: [{ id: uid('opd'), guard, items }],
});

export const createSequence = (name: string, useCaseId: string | null): SequenceDiagram => ({
  id: uid('seq'), useCaseId, name, description: '', participants: [], items: [],
});
