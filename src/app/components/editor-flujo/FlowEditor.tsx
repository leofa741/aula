// components/editor-flujo/FlowEditor.tsx
'use client';

import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useState, type DragEvent, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import { toPng } from 'html-to-image';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { FaArrowLeft, FaCopy, FaDownload, FaTrash, FaImage } from 'react-icons/fa';

import { nodeTypes } from './nodes';
import { TEMPLATES, edgeBase } from './templates';
import { generateCode, LANG_EXT, type Lang } from './codegen';
import { AdjustableEdge } from './CustomEdge';

type FlowEdge = Edge<{ 
  label?: string; 
  chX1?: number;
  chX2?: number;
}>;

const PALETTE = [
  { type: 'start', label: 'Inicio', data: {} },
  { type: 'end', label: 'Fin', data: {} },
  { type: 'process', label: 'Proceso', data: { label: '' } },
  { type: 'process', label: 'Inicialización (for)', data: { label: 'i = 0', tag: 'init' } },
  { type: 'process', label: 'Actualización (for)', data: { label: 'i++', tag: 'update' } },
  { type: 'input', label: 'Entrada', data: { label: 'x' } },
  { type: 'output', label: 'Salida', data: { label: 'x' } },
  { type: 'document', label: '📄 Documento', data: { label: '' } },
  { type: 'decision', label: 'Decisión / Condición', data: { label: 'x > 0' } },
  { type: 'switch', label: 'Switch', data: { label: 'x', cases: ['1', '2'] } },
  { type: 'comment', label: 'Comentario', data: { label: 'Comentario' } },
  { type: 'subflow', label: 'Subflujo', data: { label: 'Subflujo' } },
];

