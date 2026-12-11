'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  Background, ConnectionMode, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/style.css';

import type { ElementKind, RelationKind, UcDocument, UcEdge, UcNode } from '../types';
import { DEFAULT_SIZES, emptyDocument } from '../model/factory';
import { validateDocument } from '../model/rules';
import { exportDocument, fromJson, type ExportFormat } from '../export';
import { useUseCaseDocument } from '../hooks/useUseCaseDocument';
import type { UseCaseApi } from '../hooks/useUseCaseActions';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges/UmlEdge';
import { Toolbar } from './Toolbar';
import { FIT_OPTIONS, ViewControls } from './ViewControls';
import { DRAG_TYPE, Toolbox } from './panels/Toolbox';
import { ModelBrowser } from './panels/ModelBrowser';
import { PropertiesPanel } from './panels/PropertiesPanel';
import { ProblemsPanel } from './panels/ProblemsPanel';
import styles from '../editor.module.css';

export interface UseCaseEditorProps {
  /** Documento inicial si no hay nada guardado */
  initialDocument?: UcDocument;
  /** Clave de autoguardado local. Usa una distinta por proyecto. */
  storageKey?: string;
  /** Para persistir en tu backend */
  onChange?: (doc: UcDocument) => void;
}

/** Lienzo del editor. Necesita un ReactFlowProvider y un `api` (ver useUseCaseDocument / useUseCaseActions). */
export function UseCaseCanvas({ api, embedded = false }: { api: UseCaseApi; embedded?: boolean }) {
  const { doc } = api;
  const [relation, setRelation] = useState<RelationKind>('association');
  const [message, setMessage] = useState('');
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const canvas = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow<UcNode, UcEdge>();
  const problems = useMemo(() => validateDocument(doc), [doc]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const place = useCallback(
    (kind: ElementKind, screen: { x: number; y: number }, offset = 0) => {
      const p = screenToFlowPosition(screen);
      const size = DEFAULT_SIZES[kind];
      api.addElement(kind, { x: p.x - size.width / 2 + offset, y: p.y - size.height / 2 + offset });
    },
    [api, screenToFlowPosition],
  );

  const addAtCenter = (kind: ElementKind) => {
    const r = canvas.current!.getBoundingClientRect();
    place(kind, { x: r.x + r.width / 2, y: r.y + r.height / 2 }, (doc.nodes.length % 6) * 20);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const kind = event.dataTransfer.getData(DRAG_TYPE) as ElementKind;
    if (kind in DEFAULT_SIZES) place(kind, { x: event.clientX, y: event.clientY });
  };

  const onConnect = (connection: Connection) => {
    const error = api.connect(relation, connection);
    if (error) setMessage(error);
  };

  const onImport = async (file: File) => {
    try {
      const imported = fromJson(await file.text());
      api.commit(() => imported);
      setTimeout(() => fitView(FIT_OPTIONS), 50);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo importar el archivo.');
    }
  };

  const onExport = (format: ExportFormat) => {
    exportDocument(doc, format).catch((e: Error) => setMessage(e.message));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // No interceptar atajos mientras se escribe
    if ((event.target as HTMLElement).closest('input, textarea, select')) return;
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    let handled = true;
    if (key === 'delete' || key === 'backspace') api.removeSelected();
    else if (mod && key === 'z') event.shiftKey ? api.redo() : api.undo();
    else if (mod && key === 'y') api.redo();
    else if (mod && key === 'd') api.duplicateSelected();
    else handled = false;
    if (handled) event.preventDefault();
  };

  return (
    <div
      className={[styles.editor, !showLeft && styles.noLeft, !showRight && styles.noRight].filter(Boolean).join(' ')}
      onKeyDown={onKeyDown} tabIndex={-1}>
      <Toolbar
        embedded={embedded}
        name={doc.name}
        canUndo={api.canUndo}
        canRedo={api.canRedo}
        onRename={api.rename}
        onUndo={api.undo}
        onRedo={api.redo}
        onDuplicate={api.duplicateSelected}
        onDelete={api.removeSelected}
        onNew={() => api.commit(emptyDocument)}
        onImport={onImport}
        onExport={onExport}
      />
      <aside className={styles.left}>
        <Toolbox relation={relation} onRelationChange={setRelation} onAdd={addAtCenter} />
        <ModelBrowser nodes={doc.nodes} onSelect={api.select} />
      </aside>
      <main
        ref={canvas}
        className={styles.canvas}
        onDrop={onDrop}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
      >
        <ReactFlow<UcNode, UcEdge>
          nodes={doc.nodes}
          edges={doc.edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={api.onNodesChange}
          onEdgesChange={api.onEdgesChange}
          onNodeDragStart={api.onNodeDragStart}
          onNodeDrag={api.onNodeDrag}
          onSelectionDragStart={() => api.checkpoint()}
          onConnect={onConnect}
          connectionMode={ConnectionMode.Loose}
          deleteKeyCode={null}
          elevateNodesOnSelect={false}
          snapToGrid
          snapGrid={[10, 10]}
          minZoom={0.2}
          fitView
          fitViewOptions={FIT_OPTIONS}
          // El editor es de tema claro (en v13 el valor por defecto sigue al sistema)
          forceColorMode="light"
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} />
          <ViewControls
            showLeft={showLeft}
            showRight={showRight}
            onToggleLeft={() => setShowLeft((v) => !v)}
            onToggleRight={() => setShowRight((v) => !v)}
          />
          <MiniMap pannable zoomable />
        </ReactFlow>
        {message && <div role="alert" className={styles.toast}>{message}</div>}
        {api.saveError && <div role="alert" className={styles.toast}>No se pudo autoguardar. Exporta el JSON.</div>}
      </main>
      <aside className={styles.right}>
        <PropertiesPanel
          nodes={doc.nodes}
          edges={doc.edges}
          onElementChange={api.updateElement}
          onRelationChange={api.updateRelation}
        />
      </aside>
      <footer className={styles.footer}>
        {!embedded && <ProblemsPanel problems={problems} onSelect={api.select} />}
      </footer>
    </div>
  );
}

function StandaloneEditor({ initialDocument, storageKey, onChange }: UseCaseEditorProps) {
  const api = useUseCaseDocument({ initialDocument: () => initialDocument ?? emptyDocument(), storageKey, onChange });
  return <UseCaseCanvas api={api} />;
}

export function UseCaseEditor(props: UseCaseEditorProps) {
  return (
    <ReactFlowProvider>
      <StandaloneEditor {...props} />
    </ReactFlowProvider>
  );
}
