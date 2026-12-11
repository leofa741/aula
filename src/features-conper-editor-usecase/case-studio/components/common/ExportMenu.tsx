import { useEffect, useRef, useState } from 'react';
import styles from '../../studio.module.css';

export interface ExportItem { label: string; run: () => void | Promise<void> }
export interface ExportGroup { title?: string; items: ExportItem[] }

interface Props {
  label?: string;
  groups: ExportGroup[];
  onError: (message: string) => void;
}

/** Menú desplegable de exportación. */
export function ExportMenu({ label = 'Exportar', groups, onError }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const run = async (item: ExportItem) => {
    setOpen(false);
    try {
      await item.run();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo exportar.');
    }
  };

  return (
    <div className={styles.menu} ref={ref}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{label} ▾</button>
      {open && (
        <div className={styles.menuList} role="menu">
          {groups.map((g, i) => (
            <div key={i}>
              {g.title && <div className={styles.menuTitle}>{g.title}</div>}
              {g.items.map((item) => (
                <button key={item.label} type="button" role="menuitem" onClick={() => void run(item)}>{item.label}</button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
