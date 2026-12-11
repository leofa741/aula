import { useMemo, useState } from 'react';
import type { Level, Requirement, RequirementKind, RequirementStatus } from '../../types';
import { NFR_CATEGORIES } from '../../types';
import { createRequirement } from '../../model/factory';
import type { ProjectSession } from '../../persistence/useProjectSession';
import { AreaField, Check, SelectField, TextField } from '../common/Fields';
import styles from '../../studio.module.css';

interface Props {
  session: ProjectSession;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

const LEVELS: Level[] = ['Baja', 'Media', 'Alta'];
const STATUSES: RequirementStatus[] = ['Propuesto', 'Aprobado', 'Implementado', 'Verificado'];

export function RequirementsEditor({ session, selectedId, onSelect }: Props) {
  const { doc: project, commit } = session;
  const [query, setQuery] = useState('');
  const selected = project.requirements.find((r) => r.id === selectedId) ?? null;
  const useCases = useMemo(() => project.useCases.nodes.filter((n) => n.type === 'useCase'), [project.useCases.nodes]);

  const add = (kind: RequirementKind) => {
    const req = createRequirement(kind, project.requirements);
    commit((p) => ({ ...p, requirements: [...p.requirements, req] }));
    onSelect(req.id);
  };
  const update = (id: string, patch: Partial<Requirement>) =>
    commit((p) => ({ ...p, requirements: p.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r)) }), `req:${id}:${Object.keys(patch).join()}`);
  const remove = (id: string) => {
    commit((p) => ({ ...p, requirements: p.requirements.filter((r) => r.id !== id) }));
    onSelect(null);
  };

  const q = query.trim().toLowerCase();
  const visible = project.requirements.filter((r) => !q || `${r.code} ${r.title}`.toLowerCase().includes(q));
  const group = (kind: RequirementKind, title: string) => {
    const items = visible.filter((r) => r.kind === kind);
    return (
      <div key={kind}>
        <h3 className={styles.h3}>{title} ({items.length})</h3>
        <div className={styles.list}>
          {items.map((r) => (
            <button key={r.id} type="button" className={`${styles.item} ${r.id === selectedId ? styles.active : ''}`} onClick={() => onSelect(r.id)}>
              <b>{r.code}</b> {r.title || <i>(sin título)</i>}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.split} style={{ gridTemplateColumns: 'var(--left) minmax(0, 1fr)' }}>
      <aside className={styles.side}>
        <div className={styles.row}>
          <button type="button" className={styles.primary} onClick={() => add('functional')}>+ Funcional</button>
          <button type="button" className={styles.primary} onClick={() => add('non-functional')}>+ No funcional</button>
        </div>
        <input aria-label="Buscar requisito" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {group('functional', 'Funcionales')}
        {group('non-functional', 'No funcionales')}
      </aside>
      <div className={`${styles.scroll} ${styles.pad}`}>
        {!selected ? (
          <p className={styles.hint}>
            Documenta lo que el sistema debe hacer (funcionales) y las cualidades que debe cumplir (no funcionales: rendimiento, seguridad, usabilidad…).
            Vincula cada requisito con los casos de uso que lo cubren para obtener la matriz de trazabilidad.
          </p>
        ) : (
          <div style={{ maxWidth: 720 }}>
            <div className={styles.row}>
              <div style={{ width: 110 }}><TextField label="Código" value={selected.code} onChange={(code) => update(selected.id, { code })} /></div>
              <SelectField label="Tipo" value={selected.kind} options={[{ value: 'functional', label: 'Funcional' }, { value: 'non-functional', label: 'No funcional' }]}
                onChange={(kind) => update(selected.id, { kind: kind as RequirementKind, category: kind === 'non-functional' ? selected.category || 'Rendimiento' : '' })} />
              {selected.kind === 'non-functional' && (
                <SelectField label="Categoría" value={selected.category} options={[...NFR_CATEGORIES]} onChange={(category) => update(selected.id, { category })} />
              )}
            </div>
            <TextField label="Título" value={selected.title} onChange={(title) => update(selected.id, { title })} />
            <AreaField label="Descripción" rows={4} value={selected.description} onChange={(description) => update(selected.id, { description })} />
            <div className={styles.row}>
              <SelectField label="Prioridad" value={selected.priority} options={LEVELS} onChange={(v) => update(selected.id, { priority: v as Level })} />
              <SelectField label="Estado" value={selected.status} options={STATUSES} onChange={(v) => update(selected.id, { status: v as RequirementStatus })} />
              <TextField label="Fuente" value={selected.source} onChange={(source) => update(selected.id, { source })} />
            </div>
            <AreaField label="Criterios de aceptación (uno por línea)" rows={4} value={selected.acceptanceCriteria} onChange={(acceptanceCriteria) => update(selected.id, { acceptanceCriteria })} />
            <h3 className={styles.h3}>Casos de uso que lo cubren</h3>
            {useCases.length === 0 && <p className={styles.hint}>Aún no hay casos de uso en el diagrama.</p>}
            {useCases.map((u) => (
              <Check key={u.id} label={u.data.name || '(sin nombre)'} checked={selected.useCaseIds.includes(u.id)}
                onChange={(on) => update(selected.id, { useCaseIds: on ? [...selected.useCaseIds, u.id] : selected.useCaseIds.filter((x) => x !== u.id) })} />
            ))}
            <div className={styles.actions} style={{ justifyContent: 'flex-start' }}>
              <button type="button" className={styles.danger} onClick={() => remove(selected.id)}>Eliminar requisito</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
