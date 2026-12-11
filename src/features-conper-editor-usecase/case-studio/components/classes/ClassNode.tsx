import { memo } from 'react';
import type { EdgeProps, NodeProps } from '@xyflow/react';
import type { ClassElement } from '../../types';
import { classBoxSvg, classSize, relationSvg, type RelShape } from '../../render/classSvg';
import { Handles } from '../../../use-case-editor/components/nodes/Handles';

/** La misma figura que se exporta: lo que ves en el lienzo es lo que obtienes en PNG/SVG. */
export const ClassNode = memo(function ClassNode({ data }: NodeProps) {
  const { cls, selected } = data as { cls: ClassElement; selected: boolean };
  const { width, height } = classSize(cls);
  return (
    <div style={{ width, height }}>
      <svg
        width={width} height={height} fontFamily="Arial, sans-serif" fill="#1f2937" style={{ overflow: 'visible', display: 'block' }}
        dangerouslySetInnerHTML={{ __html: classBoxSvg(cls, selected) }}
      />
      <Handles />
    </div>
  );
});

export const ClassEdge = memo(function ClassEdge({ data, selected }: EdgeProps) {
  const shape = (data as { shape: RelShape }).shape;
  return (
    <g fontFamily="Arial, sans-serif" fill="#1f2937">
      <path d={`M ${shape.a.x} ${shape.a.y} L ${shape.b.x} ${shape.b.y}`} stroke="transparent" strokeWidth={16} fill="none" style={{ pointerEvents: 'stroke' }} />
      <g dangerouslySetInnerHTML={{ __html: relationSvg(shape, !!selected) }} />
    </g>
  );
});

export const classNodeTypes = { class: ClassNode };
export const classEdgeTypes = { rel: ClassEdge };
