"use client";
import { useCallback, useEffect, useMemo, useState, type DragEvent, type KeyboardEvent } from "react";
import {
  Background, BackgroundVariant, ConnectionMode, Controls, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./er-editor.css";

import type { ERDiagram, ERLink, ERNode, ERNodeType } from "./types";
import { useERDiagram, type UseERDiagramOptions } from "./hooks/useERDiagram";
import { sampleDiagram } from "./lib/model";
import { validateDiagram } from "./lib/validation";
import { nodeTypes } from "./nodes";
import { RenameContext } from "./nodes/NodeShell";
import { edgeTypes } from "./edges/ERLinkEdge";
import { Toolbar } from "./panels/Toolbar";
import { DRAG_TYPE, Toolbox } from "./panels/Toolbox";
import { ProjectBrowser } from "./panels/ProjectBrowser";
import { PropertiesPanel } from "./panels/PropertiesPanel";
import { OutputPanel } from "./panels/OutputPanel";

export interface ERDiagramEditorProps extends Partial<UseERDiagramOptions> {
  className?: string;
}

function Editor({ initialDiagram, storageKey, onChange, className = "" }: ERDiagramEditorProps) {
  const [initial] = useState<ERDiagram>(() => initialDiagram ?? sampleDiagram());
  const api = useERDiagram({ initialDiagram: initial, storageKey, onChange });
  const flow = useReactFlow<ERNode, ERLink>();
  const [grid, setGrid] = useState(true);
  const issues = useMemo(() => validateDiagram(api.diagram), [api.diagram]);

  const fit = useCallback(() => { flow.fitView({ padding: "15%", duration: 300 }); }, [flow]);

  useEffect(() => { const t = setTimeout(fit, 100); return () => clearTimeout(t); }, [fit]);

  const focus = (id: string) => {
    api.select([id]);
    const n = flow.getNode(id);
    if (n) flow.setCenter(n.position.x + (n.width ?? 0) / 2, n.position.y + (n.height ?? 0) / 2, { zoom: 1.1, duration: 300 });
  };

  const addAtCenter = (type: ERNodeType) => {
    const el = document.querySelector(".er-canvas")!.getBoundingClientRect();
    const p = flow.screenToFlowPosition({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
    api.addNode(type, { x: p.x - 60 + Math.random() * 40, y: p.y - 30 + Math.random() * 40 });
  };

  const onDrop = (e: DragEvent) => {
    const type = e.dataTransfer.getData(DRAG_TYPE) as ERNodeType;
    if (!type) return;
    e.preventDefault();
    api.addNode(type, flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    let run: (() => void) | undefined;
    if (key === "delete" || key === "backspace") run = api.removeSelected;
    else if (mod && key === "z") run = e.shiftKey ? api.redo : api.undo;
    else if (mod && key === "y") run = api.redo;
    else if (mod && key === "c") run = api.copy;
    else if (mod && key === "v") run = api.paste;
    else if (mod && key === "d") run = api.duplicate;
    else if (mod && key === "a") run = () => api.select([...api.diagram.nodes, ...api.diagram.edges].map((x) => x.id));
    if (run) { e.preventDefault(); run(); }
  };

  return (
    <div className={`er-editor ${className}`} onKeyDown={onKeyDown} tabIndex={-1}>
      <Toolbar api={api} grid={grid} onToggleGrid={() => setGrid(!grid)} onFit={fit} />
      <div className="er-body">
        <div className="er-left">
          <Toolbox onAdd={addAtCenter} />
          <ProjectBrowser diagram={api.diagram} onFocus={focus} />
        </div>
        <main className="er-center">
          <div className="er-canvas" onDrop={onDrop} onDragOver={(e) => e.preventDefault()}>
            <RenameContext.Provider value={api.updateNode}>
              <ReactFlow<ERNode, ERLink>
                nodes={api.diagram.nodes}
                edges={api.diagram.edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={api.onNodesChange}
                onEdgesChange={api.onEdgesChange}
                onConnect={api.connect}
                onNodeDragStart={api.checkpoint}
                onSelectionDragStart={api.checkpoint}
                connectionMode={ConnectionMode.Loose}
                forceColorMode="light"
                deleteKeyCode={null}
                zoomOnDoubleClick={false}
                snapToGrid={grid}
                snapGrid={[10, 10]}
                minZoom={0.1}
                proOptions={{ hideAttribution: true }}
              >
                {grid && <Background variant={BackgroundVariant.Dots} gap={20} />}
                <Controls />
                <MiniMap pannable zoomable />
              </ReactFlow>
            </RenameContext.Provider>
          </div>
          <OutputPanel diagram={api.diagram} issues={issues} onFocus={focus} />
        </main>
        <PropertiesPanel api={api} />
      </div>
    </div>
  );
}

export function ERDiagramEditor(props: ERDiagramEditorProps) {
  return <ReactFlowProvider><Editor {...props} /></ReactFlowProvider>;
}
