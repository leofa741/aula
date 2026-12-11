import type { RelationKind, UcDocument, UcEdge, UcNode } from '../types';
import { ownerBoundary } from './geometry';

/** Devuelve el motivo por el que la relación no es válida, o null si lo es. */
export function checkConnection(
  kind: RelationKind,
  source: UcNode,
  target: UcNode,
  edges: UcEdge[],
): string | null {
  if (source.id === target.id) return 'Un elemento no puede relacionarse consigo mismo.';
  const a = source.type;
  const b = target.type;
  if (kind === 'anchor') {
    if (a !== 'note' && b !== 'note') return 'El enlace de nota requiere una nota en un extremo.';
  } else {
    if (a === 'note' || b === 'note') return 'Las notas solo admiten «Enlace de nota».';
    if (a === 'boundary' || b === 'boundary') return 'El límite del sistema no admite relaciones.';
  }
  if (kind === 'association' && !((a === 'actor' && b === 'useCase') || (a === 'useCase' && b === 'actor')))
    return 'La asociación une un actor con un caso de uso.';
  if ((kind === 'include' || kind === 'extend') && !(a === 'useCase' && b === 'useCase'))
    return `«${kind}» solo une dos casos de uso.`;
  if (kind === 'generalization' && !(a === b && (a === 'actor' || a === 'useCase')))
    return 'La generalización une dos actores o dos casos de uso.';

  const symmetric = kind === 'association' || kind === 'anchor';
  const duplicated = edges.some(
    (e) =>
      e.data?.kind === kind &&
      ((e.source === source.id && e.target === target.id) ||
        (symmetric && e.source === target.id && e.target === source.id)),
  );
  if (duplicated) return 'Esa relación ya existe.';
  if (!symmetric && reaches(target.id, source.id, kind, edges))
    return 'La relación crearía un ciclo.';
  return null;
}

function reaches(from: string, to: string, kind: RelationKind, edges: UcEdge[]): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    edges.forEach((e) => {
      if (e.source === id && e.data?.kind === kind) stack.push(e.target);
    });
  }
  return false;
}

export interface Problem {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  elementId: string;
}

export function validateDocument(doc: UcDocument): Problem[] {
  const problems: Problem[] = [];
  const add = (severity: Problem['severity'], elementId: string, message: string) =>
    problems.push({ id: `${elementId}:${problems.length}`, severity, elementId, message });
  const hasBoundary = doc.nodes.some((n) => n.type === 'boundary');
  const names = new Map<string, number>();
  const key = (n: UcNode) => `${n.type}:${n.data.name.trim().toLowerCase()}`;
  doc.nodes.forEach((n) => names.set(key(n), (names.get(key(n)) ?? 0) + 1));

  for (const n of doc.nodes) {
    if (n.type === 'note') continue;
    const label = n.data.name.trim() || '(sin nombre)';
    if (!n.data.name.trim()) add('error', n.id, 'Hay un elemento sin nombre.');
    else if (names.get(key(n))! > 1) add('warning', n.id, `Nombre duplicado: ${label}.`);
    const related = doc.edges.some(
      (e) => e.data?.kind !== 'anchor' && (e.source === n.id || e.target === n.id),
    );
    if (n.type === 'actor') {
      if (!related) add('warning', n.id, `El actor «${label}» no participa en ninguna relación.`);
      if (ownerBoundary(n, doc.nodes)) add('warning', n.id, `El actor «${label}» está dentro del sistema.`);
    }
    if (n.type === 'useCase') {
      if (!related) add('warning', n.id, `El caso de uso «${label}» está aislado.`);
      if (hasBoundary && !ownerBoundary(n, doc.nodes))
        add('warning', n.id, `«${label}» está fuera del límite del sistema.`);
      if (!n.data.scenarios.some((s) => s.type === 'Básico' && s.steps.trim()))
        add('warning', n.id, `«${label}» no tiene flujo básico.`);
    }
  }
  for (const e of doc.edges) {
    if (e.data?.kind !== 'extend') continue;
    const base = doc.nodes.find((n) => n.id === e.target);
    const points = base?.data.extensionPoints.split('\n').map((p) => p.trim()) ?? [];
    if (e.data.extensionPoint && !points.includes(e.data.extensionPoint))
      add('error', e.id, `El punto de extensión «${e.data.extensionPoint}» no existe en el caso base.`);
    if (!e.data.condition.trim()) add('warning', e.id, 'Un «extend» no tiene condición.');
  }
  return problems;
}
