import type { DragEvent } from 'react';
import type { ElementKind, RelationKind } from '../../types';
import { ELEMENT_LABELS, RELATION_LABELS } from '../../model/factory';
import styles from '../../editor.module.css';

export const DRAG_TYPE = 'application/x-uml-element';

const HINTS: Record<RelationKind, string> = {
  association: 'Arrastra entre un actor y un caso de uso.',
  include: 'Arrastra del caso base al caso incluido.',
  extend: 'Arrastra de la extensión al caso base.',
  generalization: 'Arrastra del hijo al padre.',
  anchor: 'Arrastra entre una nota y un elemento.',
};

interface Props {
  relation: RelationKind;
  onRelationChange: (kind: RelationKind) => void;
  onAdd: (kind: ElementKind) => void;
}

export function Toolbox({ relation, onRelationChange, onAdd }: Props) {
  const start = (kind: ElementKind) => (event: DragEvent) => {
    event.dataTransfer.setData(DRAG_TYPE, kind);
    event.dataTransfer.effectAllowed = 'copy';
  };
  return (
    <section className={styles.section}>
      <h3>Elementos</h3>
      {(Object.keys(ELEMENT_LABELS) as ElementKind[]).map((kind) => (
        <button key={kind} type="button" draggable onDragStart={start(kind)} onClick={() => onAdd(kind)}>
          {ELEMENT_LABELS[kind]}
        </button>
      ))}
      <h3>Relaciones</h3>
      {(Object.keys(RELATION_LABELS) as RelationKind[]).map((kind) => (
        <button
          key={kind}
          type="button"
          aria-pressed={relation === kind}
          className={relation === kind ? styles.active : undefined}
          onClick={() => onRelationChange(kind)}
        >
          {RELATION_LABELS[kind]}
        </button>
      ))}
      <p className={styles.hint}>{HINTS[relation]}</p>
    </section>
  );
}
