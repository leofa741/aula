import { useState } from 'react';
import type { ElementKind, UcNode } from '../../types';
import { ELEMENT_LABELS } from '../../model/factory';
import styles from '../../editor.module.css';

interface Props {
  nodes: UcNode[];
  onSelect: (id: string) => void;
}

export function ModelBrowser({ nodes, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const visible = nodes.filter((n) => n.data.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className={styles.section}>
      <h3>Explorador del modelo</h3>
      <input aria-label="Buscar elemento" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
      {(Object.keys(ELEMENT_LABELS) as ElementKind[]).map((kind) => {
        const items = visible.filter((n) => n.type === kind);
        if (!items.length) return null;
        return (
          <details key={kind} open>
            <summary>{ELEMENT_LABELS[kind]} ({items.length})</summary>
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`${styles.treeItem} ${n.selected ? styles.active : ''}`}
                onClick={() => onSelect(n.id)}
              >
                {n.data.name || '(sin nombre)'}
              </button>
            ))}
          </details>
        );
      })}
    </section>
  );
}
