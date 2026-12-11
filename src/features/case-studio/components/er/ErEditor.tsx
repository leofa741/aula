import { useDeferredValue, useMemo, useState } from 'react';
import type { CaseProject } from '../../types';
import type { ProjectSession } from '../../persistence/useProjectSession';
import { autoLayoutEr, createErAttribute, createErEntity, createErRelationship, resolveEr } from '../../er/model';
import { erToSvg } from '../../er/render';
import { erToClasses } from '../../er/convert';
import { ER_CARDINALITIES, ER_TYPES, type ErAttribute, type ErCardinality, type ErEntity, type ErRelationship } from '../../er/types';
import { exportEr, exportSql } from '../../export';
import { Check, SelectField, TextField, AreaField } from '../common/Fields';
import { ExportMenu } from '../common/ExportMenu';
import styles from '../../studio.module.css';

interface Props {
  session: ProjectSession;
  notify: (message: string, error?: boolean) => void;
}

const CARD_LABEL: Record<ErCardinality, string> = { '1': '1 (exactamente uno)', '0..1': '0..1 (opcional)', '1..*': '1..* (uno o más)', '0..*': '0..* (cero o más)' };

export function ErEditor({ session, notify }: Props) {
  const { doc: project, commit } = session;
  const er = project.er;
  const [selId, setSelId] = useState<string | null>(er.entities[0]?.id ?? null);
  const selected = er.entities.find((e) => e.id === selId) ?? null;
  const deferred = useDeferredValue(er);
  const preview = useMemo(() => erToSvg(deferred), [deferred]);
  const resolved = useMemo(() => resolveEr(er), [er]);

  const setEr = (fn: (e: CaseProject['er']) => CaseProject['er'], key?: string) => commit((p) => ({ ...p, er: fn(p.er) }), key);
  const patchEntity = (id: string, patch: Partial<ErEntity>, key?: string) =>
    setEr((e) => ({ ...e, entities: e.entities.map((x) => (x.id === id ? { ...x, ...patch } : x)) }), key ?? `ent:${id}:${Object.keys(patch).join()}`);
  const patchAttr = (entId: string, attId: string, patch: Partial<ErAttribute>) =>
    setEr((e) => ({
      ...e,
      entities: e.entities.map((x) => (x.id === entId ? { ...x, attributes: x.attributes.map((a) => (a.id === attId ? { ...a, ...patch } : a)) } : x)),
    }), `att:${attId}:${Object.keys(patch).join()}`);
  const patchRel = (id: string, patch: Partial<ErRelationship>) =>
    setEr((e) => ({ ...e, relationships: e.relationships.map((r) => (r.id === id ? { ...r, ...patch } : r)) }), `rel:${id}:${Object.keys(patch).join()}`);

  const addEntity = () => {
    const n = er.entities.length;
    const ent = createErEntity(`Entidad${n + 1}`, { x: 40 + (n % 3) * 320, y: 40 + Math.floor(n / 3) * 260 });
    setEr((e) => ({ ...e, entities: [...e.entities, ent] }));
    setSelId(ent.id);
  };
  const removeEntity = (id: string) => {
    setEr((e) => ({ entities: e.entities.filter((x) => x.id !== id), relationships: e.relationships.filter((r) => r.from !== id && r.to !== id) }));
    setSelId(null);
  };
  const addRelation = () => {
    if (er.entities.length < 2) return notify('Necesitas al menos dos entidades para relacionarlas.', true);
    const from = selected ?? er.entities[0];
    const to = er.entities.find((e) => e.id !== from.id)!;
    setEr((e) => ({ ...e, relationships: [...e.relationships, createErRelationship(from.id, to.id)] }));
  };
  const toClasses = () => {
    if (!er.entities.length) return notify('Primero crea entidades en el modelo de datos.', true);
    const res = erToClasses(project);
    commit(() => res.project);
    notify(`Clases desde el ER: ${res.created} nuevas, ${res.updated} actualizadas y ${res.relations} relación(es).`);
  };

  const dup = (name: string) => er.entities.filter((e) => e.name.trim().toLowerCase() === name.trim().toLowerCase()).length > 1;

  return (
    <div className={styles.split} style={{ gridTemplateColumns: 'minmax(300px, 380px) minmax(0, 1fr)' }}>
      <aside className={styles.side} style={{ overflowY: 'auto' }}>
        <div className={styles.row}>
          <button type="button" className={styles.primary} onClick={addEntity}>+ Entidad</button>
          <button type="button" onClick={addRelation}>+ Relación</button>
          <button type="button" title="Reordena las entidades según sus relaciones" onClick={() => setEr((e) => autoLayoutEr({ ...e, entities: e.entities.map((x) => ({ ...x, position: { x: 0, y: 0 } })) }))}>Ordenar</button>
        </div>

        <h3 className={styles.h3}>Entidades ({er.entities.length})</h3>
        <div className={styles.list}>
          {er.entities.map((e) => (
            <button key={e.id} type="button" className={`${styles.item} ${e.id === selId ? styles.active : ''}`} onClick={() => setSelId(e.id)}>
              {e.name || <i>(sin nombre)</i>} <span className={styles.hint}>· {e.attributes.length} atributos</span>
              {dup(e.name) && <span title="Nombre repetido"> ⚠️</span>}
            </button>
          ))}
          {!er.entities.length && <p className={styles.hint}>Sin entidades. Añádelas aquí o genéralas desde un cuaderno.</p>}
        </div>

        {selected && (
          <div className={styles.card}>
            <TextField label="Nombre de la entidad" value={selected.name} onChange={(v) => patchEntity(selected.id, { name: v })} />
            <AreaField label="Descripción" rows={2} value={selected.doc} onChange={(v) => patchEntity(selected.id, { doc: v })} />
            <h3 className={styles.h3}>Atributos</h3>
            {selected.attributes.map((a) => (
              <div key={a.id} className={styles.member}>
                <div className={styles.row}>
                  <input aria-label="Nombre del atributo" value={a.name} onChange={(e) => patchAttr(selected.id, a.id, { name: e.target.value })} />
                  <select aria-label="Tipo" style={{ flex: 'none', width: 96 }} value={a.type} onChange={(e) => patchAttr(selected.id, a.id, { type: e.target.value })}>
                    {[...new Set([...ER_TYPES, a.type])].map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <button type="button" className={styles.danger} aria-label="Quitar atributo" onClick={() => setEr((e) => ({ ...e, entities: e.entities.map((x) => (x.id === selected.id ? { ...x, attributes: x.attributes.filter((y) => y.id !== a.id) } : x)) }))}>✕</button>
                </div>
                <div className={styles.row} style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                  <Check label="PK" checked={a.pk} onChange={(v) => patchAttr(selected.id, a.id, { pk: v, nullable: v ? false : a.nullable })} />
                  <Check label="Nulo" checked={a.nullable} onChange={(v) => patchAttr(selected.id, a.id, { nullable: v })} />
                  <Check label="Único" checked={a.unique} onChange={(v) => patchAttr(selected.id, a.id, { unique: v })} />
                </div>
              </div>
            ))}
            <div className={styles.row}>
              <button type="button" onClick={() => patchEntity(selected.id, { attributes: [...selected.attributes, createErAttribute()] }, undefined)}>+ Atributo</button>
              <span className={styles.spacer} />
              <button type="button" className={styles.danger} onClick={() => removeEntity(selected.id)}>Eliminar entidad</button>
            </div>
            {resolved.foreignKeys.some((f) => f.child === selected.id) && (
              <p className={styles.hint}>Claves foráneas derivadas de las relaciones: {resolved.foreignKeys.filter((f) => f.child === selected.id).map((f) => f.column).join(', ')}.</p>
            )}
          </div>
        )}

        <h3 className={styles.h3}>Relaciones ({er.relationships.length})</h3>
        {er.relationships.map((r) => (
          <div key={r.id} className={styles.card}>
            <div className={styles.row}>
              <select aria-label="Entidad de origen" value={r.from} onChange={(e) => e.target.value !== r.to && patchRel(r.id, { from: e.target.value })}>
                {er.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <span>→</span>
              <select aria-label="Entidad de destino" value={r.to} onChange={(e) => e.target.value !== r.from && patchRel(r.id, { to: e.target.value })}>
                {er.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className={styles.row}>
              <SelectField label="Extremo origen" value={r.fromCard} onChange={(v) => patchRel(r.id, { fromCard: v as ErCardinality })} options={ER_CARDINALITIES.map((c) => ({ value: c, label: CARD_LABEL[c] }))} />
              <SelectField label="Extremo destino" value={r.toCard} onChange={(v) => patchRel(r.id, { toCard: v as ErCardinality })} options={ER_CARDINALITIES.map((c) => ({ value: c, label: CARD_LABEL[c] }))} />
            </div>
            <TextField label="Verbo / etiqueta" value={r.label} onChange={(v) => patchRel(r.id, { label: v })} />
            <div className={styles.row}>
              <Check label="Identificadora (línea continua)" checked={r.identifying} onChange={(v) => patchRel(r.id, { identifying: v })} />
              <span className={styles.spacer} />
              <button type="button" className={styles.danger} onClick={() => setEr((e) => ({ ...e, relationships: e.relationships.filter((x) => x.id !== r.id) }))}>Quitar</button>
            </div>
            {r.fromCard.endsWith('*') && r.toCard.endsWith('*') && <p className={styles.hint}>Muchos a muchos: se crea una tabla intermedia automáticamente.</p>}
          </div>
        ))}
      </aside>

      <section style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        <div className={styles.subbar}>
          <button type="button" onClick={toClasses} title="Crea o completa las clases de entidad a partir de este modelo">Generar clases desde el ER</button>
          <span className={styles.spacer} />
          <ExportMenu label="Exportar ER" onError={(m) => notify(m, true)} groups={[{ items: [
            { label: 'Imagen PNG', run: () => exportEr(project, 'png') },
            { label: 'Vectorial SVG', run: () => exportEr(project, 'svg') },
            { label: 'PlantUML (.puml)', run: () => exportEr(project, 'puml') },
            { label: 'Mermaid (.mmd)', run: () => exportEr(project, 'mmd') },
            { label: 'Script SQL (PostgreSQL)', run: () => exportSql(project) },
          ] }]} />
        </div>
        <div style={{ flex: 1, overflow: 'auto', background: '#fff' }}>
          {er.entities.length
            ? <div style={{ width: preview.width, height: preview.height }} dangerouslySetInnerHTML={{ __html: preview.svg }} />
            : <p className={styles.pad}>Aún no hay modelo de datos. Añade entidades, o genera el proyecto desde un cuaderno.</p>}
        </div>
      </section>
    </div>
  );
}
