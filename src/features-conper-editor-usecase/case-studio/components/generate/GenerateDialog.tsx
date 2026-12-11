import { useEffect, useMemo, useState } from 'react';
import type { CaseProject } from '../../types';
import { generateFromUseCase, type GenerateResult } from '../../model/generate/fromUseCase';
import { getUseCaseInfo, suggestEntities } from '../../model/generate/suggestEntities';
import { Check, SelectField } from '../common/Fields';
import styles from '../../studio.module.css';

interface Props {
  project: CaseProject;
  initialUseCaseId?: string;
  onClose: () => void;
  onApply: (result: GenerateResult) => void;
}

export function GenerateDialog({ project, initialUseCaseId, onClose, onApply }: Props) {
  const useCases = project.useCases.nodes.filter((n) => n.type === 'useCase');
  const firstPending = useCases.find((u) => !project.sequences.some((s) => s.useCaseId === u.id));
  const [ucId, setUcId] = useState(initialUseCaseId && useCases.some((u) => u.id === initialUseCaseId) ? initialUseCaseId : (firstPending ?? useCases[0])?.id ?? '');
  const [entities, setEntities] = useState('');
  const [edited, setEdited] = useState(false);
  const [repos, setRepos] = useState(true);
  const [replace, setReplace] = useState(true);

  const info = useMemo(() => (ucId ? getUseCaseInfo(project, ucId) : null), [project, ucId]);
  const hasSequence = project.sequences.some((s) => s.useCaseId === ucId);
  const steps = info?.scenarios.filter((s) => s.type === 'Básico').reduce((n, s) => n + s.steps.length, 0) ?? 0;

  useEffect(() => {
    if (!edited && ucId) setEntities(suggestEntities(project, ucId).join('\n'));
  }, [ucId, edited, project]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const apply = () => {
    const list = entities.split('\n').map((l) => l.trim()).filter(Boolean);
    onApply(generateFromUseCase(project, ucId, { entities: list, withRepositories: repos, replaceSequence: replace }));
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Generar diagramas" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog}>
        <h2>Generar clases y secuencia</h2>
        {!useCases.length ? (
          <p>Primero crea al menos un caso de uso en el diagrama de casos de uso.</p>
        ) : (
          <>
            <SelectField label="Caso de uso" value={ucId} options={useCases.map((u) => ({ value: u.id, label: u.data.name || '(sin nombre)' }))}
              onChange={(v) => { setUcId(v); setEdited(false); }} />
            {info && (
              <p className={styles.hint}>
                Actores: {info.actors.join(', ') || 'ninguno'} · Pasos del flujo básico: {steps}
                {info.included.length > 0 && ` · Incluye: ${info.included.map((i) => i.name).join(', ')}`}
                {info.extensions.length > 0 && ` · Extendido por: ${info.extensions.map((i) => i.name).join(', ')}`}
              </p>
            )}
            {steps === 0 && <p className={styles.hint}>⚠️ Este caso de uso no tiene flujo básico: se generará solo el esqueleto. Documenta sus escenarios en el editor de casos de uso para obtener mensajes.</p>}
            <label className={styles.field}>
              Entidades del dominio (una por línea)
              <textarea rows={5} value={entities} onChange={(e) => { setEntities(e.target.value); setEdited(true); }} />
            </label>
            <p className={styles.hint}>Sugeridas a partir de los textos del caso de uso. Corrígelas: esto es lo que más define el diseño.</p>
            <Check label="Incluir repositorios (acceso a datos)" checked={repos} onChange={setRepos} />
            {hasSequence && <Check label="Reemplazar la secuencia existente de este caso de uso" checked={replace} onChange={setReplace} />}
            <p className={styles.hint}>Se crea una estructura Boundary–Control–Entity. Las clases que ya existen con el mismo nombre se conservan y solo se les agregan los miembros que falten.</p>
          </>
        )}
        <div className={styles.actions}>
          <button type="button" onClick={onClose}>Cancelar</button>
          <button type="button" className={styles.primary} disabled={!ucId} onClick={apply}>Generar</button>
        </div>
      </div>
    </div>
  );
}
