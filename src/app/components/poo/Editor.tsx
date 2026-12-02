"use client";

import { useCallback, useMemo, useState, type DragEvent } from "react";
import {
  Background,
  Controls,
  ConnectionMode,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./poo.css";

import ClassNode from "./ClassNode";
import Palette, { DRAG_KEY } from "./Palette";
import PropertiesPanel from "./PropertiesPanel";
import CodePanel from "./CodePanel";
import { generate } from "@/lib/poo/generators";
import { applyRelation, buildEdge } from "@/lib/poo/relations";
import { SAMPLE_EDGES, SAMPLE_NODES } from "@/lib/poo/sample";
import { uid, type ClassData, type ClassNodeType, type Kind, type Lang, type Relation, type RelEdge } from "@/lib/poo/types";

// Definido afuera del componente para que React Flow no lo recree en cada render.
const nodeTypes: NodeTypes = { clase: ClassNode };

type Selection = { type: "node" | "edge"; id: string } | null;

function uniqueName(base: string, nodes: ClassNodeType[]) {
  const taken = new Set(nodes.map((n) => n.data.name));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}${i}`)) i++;
  return `${base}${i}`;
}

function newClass(kind: Kind, nodes: ClassNodeType[]): ClassData {
  const base = kind === "interface" ? "IContrato" : kind === "abstract" ? "BaseAbstracta" : "NuevaClase";
  return { name: uniqueName(base, nodes), kind, attributes: [], methods: [] };
}

function EditorInner() {
  const { screenToFlowPosition } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<ClassNodeType>(SAMPLE_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RelEdge>(SAMPLE_EDGES);
  const [sel, setSel] = useState<Selection>(null);
  const [lang, setLang] = useState<Lang>("java");

  const addNode = useCallback(
    (kind: Kind, position?: { x: number; y: number }) => {
      const id = uid();
      setNodes((ns) => {
        const offset = (ns.length % 5) * 36;
        return [
          ...ns,
          {
            id,
            type: "clase",
            position: position ?? { x: 60 + offset, y: 60 + offset },
            data: newClass(kind, ns),
          },
        ];
      });
      setSel({ type: "node", id });
    },
    [setNodes],
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const kind = e.dataTransfer.getData(DRAG_KEY) as Kind;
      if (!kind) return;
      addNode(kind, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    [addNode, screenToFlowPosition],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const src = nodes.find((n) => n.id === c.source);
      const tgt = nodes.find((n) => n.id === c.target);
      if (!src || !tgt || src.id === tgt.id) return;
      // Sugerencia automática: hacia una interfaz se "implementa"; si no, se "hereda".
      const relation: Relation =
        tgt.data.kind === "interface" && src.data.kind !== "interface" ? "implementa" : "herencia";
      const edge = buildEdge(c, relation);
      setEdges((es) => (es.some((x) => x.id === edge.id) ? es : [...es, edge]));
      setSel({ type: "edge", id: edge.id });
    },
    [nodes, setEdges],
  );

  const updateNode = useCallback(
    (id: string, patch: Partial<ClassData>) =>
      setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n))),
    [setNodes],
  );

  const deleteNode = useCallback(
    (id: string) => {
      setNodes((ns) => ns.filter((n) => n.id !== id));
      setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
      setSel(null);
    },
    [setNodes, setEdges],
  );

  const changeRelation = useCallback(
    (edgeId: string, relation: Relation) =>
      setEdges((es) => es.map((e) => (e.id === edgeId ? applyRelation(e, relation) : e))),
    [setEdges],
  );

  const deleteEdge = useCallback(
    (edgeId: string) => {
      setEdges((es) => es.filter((e) => e.id !== edgeId));
      setSel(null);
    },
    [setEdges],
  );

  const selectedNode = sel?.type === "node" ? nodes.find((n) => n.id === sel.id) : undefined;
  const selectedEdge = sel?.type === "edge" ? edges.find((e) => e.id === sel.id) : undefined;
  const nameOf = (id?: string) => nodes.find((n) => n.id === id)?.data.name;

  const { code, warnings } = useMemo(() => generate(nodes, edges, lang), [nodes, edges, lang]);

  return (
    <div className="poo-root">
      <Palette
        onAdd={(k) => addNode(k)}
        onLoadSample={() => {
          setNodes(SAMPLE_NODES);
          setEdges(SAMPLE_EDGES);
          setSel(null);
        }}
        onClear={() => {
          setNodes([]);
          setEdges([]);
          setSel(null);
        }}
      />

      <div
        className="poo-canvas"
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, n) => setSel({ type: "node", id: n.id })}
          onEdgeClick={(_, e) => setSel({ type: "edge", id: e.id })}
          onPaneClick={() => setSel(null)}
          connectionMode={ConnectionMode.Loose}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          proOptions={{ hideAttribution: true }}

        >
          <Background gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
        {nodes.length === 0 && (
          <p className="poo-empty">Lienzo vacío. Arrastrá una clase desde el panel izquierdo.</p>
        )}
      </div>

      <div className="poo-side">
        <PropertiesPanel
          node={selectedNode}
          edge={selectedEdge}
          classNames={nodes.map((n) => n.data.name).filter(Boolean)}
          sourceName={nameOf(selectedEdge?.source)}
          targetName={nameOf(selectedEdge?.target)}
          onChangeNode={updateNode}
          onDeleteNode={deleteNode}
          onChangeRelation={changeRelation}
          onDeleteEdge={deleteEdge}
        />
        <CodePanel lang={lang} onLang={setLang} code={code} warnings={warnings} />
      </div>
    </div>
  );
}

export default function Editor() {
  return (
    <ReactFlowProvider>
      <EditorInner />
    </ReactFlowProvider>
  );
}
