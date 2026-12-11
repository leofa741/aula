'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { projectsApi } from '../../persistence/api';
import { notebooksApi, type GenerateStats, type NotebookRecord, type PlanInfo } from '../../notebook/api';
import { UsageMeter } from './NotebookList';
import { DEFAULT_SETTINGS, LIMITS, SOURCE_KIND_LABELS, type GenerationSettings, type NotebookSource, type SourceKind } from '../../ai/types';
import { Check, SelectField, TextField } from '../common/Fields';
import styles from '../../studio.module.css';

type Tab = 'sources' | 'generate' | 'ask';
type Save = 'saved' | 'dirty' | 'saving' | 'error';
type StepState = 'idle' | 'running' | 'done' | 'error';

const SAVE_LABEL: Record<Save, string> = { saved: 'Guardado', dirty: 'Cambios sin guardar', saving: 'Guardando…', error: 'Error al guardar' };
const KINDS = Object.keys(SOURCE_KIND_LABELS) as SourceKind[];
const newId = () => `src_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const guessKind = (name: string, existing: NotebookSource[]): SourceKind => {
  if (/requisit|requirement|rf|rnf/i.test(name)) return 'requirements';
  if (/enunciad|proyecto|descrip|alcance|brief/i.test(name) || !existing.some((s) => s.kind === 'statement')) return 'statement';
  return 'other';
};

export function NotebookWorkspace({ notebookId, backHref = '/cuadernos', projectsPath = '/casos-de-uso' }: { notebookId: string; backHref?: string; projectsPath?: string }) {
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [sources, setSources] = useState<NotebookSource[]>([]);
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>('sources');
  const [save, setSave] = useState<Save>('saved');
  const [saveError, setSaveError] = useState('');
  const [selId, setSelId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const refreshPlan = useCallback(() => { notebooksApi.usage().then(setPlan).catch(() => undefined); }, []);
  useEffect(() => { refreshPlan(); }, [refreshPlan]);

  const latest = useRef({ name, sources, settings });
  latest.current = { name, sources, settings };
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void> | null>(null);

  const notify = useCallback((message: string, error = false) => setToast({ message, error }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshProjects = useCallback(async () => {
    try {
      const list = await projectsApi.list();
      setProjectNames(Object.fromEntries(list.map((p) => [p._id, p.name])));
    } catch { /* la lista de nombres es solo informativa */ }
  }, []);

  const fetchNotebook = useCallback(async () => {
    setLoad('loading');
    try {
      const nb: NotebookRecord = await notebooksApi.get(notebookId);
      setName(nb.name);
      setSources(Array.isArray(nb.sources) ? nb.sources : []);
      setSettings({ ...DEFAULT_SETTINGS, ...(nb.settings ?? {}) });
      setProjectIds((nb.projectIds ?? []).map(String));
      setSelId(nb.sources?.[0]?.id ?? null);
      dirty.current = false;
      setSave('saved');
      setLoad('ready');
      void refreshProjects();
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'No se pudo cargar el cuaderno.');
      setLoad('error');
    }
  }, [notebookId, refreshProjects]);
  useEffect(() => { void fetchNotebook(); }, [fetchNotebook]);

  const flush = useCallback(async () => {
    if (saving.current) await saving.current;
    if (!dirty.current) return;
    dirty.current = false;
    setSave('saving');
    const snapshot = latest.current;
    saving.current = (async () => {
      try {
        await notebooksApi.save(notebookId, { name: snapshot.name.trim() || 'Cuaderno sin título', sources: snapshot.sources, settings: snapshot.settings });
        setSave(dirty.current ? 'dirty' : 'saved');
        setSaveError('');
      } catch (e) {
        dirty.current = true;
        setSave('error');
        setSaveError(e instanceof Error ? e.message : 'No se pudo guardar.');
        throw e;
      } finally {
        saving.current = null;
      }
    })();
    await saving.current;
  }, [notebookId]);

  const touch = useCallback(() => {
    dirty.current = true;
    setSave('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush().catch(() => undefined); }, 900);
  }, [flush]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const total = sources.reduce((n, s) => n + s.chars, 0);
  const setSourcesTouch = (fn: (s: NotebookSource[]) => NotebookSource[]) => { setSources(fn); touch(); };
  const patchSource = (id: string, patch: Partial<NotebookSource>) =>
    setSourcesTouch((all) => all.map((s) => (s.id === id ? { ...s, ...patch, chars: patch.text !== undefined ? patch.text.length : s.chars } : s)));
  const patchSettings = (patch: Partial<GenerationSettings>) => { setSettings((s) => ({ ...s, ...patch })); touch(); };

  /* ───── Fuentes: subir y pegar ───── */
  const [uploading, setUploading] = useState(false);
  const [paste, setPaste] = useState({ name: '', text: '' });
  const fileInput = useRef<HTMLInputElement>(null);

  const addSource = (src: Omit<NotebookSource, 'id' | 'chars'>): boolean => {
    if (latest.current.sources.length >= LIMITS.maxSources) { notify(`Máximo ${LIMITS.maxSources} fuentes por cuaderno.`, true); return false; }
    if (latest.current.sources.reduce((n, s) => n + s.chars, 0) + src.text.length > LIMITS.maxTotalChars) { notify(`Las fuentes no pueden superar ${LIMITS.maxTotalChars.toLocaleString('es')} caracteres en total.`, true); return false; }
    const id = newId();
    setSourcesTouch((all) => [...all, { ...src, id, chars: src.text.length }]);
    setSelId(id);
    return true;
  };

  const uploadFiles = async (files: FileList | File[]) => {
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        try {
          const res = await notebooksApi.upload(file);
          if (addSource({ name: res.name, kind: guessKind(res.name, latest.current.sources), text: res.text }) && res.truncated)
            notify(`«${res.name}» era muy largo y se recortó a ${LIMITS.maxCharsPerSource.toLocaleString('es')} caracteres.`, true);
        } catch (e) {
          notify(`${file.name}: ${e instanceof Error ? e.message : 'no se pudo procesar'}`, true);
        }
      }
    } finally {
      setUploading(false);
    }
  };

  /* ───── Generación ───── */
  const [steps, setSteps] = useState<{ analysis: StepState; er: StepState }>({ analysis: 'idle', er: 'idle' });
  const [stepError, setStepError] = useState('');
  const [result, setResult] = useState<{ projectId: string; stats: GenerateStats; entities?: number } | null>(null);
  const running = steps.analysis === 'running' || steps.er === 'running';

  const generate = async () => {
    setStepError('');
    setResult(null);
    setSteps({ analysis: 'running', er: 'idle' });
    let projectId = '';
    try {
      await flush();
      const a = await notebooksApi.analyze(notebookId);
      projectId = a.projectId;
      setProjectIds((ids) => [...ids, a.projectId]);
      setResult({ projectId: a.projectId, stats: a.stats });
      setSteps({ analysis: 'done', er: 'running' });
      refreshPlan();
      void refreshProjects();
    } catch (e) {
      setSteps({ analysis: 'error', er: 'idle' });
      setStepError(e instanceof Error ? e.message : 'No se pudo generar el proyecto.');
      return;
    }
    await runDataModel(projectId);
  };

  const runDataModel = async (projectId: string) => {
    setStepError('');
    setSteps((s) => ({ ...s, er: 'running' }));
    try {
      const r = await notebooksApi.dataModel(notebookId, projectId);
      setResult((prev) => (prev ? { ...prev, entities: r.entities, stats: { ...prev.stats, classes: r.classes } } : prev));
      setSteps((s) => ({ ...s, er: 'done' }));
      refreshPlan();
    } catch (e) {
      setSteps((s) => ({ ...s, er: 'error' }));
      setStepError(`El proyecto se creó, pero falló el modelo de datos: ${e instanceof Error ? e.message : 'error desconocido'}`);
    }
  };

  /* ───── Preguntar ───── */
  const [chat, setChat] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const ask = async () => {
    const q = question.trim();
    if (!q || asking) return;
    setAsking(true);
    setQuestion('');
    const history = chat;
    setChat([...history, { role: 'user', content: q }]);
    try {
      await flush();
      const res = await notebooksApi.ask(notebookId, q, history);
      setChat((c) => [...c, { role: 'assistant', content: res.answer }]);
      refreshPlan();
    } catch (e) {
      setChat((c) => [...c, { role: 'assistant', content: `⚠️ ${e instanceof Error ? e.message : 'No se pudo responder.'}` }]);
    } finally {
      setAsking(false);
    }
  };

  if (load === 'loading') return <div className={styles.studio}><p className={styles.pad}>Cargando cuaderno…</p></div>;
  if (load === 'error') {
    return (
      <div className={styles.studio}>
        <div className={styles.pad}>
          <p role="alert">{loadError}</p>
          <div className={styles.row} style={{ justifyContent: 'flex-start' }}>
            <button type="button" onClick={() => void fetchNotebook()}>Reintentar</button>
            <Link href={backHref}>Volver a mis cuadernos</Link>
          </div>
        </div>
      </div>
    );
  }

  const selected = sources.find((s) => s.id === selId) ?? null;
  const hasStatement = sources.some((s) => s.kind === 'statement' && s.chars > 50);
  const stepIcon = (s: StepState) => (s === 'done' ? '✅' : s === 'running' ? '⏳' : s === 'error' ? '❌' : '○');
  const tabs: [Tab, string][] = [['sources', `Fuentes (${sources.length})`], ['generate', 'Generar proyecto'], ['ask', 'Preguntar']];

  return (
    <div className={styles.studio}>
      <header className={styles.header}>
        <Link className={styles.back} href={backHref}>← Cuadernos</Link>
        <input className={styles.name} aria-label="Nombre del cuaderno" value={name} onChange={(e) => { setName(e.target.value); touch(); }} />
        <span className={`${styles.status} ${save === 'saved' ? styles.statusSaved : save === 'error' ? styles.statusError : save === 'saving' ? styles.statusSaving : styles.statusDirty}`} role="status" title={save === 'error' ? saveError : undefined}>{SAVE_LABEL[save]}</span>
        <span className={styles.spacer} />
        <button type="button" className={styles.primary} disabled={running || !hasStatement} title={hasStatement ? '' : 'Agrega primero el enunciado del proyecto'} onClick={() => { setTab('generate'); void generate(); }}>Generar proyecto</button>
      </header>

      <nav className={styles.tabs} role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={`${styles.tab} ${tab === key ? styles.tabActive : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      <div className={styles.body}>
        {tab === 'sources' && (
          <div className={styles.split} style={{ gridTemplateColumns: 'minmax(300px, 380px) minmax(0, 1fr)' }}>
            <aside className={styles.side} style={{ overflowY: 'auto' }}>
              <div
                className={styles.card}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (e.dataTransfer?.files?.length) void uploadFiles(e.dataTransfer.files); }}
              >
                <b>Subir documentos</b>
                <p className={styles.hint}>PDF, DOCX, TXT o Markdown. Arrástralos aquí o elige archivos. Sube por separado el enunciado y los requisitos.</p>
                <button type="button" className={styles.primary} disabled={uploading} onClick={() => fileInput.current?.click()}>{uploading ? 'Procesando…' : 'Elegir archivos'}</button>
                <input ref={fileInput} type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.markdown,.csv,.json,text/*,application/pdf" onChange={(e) => { if (e.target.files?.length) void uploadFiles(e.target.files); e.target.value = ''; }} />
              </div>

              <div className={styles.card}>
                <b>Pegar texto</b>
                <TextField label="Nombre" value={paste.name} placeholder="Ej.: Enunciado" onChange={(v) => setPaste((p) => ({ ...p, name: v }))} />
                <label className={styles.field}>Contenido<textarea rows={5} value={paste.text} onChange={(e) => setPaste((p) => ({ ...p, text: e.target.value }))} /></label>
                <button type="button" disabled={paste.text.trim().length < 20} onClick={() => {
                  const nm = paste.name.trim() || 'Texto pegado';
                  if (addSource({ name: nm, kind: guessKind(nm, sources), text: paste.text.trim() })) setPaste({ name: '', text: '' });
                }}>Agregar como fuente</button>
              </div>

              <h3 className={styles.h3}>Fuentes · {total.toLocaleString('es')} / {LIMITS.maxTotalChars.toLocaleString('es')} caracteres</h3>
              <div className={styles.list}>
                {sources.map((s) => (
                  <button key={s.id} type="button" className={`${styles.item} ${s.id === selId ? styles.active : ''}`} onClick={() => setSelId(s.id)}>
                    <b>{s.name}</b> <span className={styles.hint}>· {SOURCE_KIND_LABELS[s.kind]} · {s.chars.toLocaleString('es')} car.</span>
                  </button>
                ))}
                {!sources.length && <p className={styles.hint}>Todavía no hay fuentes.</p>}
              </div>
            </aside>

            <section className={styles.pad} style={{ overflow: 'auto' }}>
              {selected ? (
                <>
                  <div className={styles.row}>
                    <TextField label="Nombre" value={selected.name} onChange={(v) => patchSource(selected.id, { name: v })} />
                    <SelectField label="Tipo de fuente" value={selected.kind} onChange={(v) => patchSource(selected.id, { kind: v as SourceKind })} options={KINDS.map((k) => ({ value: k, label: SOURCE_KIND_LABELS[k] }))} />
                    <button type="button" className={styles.danger} style={{ flex: 'none', alignSelf: 'flex-end' }} onClick={() => { setSourcesTouch((all) => all.filter((s) => s.id !== selected.id)); setSelId(null); }}>Quitar</button>
                  </div>
                  <label className={styles.field}>
                    Texto de la fuente (puedes corregirlo antes de generar)
                    <textarea rows={24} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} value={selected.text} maxLength={LIMITS.maxCharsPerSource} onChange={(e) => patchSource(selected.id, { text: e.target.value })} />
                  </label>
                </>
              ) : <p className={styles.hint}>Selecciona una fuente para revisarla o edítala después de subirla.</p>}
            </section>
          </div>
        )}

        {tab === 'generate' && (
          <div className={styles.pad} style={{ overflow: 'auto', maxWidth: 860, margin: '0 auto', width: '100%' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Generar la base del proyecto</h2>
            <p className={styles.hint}>La IA lee tus fuentes y crea un proyecto nuevo y editable: actores, casos de uso con sus flujos, requisitos, diagrama de clases, secuencias y modelo entidad-relación. Después lo personalizas a tu medida y exportas el código en C#, Java o TypeScript.</p>

            <div className={styles.card}>
              <div className={styles.row} style={{ flexWrap: 'wrap' }}>
                <label className={styles.field}>Cantidad de actores<input type="number" min={1} max={LIMITS.maxActors} placeholder="Automático" value={settings.actors ?? ''} onChange={(e) => patchSettings({ actors: e.target.value ? Number(e.target.value) : null })} /></label>
                <label className={styles.field}>Cantidad de casos de uso<input type="number" min={1} max={LIMITS.maxUseCases} placeholder="Automático" value={settings.useCases ?? ''} onChange={(e) => patchSettings({ useCases: e.target.value ? Number(e.target.value) : null })} /></label>
                <SelectField label="Nivel de detalle" value={settings.detail} onChange={(v) => patchSettings({ detail: v as 'basic' | 'detailed' })} options={[{ value: 'detailed', label: 'Detallado (más pasos y flujos)' }, { value: 'basic', label: 'Básico' }]} />
              </div>
              <Check label="Crear clases Repository para acceso a datos" checked={settings.withRepositories} onChange={(v) => patchSettings({ withRepositories: v })} />
              <label className={styles.field}>Indicaciones adicionales (opcional)
                <textarea rows={3} maxLength={1500} placeholder="Ej.: es un sistema para una biblioteca escolar; los pagos se hacen con tarjeta; hay tres roles…" value={settings.notes} onChange={(e) => patchSettings({ notes: e.target.value })} />
              </label>
              <p className={styles.hint}>Dejar actores o casos de uso vacío permite que la IA decida según el enunciado.</p>
              {plan && <UsageMeter plan={plan} />}
              <div className={styles.row}>
                <button type="button" className={styles.primary} disabled={running || !hasStatement} onClick={() => void generate()}>{running ? 'Generando…' : projectIds.length ? 'Generar otro proyecto' : 'Generar proyecto'}</button>
                {!hasStatement && <span className={styles.hint}>Agrega una fuente de tipo «Enunciado del proyecto».</span>}
              </div>
            </div>

            {(running || steps.analysis !== 'idle') && (
              <div className={styles.card} aria-live="polite">
                <div>{stepIcon(steps.analysis)} Analizando fuentes: actores, casos de uso, requisitos, clases y secuencias {steps.analysis === 'running' && <span className={styles.hint}>(puede tardar uno o dos minutos)</span>}</div>
                <div>{stepIcon(steps.er)} Diseñando el modelo entidad-relación {steps.er === 'running' && <span className={styles.hint}>(unos segundos más)</span>}</div>
                {stepError && <p role="alert" style={{ color: '#b91c1c' }}>{stepError}</p>}
                {steps.er === 'error' && result && <button type="button" disabled={running} onClick={() => void runDataModel(result.projectId)}>Reintentar modelo de datos</button>}
              </div>
            )}

            {result && (
              <div className={styles.card}>
                <b>Proyecto generado</b>
                <p className={styles.hint}>{result.stats.actors} actores · {result.stats.useCases} casos de uso · {result.stats.requirements} requisitos · {result.stats.classes} clases · {result.stats.sequences} secuencias{result.entities !== undefined ? ` · ${result.entities} entidades` : ''}</p>
                <Link className={styles.primary} href={`${projectsPath}/${result.projectId}`} style={{ display: 'inline-block', padding: '6px 12px', textDecoration: 'none' }}>Abrir el proyecto y personalizarlo →</Link>
                <p className={styles.hint}>Revisa lo generado: es un punto de partida creado por IA y puede tener errores o supuestos.</p>
              </div>
            )}

            {projectIds.length > 0 && (
              <>
                <h3 className={styles.h3}>Proyectos de este cuaderno</h3>
                <div className={styles.list}>
                  {[...projectIds].reverse().map((pid) => (
                    <Link key={pid} className={styles.item} href={`${projectsPath}/${pid}`}>{projectNames[pid] ?? 'Proyecto (puede haberse eliminado)'}</Link>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'ask' && (
          <div className={styles.pad} style={{ display: 'flex', flexDirection: 'column', maxWidth: 860, margin: '0 auto', width: '100%', minHeight: 0 }}>
            <p className={styles.hint}>Pregunta sobre tus fuentes: «¿qué roles aparecen?», «¿falta algún requisito de seguridad?», «resume el alcance». Responde solo con lo que dicen tus documentos.</p>
            <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 0' }}>
              {chat.map((m, i) => (
                <div key={i} className={styles.card} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', whiteSpace: 'pre-wrap' }}>{m.content}</div>
              ))}
              {asking && <div className={styles.hint}>Pensando…</div>}
            </div>
            <div className={styles.row}>
              <input aria-label="Pregunta" placeholder={sources.length ? 'Escribe tu pregunta…' : 'Agrega fuentes para poder preguntar'} disabled={!sources.length} value={question} maxLength={1500} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void ask()} />
              <button type="button" className={styles.primary} style={{ flex: 'none' }} disabled={asking || !question.trim() || !sources.length} onClick={() => void ask()}>Preguntar</button>
            </div>
          </div>
        )}
        {toast && <div role="status" className={`${styles.toast} ${toast.error ? styles.toastError : ''}`}>{toast.message}</div>}
      </div>
    </div>
  );
}
