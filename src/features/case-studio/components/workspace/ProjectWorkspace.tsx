'use client';

import { useCallback, useDeferredValue, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { ReactFlowProvider } from '@xyflow/react';
import type { UcDocument } from '../../../use-case-editor/types';
import { UseCaseCanvas } from '../../../use-case-editor/components/UseCaseEditor';
import { useUseCaseActions, type DocStore } from '../../../use-case-editor/hooks/useUseCaseActions';
import { useProjectSession, type SaveStatus } from '../../persistence/useProjectSession';
import { validateProject, type ProjectProblem } from '../../model/validate';
import { pruneUseCaseRefs } from '../../model/classOps';
import type { GenerateResult } from '../../model/generate/fromUseCase';
import { exportBundle, exportCodeZip, exportHtml, exportMarkdown, exportProjectJson, exportSql, exportUseCaseDiagram, exportXmi } from '../../export';
import { ExportMenu } from '../common/ExportMenu';
import { RequirementsEditor } from '../requirements/RequirementsEditor';
import { ClassDiagramEditor } from '../classes/ClassDiagramEditor';
import { ErEditor } from '../er/ErEditor';
import { SequenceEditor } from '../sequence/SequenceEditor';
import { GenerateDialog } from '../generate/GenerateDialog';
import { DocumentationPanel } from '../docs/DocumentationPanel';
import { OverviewPanel } from './OverviewPanel';
import styles from '../../studio.module.css';

type Tab = 'overview' | 'useCases' | 'requirements' | 'classes' | 'sequences' | 'er' | 'docs';

const STATUS: Record<SaveStatus, { label: string; cls: string }> = {
  saved: { label: 'Guardado', cls: styles.statusSaved },
  dirty: { label: 'Cambios sin guardar', cls: styles.statusDirty },
  saving: { label: 'Guardando…', cls: styles.statusSaving },
  error: { label: 'Error al guardar', cls: styles.statusError },
  conflict: { label: 'Conflicto', cls: styles.statusConflict },
};

export function ProjectWorkspace({ projectId, backHref = '/casos-de-uso' }: { projectId: string; backHref?: string }) {
  const session = useProjectSession(projectId);
  const { doc: project, load, status } = session;
  const [tab, setTab] = useState<Tab>('overview');
  const [sel, setSel] = useState<{ req: string | null; cls: string | null; seq: string | null }>({ req: null, cls: null, seq: null });
  const [gen, setGen] = useState<{ useCaseId?: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);

  const notify = useCallback((message: string, error = false) => setToast({ message, error }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // El diagrama de casos de uso comparte historial con el resto del proyecto
  const ucStore = useMemo<DocStore<UcDocument>>(() => ({
    doc: project.useCases,
    commit: (u, k) => session.commit((p) => ({ ...p, useCases: u(p.useCases) }), k),
    patch: (u) => session.patch((p) => ({ ...p, useCases: u(p.useCases) })),
    checkpoint: session.checkpoint, undo: session.undo, redo: session.redo, canUndo: session.canUndo, canRedo: session.canRedo,
  }), [project.useCases, session.commit, session.patch, session.checkpoint, session.undo, session.redo, session.canUndo, session.canRedo]);
  const ucApi = useUseCaseActions(ucStore);

  // Si se borra un caso de uso, se limpian las referencias a él
  const patch = session.patch;
  useEffect(() => {
    if (load === 'ready') patch((p) => pruneUseCaseRefs(p));
  }, [project.useCases.nodes, load, patch]);

  const deferredProject = useDeferredValue(project);
  const problems = useMemo(() => validateProject(deferredProject), [deferredProject]);

  const focus = (p: ProjectProblem) => {
    const has = (list: { id: string }[]) => list.some((x) => x.id === p.targetId);
    if (p.area === 'useCases') { setTab('useCases'); ucApi.select(p.targetId); }
    else if (p.area === 'requirements') { setTab('requirements'); if (has(project.requirements)) setSel((s) => ({ ...s, req: p.targetId })); }
    else if (p.area === 'classes') { setTab('classes'); setSel((s) => ({ ...s, cls: p.targetId })); }
    else if (has(project.sequences)) { setTab('sequences'); setSel((s) => ({ ...s, seq: p.targetId })); }
    else setGen({ useCaseId: p.targetId });
  };

  const applyGenerated = (result: GenerateResult) => {
    session.commit(() => result.project);
    setGen(null);
    setSel((s) => ({ ...s, seq: result.summary.sequenceId }));
    setTab('sequences');
    const { classesCreated: c, classesUpdated: u, relationsCreated: r, messages: m } = result.summary;
    notify(`Generado: ${c} clase(s) nuevas, ${u} actualizadas, ${r} relación(es) y ${m} mensaje(s).`);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === 's') { event.preventDefault(); void session.save(); return; }
    if (event.defaultPrevented || (event.target as HTMLElement).closest('input, textarea, select')) return;
    const key = event.key.toLowerCase();
    if (mod && key === 'z') { event.preventDefault(); if (event.shiftKey) session.redo(); else session.undo(); }
    else if (mod && key === 'y') { event.preventDefault(); session.redo(); }
  };

  if (load === 'loading') return <div className={styles.studio}><p className={styles.pad}>Cargando proyecto…</p></div>;
  if (load === 'error') {
    return (
      <div className={styles.studio}>
        <div className={styles.pad}>
          <p role="alert">{session.loadError}</p>
          <div className={styles.row} style={{ justifyContent: 'flex-start' }}>
            <button type="button" onClick={() => void session.reload()}>Reintentar</button>
            <Link href={backHref}>Volver a mis proyectos</Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: [Tab, string][] = [
    ['overview', 'Resumen'],
    ['useCases', `Casos de uso (${project.useCases.nodes.filter((n) => n.type === 'useCase').length})`],
    ['requirements', `Requisitos (${project.requirements.length})`],
    ['classes', `Clases (${project.classes.classes.length})`],
    ['sequences', `Secuencia (${project.sequences.length})`],
    ['er', `Entidad-relación (${project.er.entities.length})`],
    ['docs', 'Documentación'],
  ];
  const st = STATUS[status];

  return (
    <div className={styles.studio} onKeyDown={onKeyDown} tabIndex={-1}>
      <header className={styles.header}>
        <Link className={styles.back} href={backHref}>← Proyectos</Link>
        <input className={styles.name} aria-label="Nombre del proyecto" value={project.meta.name} onChange={(e) => session.commit((p) => ({ ...p, meta: { ...p.meta, name: e.target.value } }), 'meta:name')} />
        <span className={`${styles.status} ${st.cls}`} role="status" title={status === 'error' ? session.saveError : undefined}>{st.label}</span>
        <span className={styles.spacer} />
        <button type="button" onClick={session.undo} disabled={!session.canUndo} title="Ctrl+Z">Deshacer</button>
        <button type="button" onClick={session.redo} disabled={!session.canRedo} title="Ctrl+Y">Rehacer</button>
        <button type="button" onClick={() => void session.save()} disabled={status === 'saved' || status === 'saving'} title="Ctrl+S">Guardar</button>
        <ExportMenu onError={(m) => notify(m, true)} groups={[
          { title: 'Todo', items: [{ label: 'Paquete completo (ZIP)', run: () => exportBundle(project) }] },
          { title: 'Documentación', items: [
            { label: 'Documento HTML', run: () => exportHtml(project) },
            { label: 'Markdown', run: () => exportMarkdown(project) },
          ] },
          { title: 'Modelo', items: [
            { label: 'Proyecto JSON', run: () => exportProjectJson(project) },
            { label: 'XMI 2.1', run: () => exportXmi(project) },
            { label: 'Modelo de datos (SQL)', run: () => exportSql(project) },
            { label: 'Casos de uso (PNG)', run: () => exportUseCaseDiagram(project, 'png') },
            { label: 'Casos de uso (SVG)', run: () => exportUseCaseDiagram(project, 'svg') },
          ] },
          { title: 'Código de las clases', items: [
            { label: 'C# (ZIP)', run: () => exportCodeZip(project, 'csharp') },
            { label: 'Java (ZIP)', run: () => exportCodeZip(project, 'java') },
            { label: 'TypeScript (ZIP)', run: () => exportCodeZip(project, 'typescript') },
          ] },
        ]} />
      </header>

      {status === 'conflict' && (
        <div className={styles.banner} role="alert">
          <span>Este proyecto se guardó desde otra pestaña o dispositivo. ¿Qué versión conservas?</span>
          <button type="button" onClick={() => void session.overwrite()}>Conservar mis cambios</button>
          <button type="button" onClick={() => void session.reload()}>Cargar la versión guardada</button>
        </div>
      )}
      {status === 'error' && <div className={styles.banner} role="alert">{session.saveError} Se reintentará automáticamente.<button type="button" onClick={() => void session.save()}>Reintentar ahora</button></div>}

      <nav className={styles.tabs} role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={`${styles.tab} ${tab === key ? styles.tabActive : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      <div className={styles.body}>
        {tab === 'overview' && <OverviewPanel session={session} onGenerate={(id) => setGen({ useCaseId: id })} onOpenSequence={(id) => { setSel((s) => ({ ...s, seq: id })); setTab('sequences'); }} />}
        {tab === 'useCases' && <ReactFlowProvider><UseCaseCanvas api={ucApi} embedded /></ReactFlowProvider>}
        {tab === 'requirements' && <RequirementsEditor session={session} selectedId={sel.req} onSelect={(id) => setSel((s) => ({ ...s, req: id }))} />}
        {tab === 'classes' && <ClassDiagramEditor session={session} selectedId={sel.cls} onSelect={(id) => setSel((s) => ({ ...s, cls: id }))} onGenerate={() => setGen({})} notify={notify} />}
        {tab === 'sequences' && <SequenceEditor session={session} selectedId={sel.seq} onSelect={(id) => setSel((s) => ({ ...s, seq: id }))} onGenerate={(id) => setGen({ useCaseId: id })} notify={notify} />}
        {tab === 'er' && <ErEditor session={session} notify={notify} />}
        {tab === 'docs' && <DocumentationPanel project={project} notify={notify} />}
        {toast && <div role="status" className={`${styles.toast} ${toast.error ? styles.toastError : ''}`}>{toast.message}</div>}
      </div>

      <footer className={styles.footer}>
        <details className={styles.problems}>
          <summary>{problems.length ? `Validación del proyecto: ${problems.length} observación(es)` : 'Validación del proyecto: sin observaciones'}</summary>
          <ul>
            {problems.map((p) => (
              <li key={p.id}><button type="button" onClick={() => focus(p)}>{p.severity === 'error' ? '⛔' : '⚠️'} {p.message}</button></li>
            ))}
          </ul>
        </details>
      </footer>

      {gen && <GenerateDialog project={project} initialUseCaseId={gen.useCaseId} onClose={() => setGen(null)} onApply={applyGenerated} />}
    </div>
  );
}
