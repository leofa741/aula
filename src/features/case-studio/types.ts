import type { Level, UcDocument } from '../use-case-editor/types';
import type { ErDiagram } from './er/types';

export type { Level };

/* ───────── Requisitos ───────── */
export type RequirementKind = 'functional' | 'non-functional';
export type RequirementStatus = 'Propuesto' | 'Aprobado' | 'Implementado' | 'Verificado';

export const NFR_CATEGORIES = [
  'Rendimiento', 'Seguridad', 'Usabilidad', 'Disponibilidad', 'Fiabilidad',
  'Mantenibilidad', 'Portabilidad', 'Escalabilidad', 'Accesibilidad', 'Legal', 'Otro',
] as const;

export interface Requirement {
  id: string;
  /** RF-01, RNF-01… */
  code: string;
  kind: RequirementKind;
  /** Solo para no funcionales */
  category: string;
  title: string;
  description: string;
  priority: Level;
  status: RequirementStatus;
  source: string;
  /** Un criterio por línea */
  acceptanceCriteria: string;
  /** Casos de uso que lo cubren (ids de nodos useCase) */
  useCaseIds: string[];
}

/* ───────── Diagrama de clases ───────── */
export type ClassKind = 'class' | 'abstract' | 'interface' | 'enum';
export type Visibility = '+' | '-' | '#' | '~';

export interface Attribute {
  id: string;
  name: string;
  type: string;
  visibility: Visibility;
  isStatic: boolean;
  isReadOnly: boolean;
  defaultValue: string;
  doc: string;
}

export interface Parameter { id: string; name: string; type: string }

export interface Method {
  id: string;
  name: string;
  returnType: string;
  params: Parameter[];
  visibility: Visibility;
  isStatic: boolean;
  isAbstract: boolean;
  doc: string;
}

export interface ClassElement {
  id: string;
  kind: ClassKind;
  name: string;
  /** boundary, control, entity, repository… */
  stereotype: string;
  /** Paquete / espacio de nombres opcional */
  namespace: string;
  doc: string;
  attributes: Attribute[];
  methods: Method[];
  /** Valores de un enum, uno por línea */
  literals: string;
  position: { x: number; y: number };
  /** Casos de uso a los que da soporte */
  useCaseIds: string[];
}

export type ClassRelationKind =
  | 'association' | 'aggregation' | 'composition'
  | 'generalization' | 'realization' | 'dependency';

export interface ClassRelation {
  id: string;
  kind: ClassRelationKind;
  /** Generalización: hijo · Realización: implementa · Agregación/Composición: el todo */
  source: string;
  target: string;
  label: string;
  sourceRole: string;
  targetRole: string;
  sourceMultiplicity: string;
  targetMultiplicity: string;
  /** Asociación con navegabilidad hacia el destino */
  directed: boolean;
}

export interface ClassDiagram {
  classes: ClassElement[];
  relations: ClassRelation[];
}

/* ───────── Diagrama de secuencia ───────── */
export type ParticipantKind = 'actor' | 'boundary' | 'control' | 'entity' | 'repository' | 'object' | 'external';
export type MessageKind = 'sync' | 'async' | 'return' | 'create' | 'destroy';
export type FragmentOp = 'alt' | 'opt' | 'loop' | 'par' | 'break';

export interface Participant {
  id: string;
  name: string;
  kind: ParticipantKind;
  /** Clase del diagrama de clases que instancia */
  classId: string | null;
}

export interface SeqMessage {
  type: 'message';
  id: string;
  from: string;
  to: string;
  kind: MessageKind;
  label: string;
  /** Texto del paso o explicación */
  doc: string;
}

export interface SeqNote { type: 'note'; id: string; over: string; text: string }

export interface SeqOperand { id: string; guard: string; items: SeqItem[] }

export interface SeqFragment { type: 'fragment'; id: string; op: FragmentOp; operands: SeqOperand[] }

export type SeqItem = SeqMessage | SeqNote | SeqFragment;

export interface SequenceDiagram {
  id: string;
  /** Caso de uso al que pertenece */
  useCaseId: string | null;
  name: string;
  description: string;
  participants: Participant[];
  items: SeqItem[];
}

/* ───────── Proyecto ───────── */
export interface ProjectMeta {
  name: string;
  description: string;
  version: string;
  author: string;
}

export interface CaseProject {
  schemaVersion: 2;
  meta: ProjectMeta;
  useCases: UcDocument;
  requirements: Requirement[];
  classes: ClassDiagram;
  sequences: SequenceDiagram[];
  /** Diagrama entidad-relación (base de datos) */
  er: ErDiagram;
}
