import { memo } from 'react';
import { NodeResizer, type NodeProps, type NodeTypes } from '@xyflow/react';
import type { UcNode } from '../../types';
import { lines } from '../../export/text';
import { Handles } from './Handles';
import styles from '../../editor.module.css';

const Stereotype = ({ value }: { value: string }) =>
  value ? <small className={styles.stereotype}>«{value}»</small> : null;

export const ActorNode = memo(function ActorNode({ data, selected }: NodeProps<UcNode>) {
  return (
    <div className={`${styles.actor} ${selected ? styles.selected : ''}`}>
      <NodeResizer isVisible={selected} minWidth={70} minHeight={90} />
      <svg viewBox="-26 0 52 80" className={styles.figure} aria-hidden>
        <circle cx="0" cy="13" r="11" fill="#fef3c7" />
        <path d="M0 24V52M-22 34H22M0 52L-18 78M0 52L18 78" />
      </svg>
      <Stereotype value={data.stereotype} />
      <span>{data.name}</span>
      <Handles />
    </div>
  );
});

export const UseCaseNode = memo(function UseCaseNode({ data, selected }: NodeProps<UcNode>) {
  const points = lines(data.extensionPoints);
  return (
    <div className={`${styles.useCase} ${selected ? styles.selected : ''}`}>
      <NodeResizer isVisible={selected} minWidth={120} minHeight={60} />
      <Stereotype value={data.stereotype} />
      <span>{data.name}</span>
      {points.length > 0 && <small>— puntos de extensión —<br />{points.join(', ')}</small>}
      <Handles />
    </div>
  );
});

export const BoundaryNode = memo(function BoundaryNode({ data, selected }: NodeProps<UcNode>) {
  return (
    <div className={`${styles.boundary} ${selected ? styles.selected : ''}`}>
      <NodeResizer isVisible={selected} minWidth={220} minHeight={160} />
      <Stereotype value={data.stereotype} />
      <strong>{data.name}</strong>
    </div>
  );
});

export const NoteNode = memo(function NoteNode({ data, selected }: NodeProps<UcNode>) {
  return (
    <div className={`${styles.note} ${selected ? styles.selected : ''}`}>
      <NodeResizer isVisible={selected} minWidth={100} minHeight={60} />
      {data.description || data.name}
      <Handles />
    </div>
  );
});

export const nodeTypes: NodeTypes = {
  actor: ActorNode,
  useCase: UseCaseNode,
  boundary: BoundaryNode,
  note: NoteNode,
};
