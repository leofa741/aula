"use client";
import { useCallback, useState, type KeyboardEvent } from "react";
import {
  Background, ConnectionMode, Controls, MiniMap, ReactFlow, ReactFlowProvider,
  type Connection, type OnEdgesChange, type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "../er-editor/er-editor.css";
import "./er-class.css";
import { askConfirm, showSuccess } from "../er-editor/lib/dialogs";
import { downloadText } from "../er-editor/lib/export";
import { toIdentifier } from "../er-editor/lib/relational";
import { downloadClassPng, downloadClassSvg } from "./exportClasses";
import { ClassPanel } from "./ClassPanel";
import { FILES, generateCode, type Language } from "./generators";
import { makeClass, makeRelation } from "./model";
import type { ClassDiagram, ClassEdge, ClassNode } from "./types";
import { UmlClassNode } from "./UmlClassNode";
import { UmlMarkers, UmlRelationEdge } from "./UmlRelationEdge";

const nodeTypes = { umlClass: UmlClassNode };
const edgeTypes = { umlRelation: UmlRelationEdge };

export interface ClassDiagramViewProps {
  diagram: ClassDiagram;
  onChange: (fn: (d: ClassDiagram) => ClassDiagram) => void;
  onRegenerate: () => void;
}

export function ClassDiagramView({ diagram, onChange: update, onRegenerate }: ClassDiagramViewProps) {
  const [language, setLanguage] = useState<Language | "">("");
  const code = language ? generateCode(diagram, language) : "";
  // al cambiar la versión se vuelve a montar el lienzo: redibuja y reajusta la vista
  const [version, setVersion] = useState(0);

  const regenerate = async () => {
    const ok = await askConfirm(
      "¿Regenerar desde el modelo ER?",
      "Se perderán los cambios hechos en el diagrama de clases.",
      "Sí, regenerar",
    );
    if (!ok) return;
    onRegenerate();
    setVersion((v) => v + 1);
    showSuccess("Diagrama regenerado", "Refleja el modelo entidad-relación actual.");
  };

  const onNodesChange = useCallback((changes: Parameters<OnNodesChange<ClassNode>>[0]) =>
    update((d) => ({ ...d, nodes: changes.applyTo(d.nodes) })), [update]);
  const onEdgesChange = useCallback((changes: Parameters<OnEdgesChange<ClassEdge>>[0]) =>
    update((d) => ({ ...d, edges: changes.applyTo(d.edges) })), [update]);
  const onConnect = useCallback(({ source, target }: Connection) =>
    update((d) => ({ ...d, edges: [...d.edges, makeRelation(source, target, { kind: "association", sourceMult: "1", targetMult: "*" })] })), [update]);

  const addClass = () => update((d) => {
    let i = d.nodes.length + 1;
    while (d.nodes.some((n) => n.data.name === `Clase${i}`)) i++;
    const x = Math.max(0, ...d.nodes.map((n) => n.position.x + (n.width ?? 0))) + 60;
    const node = makeClass({ name: `Clase${i}`, attributes: [], methods: [] }, { x, y: 100 });
    return { ...d, nodes: [...d.nodes.map((n) => ({ ...n, selected: false })), { ...node, selected: true }] };
  });

  const remove = () => update((d) => {
    const gone = new Set(d.nodes.filter((n) => n.selected).map((n) => n.id));
    return {
      ...d,
      nodes: d.nodes.filter((n) => !gone.has(n.id)),
      edges: d.edges.filter((e) => !e.selected && !gone.has(e.source) && !gone.has(e.target)),
    };
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); }
  };

  return (
    <div className="er-editor" onKeyDown={onKeyDown} tabIndex={-1}>
      <header className="er-toolbar">
        <button onClick={addClass}>+ Clase</button>
        <button onClick={remove}>Eliminar</button>
        <button onClick={regenerate}>↻ Regenerar desde ER</button>
        <span className="er-spacer" />
        <span>Código:</span>
        <select style={{ width: "auto" }} value={language} onChange={(e) => setLanguage(e.target.value as Language | "")}>
          <option value="">Ocultar</option>
          <option value="typescript">TypeScript</option>
          <option value="java">Java</option>
          <option value="csharp">C#</option>
          <option value="plantuml">PlantUML</option>
          <option value="mermaid">Mermaid</option>
        </select>
        <span>Descargar:</span>
        <button onClick={() => downloadClassPng(diagram, `${toIdentifier(diagram.name)}.clases.png`)}>PNG</button>
        <button onClick={() => downloadClassSvg(diagram, `${toIdentifier(diagram.name)}.clases.svg`)}>SVG</button>
        <button onClick={() => downloadText(`${toIdentifier(diagram.name)}.clases.json`, JSON.stringify(diagram, null, 2), "application/json")}>JSON</button>
      </header>
      <div className="er-body">
        <main className="er-center">
          <div className="er-canvas">
            <UmlMarkers />
            <ReactFlowProvider key={version}>
              <ReactFlow<ClassNode, ClassEdge>
                id="clases"
                nodes={diagram.nodes}
                edges={diagram.edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                connectionMode={ConnectionMode.Loose}
                forceColorMode="light"
                deleteKeyCode={null}
                fitView
                proOptions={{ hideAttribution: true }}
                minZoom={0.1}
              >
                <Background />
                <Controls />
                <MiniMap pannable zoomable />
              </ReactFlow>
            </ReactFlowProvider>
          </div>
          {language && (
            <section className="er-output">
              <nav>
                <span className="er-spacer" />
                <button onClick={() => navigator.clipboard?.writeText(code)}>Copiar</button>
                <button onClick={() => downloadText(FILES[language], code)}>Descargar</button>
              </nav>
              <pre>{code}</pre>
            </section>
          )}
        </main>
        <ClassPanel diagram={diagram} update={update} />
      </div>
    </div>
  );
}