const LANGS: { id: Lang; label: string }[] = [
  { id: 'c', label: 'C' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JavaScript' },
];

const edgeTypes = {
  custom: AdjustableEdge,
};

let counter = 1000;
const newId = () => `n${counter++}`;

function Editor() {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(TEMPLATES.for.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdge>(
    TEMPLATES.for.edges.map((e) => ({ ...edgeBase, ...e, type: 'custom' } as FlowEdge))
  );

  const { screenToFlowPosition, fitView } = useReactFlow();
  const [lang, setLang] = useState<Lang>('c');
  const [copied, setCopied] = useState(false);
  
  // 🆕 Estado para saber si estamos exportando (para ocultar controles)
  const [isExporting, setIsExporting] = useState(false);

  const flowRef = useRef<HTMLDivElement>(null);

  const { code, warnings } = useMemo(
    () => generateCode(nodes as any, edges as any, lang),
    [nodes, edges, lang]
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const label = c.sourceHandle === 'yes' ? 'Sí' : c.sourceHandle === 'no' ? 'No' : undefined;
      setEdges((eds) =>
        addEdge(
          {
            ...c,
            type: 'custom',
            data: { label },
            markerEnd: 'arrow',
          } as FlowEdge,
          eds
        )
      );
    },
    [setEdges]
  );

  const addNode = (i: number, pos?: { x: number; y: number }) => {
    const item = PALETTE[i];
    const position =
      pos ??
      screenToFlowPosition({
        x: window.innerWidth / 2 - 90 + Math.random() * 60,
        y: window.innerHeight / 2 - 40 + Math.random() * 60,
      });
    setNodes((ns) => [...ns, { id: newId(), type: item.type, position, data: { ...item.data } }]);
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const i = Number(e.dataTransfer.getData('application/flow-item'));
    if (Number.isNaN(i) || !PALETTE[i]) return;
    addNode(i, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
  };

  const loadTemplate = (key: string) => {
    const t = TEMPLATES[key];
    setNodes(t.nodes);
    setEdges(t.edges.map((e) => ({ ...edgeBase, ...e, type: 'custom', markerEnd: 'arrow' } as FlowEdge)));
    setTimeout(() => fitView({ padding: 0.2 }), 50);
  };

  const clearAll = () => {
    setNodes([]);
    setEdges([]);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadCode = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${lang === 'java' ? 'Main' : 'programa'}.${LANG_EXT[lang]}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // 🆕 FUNCIÓN MEJORADA PARA EXPORTAR COMO PNG (Sin controles ni minimapa)
  const exportToPng = async () => {
    if (flowRef.current === null) return;

    // 1. Ocultamos controles y minimapa
    setIsExporting(true);

    // 2. Esperamos un momento a que React actualice el DOM
    await new Promise((resolve) => setTimeout(resolve, 100));

    try {
      // 3. Ajustamos la vista para que todo el diagrama entre en la imagen
      fitView({ padding: 0.2 });
      
      // 4. Esperamos a que termine la animación de zoom/pan de React Flow
      await new Promise((resolve) => setTimeout(resolve, 150));

      const dataUrl = await toPng(flowRef.current, {
        quality: 1.0,
        backgroundColor: '#020617', // Coincide con bg-slate-950
        style: {
          background: '#020617',
        },
      });

      const link = document.createElement('a');
      link.download = 'diagrama-de-flujo.png';
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error al exportar la imagen:', err);
    } finally {
      // 5. Volvemos a mostrar los controles
      setIsExporting(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-slate-950 pt-10 text-white">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-2">
        <Link href="/gestion" className="mr-2 flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <FaArrowLeft /> Panel
        </Link>
        <h1 className="mr-4 text-lg font-bold">Editor de Diagramas de Flujo</h1>
        
        <div className="hidden md:flex items-center gap-2">
          <span className="text-xs text-slate-500">Ejemplos:</span>
          {Object.entries(TEMPLATES).map(([k, t]) => (
            <button
              key={k}
              onClick={() => loadTemplate(k)}
              className="rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-xs text-violet-200 hover:bg-violet-500/20"
            >
              {t.name}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={exportToPng}
            className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200 hover:bg-emerald-500/20"
            title="Descargar diagrama como imagen"
          >
            <FaImage /> Exportar PNG
          </button>
          <button
            onClick={clearAll}
            className="flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            <FaTrash /> Limpiar
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Paleta */}
        <aside className="w-full shrink-0 overflow-y-auto border-b border-slate-800 p-3 lg:w-52 lg:border-b-0 lg:border-r">
          <p className="mb-2 text-[10px] uppercase tracking-widest text-slate-500">Arrastrá o hacé clic</p>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            {PALETTE.map((p, i) => (
              <button
                key={i}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/flow-item', String(i))}
                onClick={() => addNode(i)}
                className="cursor-grab rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left text-xs text-slate-200 hover:border-violet-500"
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
            • <b>Decisión</b>: salida <span className="text-emerald-300">Sí</span> abajo, <span className="text-rose-300">No</span> a la derecha.
            <br />• Para un <b>for</b>: Inicialización → Decisión → … → Actualización → vuelve a la Decisión.
            <br />• Para <b>do-while</b>: la Decisión vuelve al primer nodo del cuerpo.
            <br />• Seleccioná y presioná <kbd className="rounded bg-slate-800 px-1">Supr</kbd> para borrar.
            <br />• <b>Arrastrá el handle violeta</b> de las líneas para acomodarlas.
          </p>
        </aside>
        

        {/* Lienzo */}
        <div ref={flowRef} className="relative min-h-[50vh] flex-1 bg-slate-950">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDrop={onDrop}
            onDragOver={onDragOver}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            deleteKeyCode={['Backspace', 'Delete']}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={20} color="#1e293b" />
            
            {/* 🆕 Solo mostramos Controles y MiniMapa si NO estamos exportando */}
            {!isExporting && <Controls className="!bg-slate-900 !border-slate-700" />}
            {!isExporting && <MiniMap pannable zoomable className="!bg-slate-900 !border-slate-700" />}
            
            <svg style={{ position: 'absolute', top: 0, left: 0, width: 0, height: 0 }}>
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
                </marker>
              </defs>
            </svg>
          </ReactFlow>
        </div>

        {/* Código */}
        <aside className="flex w-full shrink-0 flex-col border-t border-slate-800 lg:w-[420px] lg:border-l lg:border-t-0">
          <div className="flex items-center gap-1 border-b border-slate-800 p-2">
            {LANGS.map((l) => (
              <button
                key={l.id}
                onClick={() => setLang(l.id)}
                className={`rounded-md px-3 py-1 text-xs ${
                  lang === l.id ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {l.label}
              </button>
            ))}
            <button onClick={copy} className="ml-auto rounded-md bg-slate-800 p-2 text-xs hover:bg-slate-700" title="Copiar código">
              <FaCopy />
            </button>
            <button onClick={downloadCode} className="rounded-md bg-slate-800 p-2 text-xs hover:bg-slate-700" title="Descargar código">
              <FaDownload />
            </button>
          </div>
          {copied && <div className="bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">¡Código copiado!</div>}
          {warnings.length > 0 && (
            <ul className="space-y-1 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {[...new Set(warnings)].map((w, i) => (
                <li key={i}>⚠ {w}</li>
              ))}
            </ul>
          )}
          <pre className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed text-emerald-200">{code}</pre>
        </aside>
      </div>
    </div>
  );
}

export default function FlowEditor() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}