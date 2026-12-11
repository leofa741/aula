import type { ElementKind, RelationKind, UcDocument, UcEdge, UcNode } from '../types';

export const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const ELEMENT_LABELS: Record<ElementKind, string> = {
  actor: 'Actor',
  useCase: 'Caso de uso',
  boundary: 'Límite del sistema',
  note: 'Nota',
};

export const RELATION_LABELS: Record<RelationKind, string> = {
  association: 'Asociación',
  include: '«include»',
  extend: '«extend»',
  generalization: 'Generalización',
  anchor: 'Enlace de nota',
};

export const DEFAULT_SIZES: Record<ElementKind, { width: number; height: number }> = {
  actor: { width: 100, height: 120 },
  useCase: { width: 180, height: 80 },
  boundary: { width: 460, height: 480 },
  note: { width: 180, height: 90 },
};

export function createNode(kind: ElementKind, position: { x: number; y: number }, name?: string): UcNode {
  return {
    id: uid(kind),
    type: kind,
    position,
    ...DEFAULT_SIZES[kind],
    zIndex: kind === 'boundary' ? -1 : 1,
    data: {
      name: name ?? ELEMENT_LABELS[kind],
      description: '',
      stereotype: '',
      status: 'Propuesto',
      priority: 'Media',
      complexity: 'Media',
      version: '1.0',
      author: '',
      preconditions: '',
      postconditions: '',
      extensionPoints: '',
      scenarios: [],
    },
  };
}

export function createEdge(kind: RelationKind, source: string, target: string): UcEdge {
  return {
    id: uid('rel'),
    type: 'uml',
    source,
    target,
    data: { kind, label: '', condition: '', extensionPoint: '' },
  };
}

export const emptyDocument = (): UcDocument => ({
  schemaVersion: 1,
  name: 'Diagrama de casos de uso',
  nodes: [],
  edges: [],
});

export function sampleDocument(): UcDocument {
  const system = createNode('boundary', { x: 220, y: 0 }, 'Plataforma de estudio');
  const student = createNode('actor', { x: 40, y: 180 }, 'Estudiante');
  const enroll = createNode('useCase', { x: 260, y: 80 }, 'Inscribirse a un curso');
  const login = createNode('useCase', { x: 480, y: 220 }, 'Iniciar sesión');
  const coupon = createNode('useCase', { x: 260, y: 350 }, 'Aplicar cupón');
  system.id = 'boundary_demo';
  student.id = 'actor_demo';
  enroll.id = 'uc_enroll';
  login.id = 'uc_login';
  coupon.id = 'uc_coupon';
  enroll.height = 110;
  enroll.data.extensionPoints = 'Pago';
  enroll.data.preconditions = 'El curso está publicado.';
  enroll.data.postconditions = 'El estudiante queda inscrito.';
  enroll.data.scenarios = [
    { id: 's1', name: 'Flujo principal', type: 'Básico', steps: 'El estudiante elige un curso\nEl sistema muestra el detalle\nEl estudiante confirma la inscripción' },
  ];
  const extend = createEdge('extend', coupon.id, enroll.id);
  extend.data = { kind: 'extend', label: '', condition: 'Tiene un cupón', extensionPoint: 'Pago' };
  return {
    schemaVersion: 1,
    name: 'Inscripción a cursos',
    nodes: [system, student, enroll, login, coupon],
    edges: [createEdge('association', student.id, enroll.id), createEdge('include', enroll.id, login.id), extend],
  };
}
