"use client";

import { useCallback, useMemo, useState, type DragEvent, useRef } from "react";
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
import { toPng } from "html-to-image"; 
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
import { FaImage } from "react-icons/fa";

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
  const { screenToFlowPosition, fitView } = useReactFlow();
  
  const [nodes, setNodes, onNodesChange] = useNodesState<ClassNodeType>(SAMPLE_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RelEdge>(SAMPLE_EDGES);
  const [sel, setSel] = useState<Selection>(null);
  const [lang, setLang] = useState<Lang>("java");
  
  const flowRef = useRef<HTMLDivElement>(null);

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

  // 🆕 FUNCIÓN MEJORADA: Excluye tanto el botón como los controles de zoom
  const exportToPng = async () => {
    if (flowRef.current === null) return;

    try {
      // 1. Ajustamos la vista para que todo el diagrama entre en la imagen
      fitView({ padding: 2.4 });
      
      // 2. Esperamos a que termine la animación de zoom/pan de React Flow
      await new Promise((resolve) => setTimeout(resolve, 250));

      // 3. Generamos la imagen con fondo blanco y letras negras
      const dataUrl = await toPng(flowRef.current, {
        quality: 1.0, // Máxima calidad
        backgroundColor: '#ffffff', // Fondo blanco
        style: {
          backgroundColor: '#ffffff',
          color: '#000000', // Fuerza el color de texto base a negro
        },
        // 🆕 FILTRO ROBUSTO: Excluye el botón Y los controles de zoom
        filter: (node) => {
          if (node instanceof HTMLElement) {
            // Excluir nuestro botón de exportar por su ID
            if (node.id === 'btn-exportar-png') return false;
            // Excluir los controles de zoom de React Flow por su clase
            if (node.classList.contains('react-flow__controls')) return false;
          }
          return true; // Incluir todo lo demás
        },
      });

      // 4. Descargamos la imagen
      const link = document.createElement('a');
      link.download = 'diagrama-poo.png';
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error al exportar la imagen:', err);
    }
  };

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
        ref={flowRef}
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }}
      >
        {/* Botón flotante con ID único para que el filtro lo encuentre y lo excluya */}
        <button
          id="btn-exportar-png"
          onClick={exportToPng}
          className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-500/20 shadow-lg transition-colors"
          title="Exportar diagrama como imagen PNG"
        >
          <FaImage /> Exportar PNG
        </button>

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