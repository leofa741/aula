import { resolveEr, snake } from '../../features/case-studio/er/model';
import { erToSql } from '../../features/case-studio/er/export';
import type { ErDiagram } from '../../features/case-studio/er/types';
import type { SqlStep } from './types';

export interface SqlResult { steps: SqlStep[]; sql: string; resolved: ErDiagram; junctions: string[] }

/** Convierte el diagrama en tablas SQL explicando cada decisión (PK, FK, tabla intermedia). */
export function explainSql(er: ErDiagram, projectName = ''): SqlResult {
  const r = resolveEr(er);
  const byId = new Map(r.entities.map((e) => [e.id, e]));
  const originals = er.entities;
  const junctionSet = new Set(r.junctions);
  const label = (id: string) => byId.get(id)?.name ?? id;

  const steps: SqlStep[] = [];
  steps.push({
    title: '1. Cada entidad es una tabla',
    text: 'Cada entidad que dibujaste se convierte en una tabla. Sus atributos son las columnas y cada fila es un elemento real (un socio, un libro...).',
    items: originals.map((e) => ({ title: `Tabla ${snake(e.name)}`, text: `Columnas: ${e.attributes.map((a) => snake(a.name)).join(', ') || '(ninguna)'}.` })),
  });
  steps.push({
    title: '2. La clave primaria identifica cada fila',
    text: 'La clave primaria (PK) no se puede repetir ni quedar vacía. Es lo que permite que otras tablas apunten a una fila exacta.',
    items: originals.map((e) => {
      const pks = e.attributes.filter((a) => a.pk).map((a) => snake(a.name));
      return { title: `${snake(e.name)}`, text: pks.length ? `Clave primaria: ${pks.join(', ')}.` : 'No tiene clave primaria: hay que agregarla.' };
    }),
  });
  const fks = r.foreignKeys.filter((f) => !junctionSet.has(f.child));
  steps.push({
    title: '3. La clave foránea construye la relación',
    text: 'En una relación "uno a muchos", la tabla del lado "muchos" guarda el id de la del lado "uno". Esa columna es la clave foránea (FK): es la forma en que una tabla "apunta" a otra.',
    items: fks.length ? fks.map((f) => {
      const rel = er.relationships.find((x) => (x.from === f.parent && x.to === f.child) || (x.to === f.parent && x.from === f.child));
      return { title: `${snake(label(f.child))}.${snake(f.column)} → ${snake(label(f.parent))}.${snake(f.parentColumn)}`,
        text: `Cada fila de ${label(f.child)} guarda a qué ${label(f.parent)} pertenece${rel?.label ? ` ("${rel.label}")` : ''}. ${f.nullable ? 'Puede quedar vacía (la relación es opcional).' : 'Es obligatoria: no puede quedar vacía.'}` };
    }) : [{ title: 'Sin claves foráneas', text: 'Todavía no dibujaste relaciones.' }],
  });
  const junctions = r.junctions.map((id) => byId.get(id)!).filter(Boolean);
  if (junctions.length) {
    steps.push({
      title: '4. Muchos a muchos: aparece una tabla intermedia',
      text: 'Una columna no puede guardar una lista de ids. Por eso, cuando las dos puntas son "muchos", la base crea una tabla en el medio. Cada fila de esa tabla une UN elemento de un lado con UNO del otro.',
      items: junctions.map((j) => ({ title: `Tabla ${snake(j.name)}`, text: `Columnas: ${j.attributes.map((a) => snake(a.name)).join(', ')}. Sus dos columnas juntas forman la clave primaria: así un mismo par no se repite.` })),
    });
  }
  const sql = erToSql(er, projectName);
  steps.push({
    title: `${steps.length + 1}. Resultado: el script SQL`,
    text: 'Este es el código que crea las tablas en una base de datos real (PostgreSQL). Probalo copiándolo en cualquier gestor.',
    items: [],
  });
  return { steps, sql, resolved: { entities: r.entities, relationships: r.relationships }, junctions: r.junctions };
}
