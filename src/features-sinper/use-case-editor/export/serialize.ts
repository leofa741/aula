import type { ElementKind, RelationKind, UcDocument, UcEdge, UcNode } from '../types';
import { createEdge, createNode } from '../model/factory';

/** Quita el estado de interfaz (selección, arrastre, medidas). */
export function cleanDocument(doc: UcDocument): UcDocument {
  return {
    schemaVersion: 1,
    name: doc.name,
    nodes: doc.nodes.map(({ id, type, position, width, height, zIndex, data }) => ({
      id, type, position, width, height, zIndex, data,
    })),
    edges: doc.edges.map(({ id, type, source, target, sourceHandle, targetHandle, data }) => ({
      id, type, source, target, sourceHandle, targetHandle, data,
    })),
  };
}

export const toJson = (doc: UcDocument) => JSON.stringify(cleanDocument(doc), null, 2);

const KINDS: ElementKind[] = ['actor', 'useCase', 'boundary', 'note'];
const RELATIONS: RelationKind[] = ['association', 'include', 'extend', 'generalization', 'anchor'];

/** Importa un JSON externo validando su estructura. Lanza Error si no es válido. */
export function fromJson(text: string): UcDocument {
  const raw = JSON.parse(text);
  if (raw?.schemaVersion !== 1 || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges))
    throw new Error('El archivo no es un diagrama de casos de uso compatible.');

  const nodes: UcNode[] = raw.nodes.map((n: any) => {
    if (typeof n?.id !== 'string' || !KINDS.includes(n.type) ||
        !Number.isFinite(n.position?.x) || !Number.isFinite(n.position?.y))
      throw new Error('El archivo contiene un elemento no válido.');
    const base = createNode(n.type, { x: n.position.x, y: n.position.y });
    const data: any = { ...base.data };
    for (const key of Object.keys(data)) {
      if (key !== 'scenarios' && typeof n.data?.[key] === 'string') data[key] = n.data[key];
    }
    if (Array.isArray(n.data?.scenarios)) {
      data.scenarios = n.data.scenarios.map((s: any, i: number) => ({
        id: String(s?.id ?? i),
        name: String(s?.name ?? ''),
        type: ['Básico', 'Alternativo', 'Excepción'].includes(s?.type) ? s.type : 'Básico',
        steps: String(s?.steps ?? ''),
      }));
    }
    return {
      ...base,
      id: n.id,
      width: Number.isFinite(n.width) ? n.width : base.width,
      height: Number.isFinite(n.height) ? n.height : base.height,
      data,
    };
  });

  const ids = new Set(nodes.map((n) => n.id));
  const edges: UcEdge[] = raw.edges.map((e: any) => {
    if (typeof e?.id !== 'string' || !RELATIONS.includes(e.data?.kind) || !ids.has(e.source) || !ids.has(e.target))
      throw new Error('El archivo contiene una relación no válida.');
    const base = createEdge(e.data.kind, e.source, e.target);
    return {
      ...base,
      id: e.id,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      data: {
        kind: e.data.kind,
        label: String(e.data.label ?? ''),
        condition: String(e.data.condition ?? ''),
        extensionPoint: String(e.data.extensionPoint ?? ''),
      },
    };
  });

  return { schemaVersion: 1, name: String(raw.name ?? 'Diagrama'), nodes, edges };
}
