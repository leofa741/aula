export type ShapeKind = 'actor' | 'usecase' | 'system';
export type LinkKind = 'association' | 'include' | 'extend' | 'generalization';

export interface Shape {
  id: string;
  kind: ShapeKind;
  label: string;
  x: number;
  y: number;
  /** Solo para el límite del sistema */
  w?: number;
  h?: number;
}

/**
 * Dirección de los vínculos:
 *  association: actor → caso de uso
 *  include: caso de uso base → caso de uso incluido
 *  extend: caso de uso que extiende → caso de uso base
 *  generalization: hijo → padre
 */
export interface Link { id: string; kind: LinkKind; from: string; to: string }

export interface Diagram { shapes: Shape[]; links: Link[] }

export type Severity = 'error' | 'warning' | 'tip';
export interface Issue {
  id: string;
  severity: Severity;
  shapeIds: string[];
  title: string;
  /** Por qué es un problema (la parte que enseña) */
  why: string;
  /** Cómo arreglarlo */
  fix: string;
}

export interface Report {
  issues: Issue[];
  /** Progreso del reto, sin revelar la solución */
  progress: { actors: [number, number]; usecases: [number, number]; links: [number, number] } | null;
  /** Pistas para lo que falta (una por elemento faltante) */
  missingHints: string[];
  passed: boolean;
}

/* ───────── Retos ───────── */
export interface ExpectedElement { id: string; label: string; aliases: string[]; hint: string }
export interface ExpectedLink { kind: LinkKind; from: string; to: string; hint: string }
export interface ExpectedEntity { name: string; attrs: { name: string; type: string }[]; usecaseIds: string[]; why: string }
export interface ExpectedEntityRelation { from: string; to: string; label: string; fromMult: string; toMult: string; why: string }

export interface Challenge {
  id: string;
  level: number;
  title: string;
  story: string;
  learn: string[];
  hints: string[];
  actors: ExpectedElement[];
  usecases: ExpectedElement[];
  links: ExpectedLink[];
  entities: ExpectedEntity[];
  entityRelations: ExpectedEntityRelation[];
  /** Mensaje de cierre cuando se supera el reto */
  lesson: string;
}

/* ───────── Resultado de la conversión ───────── */
export type Stereotype = 'boundary' | 'control' | 'entity';
export interface ClassBox {
  id: string;
  name: string;
  stereotype: Stereotype;
  attributes: { name: string; type: string }[];
  methods: { name: string; params: string; returns: string }[];
  why: string;
  /** Ids de las figuras del diagrama de casos de uso de las que nace */
  from: string[];
  x: number;
  y: number;
}
export interface ClassLink { id: string; from: string; to: string; kind: 'association' | 'dependency' | 'inheritance'; label: string; fromMult?: string; toMult?: string; why: string }
export interface ConversionStep { title: string; text: string; classIds: string[]; linkIds: string[] }
export interface ClassModel { classes: ClassBox[]; links: ClassLink[]; steps: ConversionStep[]; notes: string[] }
