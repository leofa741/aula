import type { UcDocument } from '../types';
import { ownerBoundary } from '../model/geometry';
import { lines } from './text';

/** Especificación de requisitos legible para el equipo. */
export function toMarkdown(doc: UcDocument): string {
  const name = (id: string) => doc.nodes.find((n) => n.id === id)?.data.name ?? '?';
  const out = [`# ${doc.name}`, '', '## Actores', ''];
  doc.nodes.filter((n) => n.type === 'actor').forEach((a) => {
    out.push(`- **${a.data.name}**${a.data.description ? `: ${a.data.description}` : ''}`);
  });
  out.push('', '## Casos de uso');

  doc.nodes.filter((n) => n.type === 'useCase').forEach((u, index) => {
    const d = u.data;
    const system = ownerBoundary(u, doc.nodes)?.data.name;
    const actors = doc.edges
      .filter((e) => e.data?.kind === 'association' && (e.source === u.id || e.target === u.id))
      .map((e) => name(e.source === u.id ? e.target : e.source));
    out.push('', `### CU-${String(index + 1).padStart(2, '0')} ${d.name}`, '');
    if (d.description) out.push(d.description, '');
    if (system) out.push(`- Sistema: ${system}`);
    out.push(`- Actores: ${actors.join(', ') || '—'}`);
    out.push(`- Estado: ${d.status} · Prioridad: ${d.priority} · Complejidad: ${d.complexity} · Versión: ${d.version}`);
    if (d.author) out.push(`- Autor: ${d.author}`);
    doc.edges
      .filter((e) => e.source === u.id && e.data?.kind !== 'association' && e.data?.kind !== 'anchor')
      .forEach((e) => {
        const verb = { include: 'Incluye', extend: 'Extiende', generalization: 'Especializa' }[
          e.data!.kind as 'include' | 'extend' | 'generalization'
        ];
        out.push(`- ${verb}: ${name(e.target)}${e.data!.condition ? ` (si: ${e.data!.condition})` : ''}`);
      });
    const section = (title: string, text: string) => {
      if (lines(text).length) out.push('', `**${title}**`, '', ...lines(text).map((l) => `- ${l}`));
    };
    section('Precondiciones', d.preconditions);
    section('Postcondiciones', d.postconditions);
    section('Puntos de extensión', d.extensionPoints);
    d.scenarios.forEach((s) => {
      out.push('', `**Flujo ${s.type.toLowerCase()}: ${s.name}**`, '', ...lines(s.steps).map((l, i) => `${i + 1}. ${l}`));
    });
  });
  return out.join('\n') + '\n';
}
