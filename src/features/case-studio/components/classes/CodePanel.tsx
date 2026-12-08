import { useMemo, useState } from 'react';
import type { CaseProject } from '../../types';
import { generateCode, LANGUAGE_LABELS, type Language } from '../../codegen';
import { download } from '../../../use-case-editor/export';
import { exportCodeZip, exportSingleFile } from '../../export';
import styles from '../../studio.module.css';

const LANGS = Object.keys(LANGUAGE_LABELS) as Language[];

export function CodePanel({ project, notify }: { project: CaseProject; notify: (message: string, error?: boolean) => void }) {
  const [lang, setLang] = useState<Language>('typescript');
  const [namespace, setNamespace] = useState<string | undefined>(undefined);
  const [fileIndex, setFileIndex] = useState(0);
  const files = useMemo(() => generateCode(project, lang, { namespace }), [project, lang, namespace]);
  const file = files[Math.min(fileIndex, files.length - 1)];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      notify('Copiado al portapapeles');
    } catch {
      notify('No se pudo copiar. Selecciona el texto y usa Ctrl+C.', true);
    }
  };

  return (
    <div className={styles.split} style={{ gridTemplateColumns: 'var(--left) minmax(0, 1fr)' }}>
      <aside className={styles.side}>
        <div className={styles.row}>
          {LANGS.map((l) => (
            <button key={l} type="button" className={l === lang ? styles.active : undefined} aria-pressed={l === lang} onClick={() => { setLang(l); setFileIndex(0); }}>
              {LANGUAGE_LABELS[l]}
            </button>
          ))}
        </div>
        {lang !== 'typescript' && (
          <label className={styles.field}>
            {lang === 'java' ? 'Paquete' : 'Namespace'}
            <input placeholder="(automático)" value={namespace ?? ''} onChange={(e) => setNamespace(e.target.value || undefined)} />
          </label>
        )}
        <div className={styles.list}>
          {files.map((f, i) => (
            <button key={f.path} type="button" className={`${styles.item} ${i === fileIndex ? styles.active : ''}`} onClick={() => setFileIndex(i)}>{f.path.split('/').pop()}</button>
          ))}
        </div>
        {files.length > 0 && (
          <>
            <button type="button" onClick={copy}>Copiar archivo</button>
            <button type="button" onClick={() => download(new Blob([file.content], { type: 'text/plain;charset=utf-8' }), file.path.split('/').pop()!)}>Descargar archivo</button>
            <button type="button" onClick={() => exportSingleFile(project, lang)}>Todo en un archivo</button>
            <button type="button" className={styles.primary} onClick={() => exportCodeZip(project, lang)}>Descargar ZIP</button>
          </>
        )}
        <p className={styles.hint}>Los métodos se generan como plantillas. Las asociaciones se convierten en campos y las interfaces dejan sus métodos listos para implementar.</p>
      </aside>
      <div className={styles.center}>
        {file ? <pre className={styles.code} tabIndex={0}>{file.content}</pre> : <p className={`${styles.hint} ${styles.pad}`}>Agrega clases al diagrama para generar código.</p>}
      </div>
    </div>
  );
}
