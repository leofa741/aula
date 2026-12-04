import { useRef } from 'react';
import { EXPORT_LABELS, type ExportFormat } from '../export';
import styles from '../editor.module.css';

interface Props {
  name: string;
  canUndo: boolean;
  canRedo: boolean;
  onRename: (name: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onNew: () => void;
  onImport: (file: File) => void;
  onExport: (format: ExportFormat) => void;
}

export function Toolbar(p: Props) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <header className={styles.toolbar}>
      <input className={styles.title} aria-label="Nombre del diagrama" value={p.name} onChange={(e) => p.onRename(e.target.value)} />
      <button type="button" onClick={p.onNew}>Nuevo</button>
      <button type="button" onClick={() => file.current?.click()}>Importar JSON</button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) p.onImport(selected);
          e.target.value = '';
        }}
      />
      <button type="button" onClick={p.onUndo} disabled={!p.canUndo} title="Ctrl+Z">Deshacer</button>
      <button type="button" onClick={p.onRedo} disabled={!p.canRedo} title="Ctrl+Y">Rehacer</button>
      <button type="button" onClick={p.onDuplicate} title="Ctrl+D">Duplicar</button>
      <button type="button" onClick={p.onDelete} title="Supr">Eliminar</button>
      <select
        aria-label="Exportar"
        value=""
        onChange={(e) => e.target.value && p.onExport(e.target.value as ExportFormat)}
      >
        <option value="">Exportar…</option>
        {Object.entries(EXPORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </header>
  );
}
