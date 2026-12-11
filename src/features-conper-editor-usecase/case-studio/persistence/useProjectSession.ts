import { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from '../../use-case-editor/hooks/useHistory';
import type { CaseProject } from '../types';
import { emptyProject } from '../model/factory';
import { normalizeProject, serializeProject } from '../model/normalize';
import { ApiError, projectsApi } from './api';

export type LoadState = 'loading' | 'ready' | 'error';
export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

const DEBOUNCE_MS = 1500;
const json = (p: CaseProject) => JSON.stringify(serializeProject(p));

/** Carga un proyecto, mantiene su historial de cambios y lo guarda solo. */
export function useProjectSession(id: string) {
  const history = useHistory<CaseProject>(() => emptyProject());
  const { doc, reset } = history;
  const [load, setLoad] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState('');
  const [tick, setTick] = useState(0);

  const docRef = useRef(doc);
  docRef.current = doc;
  /** Última versión conocida en el servidor */
  const base = useRef<{ updatedAt: string; json: string } | null>(null);
  const saving = useRef(false);

  const fetchProject = useCallback(async () => {
    setLoad('loading');
    try {
      const rec = await projectsApi.get(id);
      const project = normalizeProject(rec.data);
      project.meta.name = project.meta.name || rec.name;
      reset(project);
      base.current = { updatedAt: rec.updatedAt, json: json(project) };
      setStatus('saved');
      setLoad('ready');
    } catch (e) {
      setLoadError(e instanceof ApiError && e.status === 401 ? 'Inicia sesión para abrir este proyecto.' : e instanceof Error ? e.message : 'No se pudo abrir el proyecto.');
      setLoad('error');
    }
  }, [id, reset]);

  useEffect(() => { void fetchProject(); }, [fetchProject]);

  const save = useCallback(async (overwrite = false) => {
    if (load !== 'ready' || !base.current || saving.current) return;
    const snapshot = docRef.current;
    const snapshotJson = json(snapshot);
    if (!overwrite && snapshotJson === base.current.json) { setStatus('saved'); return; }
    saving.current = true;
    setStatus('saving');
    try {
      const res = await projectsApi.save(id, {
        name: snapshot.meta.name.trim() || 'Proyecto sin título',
        data: serializeProject(snapshot),
        baseUpdatedAt: overwrite ? undefined : base.current.updatedAt,
      });
      base.current = { updatedAt: res.updatedAt, json: snapshotJson };
      setStatus('saved');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        base.current = { ...base.current, updatedAt: e.payload?.updatedAt ?? base.current.updatedAt };
        setStatus('conflict');
      } else {
        setSaveError(e instanceof Error ? e.message : 'No se pudo guardar.');
        setStatus('error');
      }
    } finally {
      saving.current = false;
      setTick((t) => t + 1); // revisa si hubo cambios mientras se guardaba
    }
  }, [id, load]);

  // Guardado automático con espera
  useEffect(() => {
    if (load !== 'ready' || !base.current || status === 'conflict' || status === 'saving') return;
    if (json(doc) === base.current.json) { if (status !== 'saved') setStatus('saved'); return; }
    if (status !== 'error') setStatus('dirty');
    const timer = setTimeout(() => void save(), status === 'error' ? 8000 : DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, load, tick, save]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (status !== 'saved') event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [status]);

  return {
    ...history,
    load, loadError, status, saveError,
    save: () => save(),
    /** Resolver un conflicto conservando los cambios locales */
    overwrite: () => save(true),
    /** Resolver un conflicto descartando los cambios locales */
    reload: fetchProject,
  };
}

export type ProjectSession = ReturnType<typeof useProjectSession>;
