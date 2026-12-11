import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, useInternalNode, type EdgeProps, type EdgeTypes } from '@xyflow/react';
import type { UcEdge, UcNode } from '../../types';
import { edgePoints } from '../../model/geometry';
import { edgeCaption } from '../../export/svg';
import styles from '../../editor.module.css';

/** Arista flotante: se une al borde de cada figura, igual que en la exportación. */
export const UmlEdge = memo(function UmlEdge(props: EdgeProps<UcEdge>) {
  const source = useInternalNode<UcNode>(props.source);
  const target = useInternalNode<UcNode>(props.target);
  if (!source || !target || !props.data) return null;

  const absolute = (n: NonNullable<typeof source>): UcNode => ({
    ...(n as unknown as UcNode),
    position: n.internals.positionAbsolute,
  });
  const [a, b] = edgePoints(absolute(source), absolute(target));
  const kind = props.data.kind;
  const dashed = kind === 'include' || kind === 'extend' || kind === 'anchor';
  const arrow = kind === 'include' || kind === 'extend' || kind === 'generalization';
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const color = props.selected ? '#2563eb' : '#374151';
  const caption = edgeCaption({ ...props, type: 'uml' } as unknown as UcEdge);

  return (
    <>
      <BaseEdge
        id={props.id}
        path={`M ${a.x} ${a.y} L ${b.x} ${b.y}`}
        style={{ stroke: color, strokeWidth: props.selected ? 2 : 1.2, strokeDasharray: dashed ? '6 4' : undefined }}
      />
      {arrow && (
        <g transform={`translate(${b.x} ${b.y}) rotate(${angle})`}>
          {kind === 'generalization' ? (
            <path d="M0 0L-14 -8V8Z" fill="#fff" stroke={color} />
          ) : (
            <path d="M-11 -6L0 0L-11 6" fill="none" stroke={color} />
          )}
        </g>
      )}
      {caption.length > 0 && (
        <EdgeLabelRenderer>
          <div
            className={styles.edgeLabel}
            style={{ transform: `translate(-50%, -50%) translate(${(a.x + b.x) / 2}px, ${(a.y + b.y) / 2}px)` }}
          >
            {caption.map((line, i) => <div key={i}>{line}</div>)}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

export const edgeTypes: EdgeTypes = { uml: UmlEdge };
