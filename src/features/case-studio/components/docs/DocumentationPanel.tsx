import { useDeferredValue, useMemo, useRef, useState } from 'react';
import type { CaseProject } from '../../types';
import { exportBundle, exportHtml, exportMarkdown, exportProjectJson, exportXmi, toHtml, toMarkdown } from '../../export';
import { ExportMenu } from '../common/ExportMenu';
import styles from '../../studio.module.css';

export function DocumentationPanel({ project, notify }: { project: CaseProject; notify: (m: string, error?: boolean) => void }) {
  const deferred = useDeferredValue(project);
  const [mode, setMode] = useState<'html' | 'md'>('html');
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => (mode === 'html' ? toHtml(deferred) : ''), [deferred, mode]);
  const md = useMemo(() => (mode === 'md' ? toMarkdown(deferred) : ''), [deferred, mode]);

  return (
    <div className={styles.fill}>
      <div className={styles.subbar}>
        <span className={styles.segmented}>
          <button type="button" className={mode === 'html' ? styles.active : undefined} onClick={() => setMode('html')}>Documento</button>
          <button type="button" className={mode === 'md' ? styles.active : undefined} onClick={() => setMode('md')}>Markdown</button>
        </span>
        {mode === 'html' && <button type="button" onClick={() => frame.current?.contentWindow?.print()} title="En el cuadro de impresión elige «Guardar como PDF»">Imprimir / PDF</button>}
        <span className={styles.spacer} />
        <span className={styles.hint}>Especificación completa: actores, requisitos, casos de uso, clases, secuencias y trazabilidad.</span>
        <ExportMenu label="Exportar documentación" onError={(m) => notify(m, true)} groups={[
          { title: 'Documento', items: [
            { label: 'HTML autocontenido (con diagramas)', run: () => exportHtml(project) },
            { label: 'Markdown (con Mermaid)', run: () => exportMarkdown(project) },
          ] },
          { title: 'Modelo', items: [
            { label: 'Proyecto JSON (reimportable)', run: () => exportProjectJson(project) },
            { label: 'XMI 2.1 (herramientas UML)', run: () => exportXmi(project) },
          ] },
          { title: 'Todo', items: [{ label: 'Paquete completo (ZIP)', run: () => exportBundle(project) }] },
        ]} />
      </div>
      <div className={styles.grow} style={{ minHeight: 0 }}>
        {mode === 'html'
          ? <iframe ref={frame} className={styles.frame} title="Vista previa de la documentación" sandbox="allow-same-origin allow-modals" srcDoc={html} />
          : <pre className={styles.code} tabIndex={0}>{md}</pre>}
      </div>
    </div>
  );
}
