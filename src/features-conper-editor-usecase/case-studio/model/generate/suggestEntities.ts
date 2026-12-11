import type { CaseProject } from '../../types';
import { lines } from '../../../use-case-editor/export/text';
import { singularize, stripAccents, toPascal } from '../naming';

export interface UseCaseInfo {
  id: string;
  name: string;
  description: string;
  preconditions: string;
  postconditions: string;
  actors: string[];
  included: { id: string; name: string }[];
  extensions: { id: string; name: string; condition: string }[];
  scenarios: { name: string; type: string; steps: string[] }[];
}

export function getUseCaseInfo(project: CaseProject, ucId: string): UseCaseInfo | null {
  const { nodes, edges } = project.useCases;
  const uc = nodes.find((n) => n.id === ucId && n.type === 'useCase');
  if (!uc) return null;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const actors = edges
    .filter((e) => e.data?.kind === 'association' && (e.source === uc.id || e.target === uc.id))
    .map((e) => byId.get(e.source === uc.id ? e.target : e.source))
    .filter((n) => n?.type === 'actor')
    .map((n) => n!.data.name.trim())
    .filter(Boolean);
  const ref = (id: string) => ({ id, name: byId.get(id)?.data.name.trim() || '' });
  return {
    id: uc.id,
    name: uc.data.name.trim() || 'CasoDeUso',
    description: uc.data.description,
    preconditions: uc.data.preconditions,
    postconditions: uc.data.postconditions,
    actors,
    included: edges.filter((e) => e.data?.kind === 'include' && e.source === uc.id).map((e) => ref(e.target)).filter((r) => r.name),
    extensions: edges
      .filter((e) => e.data?.kind === 'extend' && e.target === uc.id)
      .map((e) => ({ ...ref(e.source), condition: e.data!.condition.trim() }))
      .filter((r) => r.name),
    scenarios: uc.data.scenarios.map((s) => ({ name: s.name, type: s.type, steps: lines(s.steps) })),
  };
}

const STOP = new Set([
  'sistema', 'usuario', 'usuarios', 'actor', 'actores', 'pantalla', 'formulario', 'mensaje', 'informacion', 'datos', 'dato',
  'resultado', 'opcion', 'boton', 'pagina', 'aplicacion', 'plataforma', 'proceso', 'caso', 'flujo', 'paso', 'sesion', 'lista',
  'detalle', 'confirmacion', 'accion', 'solicitud', 'campo', 'campos', 'sitio', 'portal', 'menu', 'vez', 'cambio', 'error',
  'cuenta', 'valor', 'valores', 'seleccion', 'opciones', 'siguiente', 'anterior', 'mismo', 'misma', 'otro', 'otra',
]);

/** Nombres de entidad probables: sustantivos que siguen a un artículo en el nombre y los pasos. */
export function suggestEntities(project: CaseProject, ucId: string): string[] {
  const info = getUseCaseInfo(project, ucId);
  if (!info) return [];
  const actorWords = new Set(info.actors.flatMap((a) => stripAccents(a).toLowerCase().split(/\s+/)));
  const text = [info.name, info.description, ...info.scenarios.flatMap((s) => s.steps)].join('\n');
  const found: string[] = [];
  const re = /\b(?:un|una|unos|unas|el|la|los|las|del|de)\s+([a-záéíóúüñ]{4,})/gi;
  for (const m of text.matchAll(re)) {
    const plain = stripAccents(m[1]).toLowerCase();
    if (STOP.has(plain) || actorWords.has(plain) || actorWords.has(stripAccents(singularize(m[1])))) continue;
    const name = toPascal(singularize(m[1]));
    if (name && !found.includes(name)) found.push(name);
  }
  return found.slice(0, 6);
}
