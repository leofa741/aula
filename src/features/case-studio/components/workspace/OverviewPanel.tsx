import type { ProjectSession } from '../../persistence/useProjectSession';
import { AreaField, TextField } from '../common/Fields';
import styles from '../../studio.module.css';

interface Props {
  session: ProjectSession;
  onGenerate: (useCaseId?: string) => void;
  onOpenSequence: (id: string) => void;
}

export function OverviewPanel({ session, onGenerate, onOpenSequence }: Props) {
  const { doc: p, commit } = session;
  const meta = (patch: Partial<typeof p.meta>, key: string) => commit((x) => ({ ...x, meta: { ...x.meta, ...patch } }), `meta:${key}`);
  const useCases = p.useCases.nodes.filter((n) => n.type === 'useCase');
  const stats: [string, number][] = [
    ['Actores', p.useCases.nodes.filter((n) => n.type === 'actor').length],
    ['Casos de uso', useCases.length],
    ['Req. funcionales', p.requirements.filter((r) => r.kind === 'functional').length],
    ['Req. no funcionales', p.requirements.filter((r) => r.kind === 'non-functional').length],
    ['Clases', p.classes.classes.length],
    ['Secuencias', p.sequences.length],
  ];

  return (
    <div className={`${styles.scroll} ${styles.pad}`}>
      <div style={{ maxWidth: 860 }}>
        <div className={styles.row} style={{ alignItems: 'flex-start' }}>
          <TextField label="Nombre del proyecto" value={p.meta.name} onChange={(name) => meta({ name }, 'name')} />
          <div style={{ width: 100 }}><TextField label="Versión" value={p.meta.version} onChange={(version) => meta({ version }, 'version')} /></div>
          <TextField label="Autor" value={p.meta.author} onChange={(author) => meta({ author }, 'author')} />
        </div>
        <AreaField label="Descripción" rows={3} value={p.meta.description} onChange={(description) => meta({ description }, 'description')} />

        <div className={styles.cards}>
          {stats.map(([label, n]) => <div key={label} className={styles.card}><b>{n}</b>{label}</div>)}
        </div>

        <h3 className={styles.h3}>Cobertura por caso de uso</h3>
        {useCases.length === 0 ? (
          <p className={styles.hint}>Empieza en la pestaña «Casos de uso»: dibuja actores y casos de uso, y documenta sus escenarios, precondiciones y postcondiciones.</p>
        ) : (
          <table className={styles.table}>
            <thead><tr><th>Caso de uso</th><th>Requisitos</th><th>Escenarios</th><th>Clases</th><th>Secuencia</th><th /></tr></thead>
            <tbody>
              {useCases.map((u) => {
                const seqs = p.sequences.filter((s) => s.useCaseId === u.id);
                return (
                  <tr key={u.id}>
                    <td>{u.data.name || '(sin nombre)'}</td>
                    <td>{p.requirements.filter((r) => r.useCaseIds.includes(u.id)).length || '—'}</td>
                    <td>{u.data.scenarios.length || '—'}</td>
                    <td>{p.classes.classes.filter((c) => c.useCaseIds.includes(u.id)).length || '—'}</td>
                    <td>{seqs.length ? <button type="button" onClick={() => onOpenSequence(seqs[0].id)}>Ver ({seqs.length})</button> : '—'}</td>
                    <td><button type="button" onClick={() => onGenerate(u.id)}>{seqs.length ? 'Regenerar' : 'Generar'}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
