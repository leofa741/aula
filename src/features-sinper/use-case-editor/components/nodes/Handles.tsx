import { Handle, Position } from '@xyflow/react';
import styles from '../../editor.module.css';

const SIDES = [
  ['t', Position.Top],
  ['r', Position.Right],
  ['b', Position.Bottom],
  ['l', Position.Left],
] as const;

/** Puntos de conexión (requieren connectionMode="loose"). */
export function Handles() {
  return (
    <>
      {SIDES.map(([id, position]) => (
        <Handle key={id} id={id} type="source" position={position} className={styles.handle} />
      ))}
    </>
  );
}
