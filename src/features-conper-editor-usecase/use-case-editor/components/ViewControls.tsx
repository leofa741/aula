import { Panel, useReactFlow, useViewport } from '@xyflow/react';
import styles from '../editor.module.css';

export const FIT_OPTIONS = { padding: '10%', maxZoom: 1 } as const;

interface Props {
  showLeft: boolean;
  showRight: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

/** Zoom del lienzo y visibilidad de los paneles laterales. */
export function ViewControls({ showLeft, showRight, onToggleLeft, onToggleRight }: Props) {
  const { zoomIn, zoomOut, zoomTo, fitView } = useReactFlow();
  const { zoom } = useViewport();
  return (
    <Panel position="top-right" className={styles.viewControls}>
      <button type="button" aria-pressed={showLeft} onClick={onToggleLeft}>Herramientas</button>
      <button type="button" aria-label="Reducir" onClick={() => zoomOut()}>−</button>
      <button type="button" title="Volver al 100 %" onClick={() => zoomTo(1)}>{Math.round(zoom * 100)}%</button>
      <button type="button" aria-label="Ampliar" onClick={() => zoomIn()}>+</button>
      <button type="button" onClick={() => fitView(FIT_OPTIONS)}>Ajustar</button>
      <button type="button" aria-pressed={showRight} onClick={onToggleRight}>Propiedades</button>
    </Panel>
  );
}
