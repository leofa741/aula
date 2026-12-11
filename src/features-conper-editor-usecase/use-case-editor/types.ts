import type { Edge, Node } from '@xyflow/react';

export type ElementKind = 'actor' | 'useCase' | 'boundary' | 'note';
export type RelationKind = 'association' | 'include' | 'extend' | 'generalization' | 'anchor';

export type Status = 'Propuesto' | 'Aprobado' | 'Implementado' | 'Validado';
export type Level = 'Baja' | 'Media' | 'Alta';
export type ScenarioType = 'Básico' | 'Alternativo' | 'Excepción';

export interface Scenario {
  id: string;
  name: string;
  type: ScenarioType;
  /** Un paso por línea */
  steps: string;
}

export type ElementData = {
  name: string;
  description: string;
  stereotype: string;
  status: Status;
  priority: Level;
  complexity: Level;
  version: string;
  author: string;
  preconditions: string;
  postconditions: string;
  /** Un punto de extensión por línea */
  extensionPoints: string;
  scenarios: Scenario[];
};

export type RelationData = {
  kind: RelationKind;
  label: string;
  /** Condición de un «extend» */
  condition: string;
  extensionPoint: string;
};

export type UcNode = Node<ElementData, ElementKind>;
export type UcEdge = Edge<RelationData, 'uml'>;

export interface UcDocument {
  schemaVersion: 1;
  name: string;
  nodes: UcNode[];
  edges: UcEdge[];
}
