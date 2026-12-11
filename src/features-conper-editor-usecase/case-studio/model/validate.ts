import { validateDocument } from '../../use-case-editor/model/rules';
import type { CaseProject } from '../types';
import { flattenMessages } from './sequenceTree';
import { isIdentifier } from './naming';

export type Area = 'useCases' | 'requirements' | 'classes' | 'sequences';

export interface ProjectProblem {
  id: string;
  severity: 'error' | 'warning';
  area: Area;
  message: string;
  targetId: string;
}

/** Nombre del método que invoca un mensaje: `buscar(id)` → `buscar`. */
export const methodNameOf = (label: string) => label.split('(')[0].trim();

export function validateProject(p: CaseProject): ProjectProblem[] {
  const out: ProjectProblem[] = [];
  const add = (severity: ProjectProblem['severity'], area: Area, targetId: string, message: string) =>
    out.push({ id: `${area}:${targetId}:${out.length}`, severity, area, targetId, message });

  for (const u of validateDocument(p.useCases)) add(u.severity, 'useCases', u.elementId, u.message);

  const useCases = p.useCases.nodes.filter((n) => n.type === 'useCase');

  // Requisitos
  const codes = new Map<string, number>();
  p.requirements.forEach((r) => codes.set(r.code, (codes.get(r.code) ?? 0) + 1));
  for (const r of p.requirements) {
    if (!r.title.trim()) add('error', 'requirements', r.id, `El requisito ${r.code || '(sin código)'} no tiene título.`);
    if (codes.get(r.code)! > 1) add('error', 'requirements', r.id, `Código de requisito repetido: ${r.code}.`);
    if (r.kind === 'functional' && !r.useCaseIds.length)
      add('warning', 'requirements', r.id, `${r.code} no está cubierto por ningún caso de uso.`);
  }
  for (const u of useCases) {
    if (!p.requirements.some((r) => r.useCaseIds.includes(u.id)))
      add('warning', 'requirements', u.id, `«${u.data.name}» no tiene requisitos asociados.`);
  }

  // Clases
  const { classes, relations } = p.classes;
  const names = new Map<string, number>();
  classes.forEach((c) => names.set(c.name.trim().toLowerCase(), (names.get(c.name.trim().toLowerCase()) ?? 0) + 1));
  for (const c of classes) {
    const label = c.name.trim() || '(sin nombre)';
    if (!c.name.trim()) add('error', 'classes', c.id, 'Hay una clase sin nombre.');
    else if (!isIdentifier(c.name.trim())) add('warning', 'classes', c.id, `«${label}» no es un identificador válido para generar código.`);
    if (names.get(c.name.trim().toLowerCase())! > 1) add('error', 'classes', c.id, `Nombre de clase repetido: ${label}.`);
    const attrNames = new Set<string>();
    for (const a of c.attributes) {
      if (!isIdentifier(a.name)) add('warning', 'classes', c.id, `${label}: el atributo «${a.name || '(vacío)'}» no es un identificador válido.`);
      if (attrNames.has(a.name)) add('error', 'classes', c.id, `${label}: atributo repetido «${a.name}».`);
      attrNames.add(a.name);
    }
    for (const m of c.methods) {
      if (!isIdentifier(m.name)) add('warning', 'classes', c.id, `${label}: el método «${m.name || '(vacío)'}» no es un identificador válido.`);
      if (m.isAbstract && c.kind === 'class') add('warning', 'classes', c.id, `${label}: tiene un método abstracto pero no es abstracta.`);
    }
    if (c.kind === 'enum' && !c.literals.trim()) add('warning', 'classes', c.id, `La enumeración ${label} no tiene valores.`);
  }

  // Secuencias
  for (const u of useCases) {
    if (!p.sequences.some((s) => s.useCaseId === u.id))
      add('warning', 'sequences', u.id, `«${u.data.name}» no tiene diagrama de secuencia.`);
  }
  const classById = new Map(classes.map((c) => [c.id, c]));
  for (const s of p.sequences) {
    const messages = flattenMessages(s.items);
    for (const part of s.participants) {
      const used = messages.some((m) => m.from === part.id || m.to === part.id);
      if (!used) add('warning', 'sequences', s.id, `${s.name}: «${part.name}» no participa en ningún mensaje.`);
      if (part.classId && !classById.has(part.classId)) add('error', 'sequences', s.id, `${s.name}: «${part.name}» apunta a una clase que no existe.`);
    }
    for (const m of messages) {
      if (m.kind !== 'sync' && m.kind !== 'async') continue;
      const target = s.participants.find((x) => x.id === m.to);
      const cls = target?.classId ? classById.get(target.classId) : undefined;
      const name = methodNameOf(m.label);
      if (cls && name && !cls.methods.some((x) => x.name === name))
        add('warning', 'sequences', s.id, `${s.name}: «${name}» no existe en la clase ${cls.name}.`);
    }
  }
  return out;
}
