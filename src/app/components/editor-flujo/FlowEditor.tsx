'use client';

import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  getNodesBounds,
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
import { FaArrowLeft, FaCode, FaCopy, FaDownload, FaFileUpload, FaImage, FaLock, FaTrash, FaSave } from 'react-icons/fa';

import { nodeTypes } from './nodes';
import { AdjustableEdge } from './AdjustableEdge';
import { TEMPLATES, edgeBase } from './templates';
import { generateCode, LANG_EXT, type Lang } from './codegen';
import { parseCode } from './parser';
import { programToGraph } from './layout';
import DiagramaPaymentModal from './DiagramaPaymentModal';

const edgeTypes = { adjustable: AdjustableEdge };

const PALETTE = [
  { type: 'start', label: 'Inicio', data: {} },
  { type: 'end', label: 'Fin', data: {} },
  { type: 'process', label: 'Proceso', data: { label: '' } },
  { type: 'process', label: 'Inicialización (for)', data: { label: 'int i = 0', tag: 'init' } },
  { type: 'process', label: 'Actualización (for)', data: { label: 'i++', tag: 'update' } },
  { type: 'variable', label: 'Variable (tipo = valor)', data: { vtype: 'int', name: 'x', value: '0' } },
  { type: 'entrada', label: 'Entrada (elegís qué hace)', data: { mode: 'teclado', vtype: 'int', name: 'x' } },
  { type: 'salida', label: 'Salida', data: { label: 'x', fmt: 'd', nl: true } },
  { type: 'documento', label: 'Documento', data: { label: '"Hola"', fmt: 'd', nl: true } },
  { type: 'call', label: 'Llamada a función', data: { label: 'suma(a, b)' } },
  { type: 'funcion', label: 'Función (inicio)', data: { ret: 'int', name: 'suma', params: 'int a, int b' } },
  { type: 'retorno', label: 'Retorno (return)', data: { label: 'resultado' } },
  { type: 'comentario', label: 'Comentario (nota)', data: { label: '', style: 'block' } },
  { type: 'conector', label: 'Conector (A, B…)', data: { label: 'A' } },
  { type: 'decision', label: 'Decisión / Condición', data: { label: 'x > 0' } },
  { type: 'switch', label: 'Switch', data: { label: 'x', cases: ['1', '2'] } },
];

const LANGS: { id: Lang; label: string }[] = [
  { id: 'c', label: 'C' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
  { id: 'javascript', label: 'JS' },
];

let counter = 1000;
const newId = () => `n${counter++}`;

// Clave para guardar en el navegador
const STORAGE_KEY = 'flow-editor-draft';

function Editor() {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(TEMPLATES.for.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(TEMPLATES.for.edges);
  const { screenToFlowPosition, fitView, getNodes } = useReactFlow();
  const [lang, setLang] = useState<Lang>('c');
  const [copied, setCopied] = useState(false);

  const [origin, setOrigin] = useState<'template' | 'manual' | 'code'>('template');

  const [showCode, setShowCode] = useState(false);
  const [codeText, setCodeText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [creditos, setCreditos] = useState(0);
  const [loadingCreditos, setLoadingCreditos] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [consumiendo, setConsumiendo] = useState(false);

  // ──────────────────────────────────────────────────────────────
  // 1. RESTAURAR BORRADOR DESDE LOCALSTORAGE AL CARGAR
  // ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const savedDraft = localStorage.getItem(STORAGE_KEY);
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        if (draft.codeText) setCodeText(draft.codeText);
        if (typeof draft.showCode === 'boolean') setShowCode(draft.showCode);
        if (draft.origin) setOrigin(draft.origin);
        if (draft.nodes && draft.nodes.length > 0) setNodes(draft.nodes);
        if (draft.edges && draft.edges.length > 0) setEdges(draft.edges);
      } catch (e) {
        console.error('Error al cargar el borrador:', e);
      }
    }
  }, []);

  // ──────────────────────────────────────────────────────────────
  // 2. GUARDAR BORRADOR EN LOCALSTORAGE CADA VEZ QUE CAMBIA
  // ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const draft = {
      codeText,
      showCode,
      origin,
      // Guardamos solo lo esencial de nodos y bordes para no inflar el localStorage
      nodes: nodes.map(({ id, type, position, data }) => ({ id, type, position, data })),
      edges: edges.map(({ id, source, target, sourceHandle, targetHandle, label }) => ({ id, source, target, sourceHandle, targetHandle, label })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }, [codeText, showCode, origin, nodes, edges]);

  // ──────────────────────────────────────────────────────────────
  // 3. OBTENER CRÉDITOS Y SONDEO AUTOMÁTICO (POLLING)
  // ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const fetchCreditos = async () => {
      if (status === 'authenticated') {
        try {
          const res = await fetch('/api/usuario/creditos');
          if (res.ok) {
            const data = await res.json();
            setCreditos(data.creditosDiagramas ?? 0);
          }
        } catch (error) {
          console.error('Error al cargar créditos:', error);
        } finally {
          setLoadingCreditos(false);
        }
      } else {
        setLoadingCreditos(false);
      }
    };

    fetchCreditos();

    // Si tiene 0 créditos y el diagrama es de código, sondeamos cada 5 segundos
    if (status === 'authenticated' && creditos === 0 && origin === 'code') {
      intervalId = setInterval(async () => {
        try {
          const res = await fetch('/api/usuario/creditos');
          if (res.ok) {
            const data = await res.json();
            if (data.creditosDiagramas > 0) {
              setCreditos(data.creditosDiagramas);
              setMsg({ ok: true, text: '¡Pack de descargas activado correctamente!' });
              // Detenemos el sondeo porque ya tiene créditos
              if (intervalId) clearInterval(intervalId);
            }
          }
        } catch (error) {
          console.error('Error al sondear créditos:', error);
          if (intervalId) clearInterval(intervalId);
        }
      }, 5000); // 5000 ms = 5 segundos
    }

    // Limpieza del intervalo al desmontar o cuando cambian las dependencias
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [status, creditos, origin]);

  const { code, warnings } = useMemo(
    () => generateCode(nodes as any, edges as any, lang),
    [nodes, edges, lang]
  );

  const onConnect = useCallback(
    (c: Connection) => {
      const label = c.sourceHandle === 'yes' ? 'Sí' : c.sourceHandle === 'no' ? 'No' : undefined;
      setEdges((eds) => addEdge({ ...c, ...edgeBase, label }, eds));
    },
    [setEdges]
  );

  const addNode = (i: number, pos?: { x: number; y: number }) => {
    const item = PALETTE[i];
    const position = pos ?? screenToFlowPosition({
      x: window.innerWidth / 2 - 90 + Math.random() * 60,
      y: window.innerHeight / 2 - 40 + Math.random() * 60,
    });
    setNodes((ns) => [...ns, { id: newId(), type: item.type, position, data: { ...item.data } }]);
  };

  const onDragOver = (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const i = Number(e.dataTransfer.getData('application/flow-item'));
    if (Number.isNaN(i) || !PALETTE[i]) return;
    addNode(i, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
  };

  const applyGraph = (g: { nodes: Node[]; edges: Edge[] }) => {
    setNodes(g.nodes);
    setEdges(g.edges);
    setTimeout(() => fitView({ padding: 0.2 }), 60);
  };

  const loadTemplate = (key: string) => {
    applyGraph({ nodes: TEMPLATES[key].nodes, edges: TEMPLATES[key].edges });
    setOrigin('template');
    setMsg(null);
  };

  const clearAll = () => {
    setNodes([]);
    setEdges([]);
    setCodeText('');
    setShowCode(false);
    setOrigin('manual');
    setMsg(null);
    // ✅ NUEVO: También borramos la caché del navegador
    localStorage.removeItem(STORAGE_KEY);
  };

  const convertCode = (src: string) => {
    if (!src.trim()) {
      setMsg({ ok: false, text: 'Pegá o subí un código primero.' });
      return;
    }
    const { main, functions, warnings: w } = parseCode(src);
    if (!main.length && !functions.length) {
      setMsg({ ok: false, text: 'No encontré instrucciones para dibujar. Revisá que sea código C, C++, Java o JavaScript.' });
      return;
    }
    applyGraph(programToGraph(main, functions));
    setOrigin('code');
    const info = functions.length ? ` Se dibujaron main y ${functions.length} función(es): ${functions.map((f) => f.name).join(', ')}.` : '';
    setMsg({ ok: true, text: `Diagrama generado desde tu código.${info}${w.length ? ` Avisos: ${w.join(' ')}` : ''}` });
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (/\.py$/i.test(f.name)) {
      setMsg({ ok: false, text: 'Por ahora se aceptan archivos de C, C++, Java y JavaScript.' });
      return;
    }
    if (f.size > 200_000) {
      setMsg({ ok: false, text: 'El archivo es demasiado grande (máximo 200 KB).' });
      return;
    }
    const src = await f.text();
    setCodeText(src);
    setShowCode(true);
    convertCode(src);
  };

  const exportPng = useCallback(async () => {
    const viewport = document.querySelector('.react-flow__viewport') as HTMLElement | null;
    const all = getNodes();
    if (!viewport || !all.length) return;

    const pad = 120;
    const b = getNodesBounds(all);
    const w = Math.ceil(b.width + pad * 2);
    const h = Math.ceil(b.height + pad * 2);

    try {
      const url = await toPng(viewport, {
        backgroundColor: '#020617',
        width: w,
        height: h,
        pixelRatio: Math.min(2, 8000 / Math.max(w, h)),
        style: {
          width: `${w}px`,
          height: `${h}px`,
          transform: `translate(${pad - b.x}px, ${pad - b.y}px) scale(1)`,
        },
        filter: (n) => !(n instanceof HTMLElement && (n.classList.contains('react-flow__handle') || n.classList.contains('flow-ui'))),
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = 'diagrama-de-flujo.png';
      a.click();
    } catch {
      setMsg({ ok: false, text: 'No se pudo generar la imagen. Probá de nuevo.' });
    }
  }, [getNodes]);

  const onDownloadDiagram = async () => {
    if (!nodes.length) return;

    if (origin !== 'code') {
      return exportPng();
    }

    if (creditos > 0) {
      setConsumiendo(true);
      try {
        const res = await fetch('/api/diagramas/consumir', { method: 'POST' });
        const data = await res.json();

        if (res.ok) {
          setCreditos(data.creditosRestantes);
          exportPng();
        } else {
          setShowPaymentModal(true);
        }
      } catch (error) {
        console.error('Error al consumir crédito:', error);
        setMsg({ ok: false, text: 'Error de conexión al verificar créditos.' });
      } finally {
        setConsumiendo(false);
      }
    } else {
      setShowPaymentModal(true);
    }
  };

  const handleModalSuccess = () => {
    // Forzamos una verificación inmediata tras el éxito del modal
    setLoadingCreditos(true);
    fetch('/api/usuario/creditos')
      .then(res => res.ok ? res.json() : { creditosDiagramas: 0 })
      .then(data => {
        setCreditos(data.creditosDiagramas ?? 0);
        if ((data.creditosDiagramas ?? 0) > 0) {
          setMsg({ ok: true, text: '¡Créditos cargados! Ya podés descargar.' });
        }
      })
      .finally(() => setLoadingCreditos(false));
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

  const btn = 'flex items-center gap-1 rounded-lg border px-3 py-1 text-xs';

  return (
    <div className="flex h-screen flex-col bg-slate-950 pt-20 text-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-2">
        <Link href="/aula/panel" className="mr-2 flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <FaArrowLeft /> Panel
        </Link>
        <h1 className="mr-4 text-lg font-bold">Editor de Diagramas de Flujo</h1>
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

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCode((v) => !v)}
            className={`${btn} border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20`}
          >
            <FaCode /> Código → diagrama
          </button>

          <button
            onClick={onDownloadDiagram}
            disabled={!nodes.length || loadingCreditos || consumiendo}
            title={
              origin === 'code'
                ? (creditos > 0 ? `Te quedan ${creditos} descarga(s) de código` : 'Requiere activar pack de descargas')
                : 'Descarga gratuita'
            }
            className={`${btn} ${origin === 'code' && creditos === 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
              } disabled:opacity-40 disabled:cursor-not-allowed transition-all`}
          >
            {loadingCreditos || consumiendo ? (
              <span className="animate-pulse">Procesando...</span>
            ) : origin === 'code' && creditos === 0 ? (
              <><FaLock /> Activar Pack (5 descargas)</>
            ) : origin === 'code' ? (
              <><FaImage /> Descargar ({creditos})</>
            ) : (
              <><FaImage /> Descargar diagrama</>
            )}
          </button>

          <button onClick={clearAll} className={`${btn} border-slate-700 text-slate-300 hover:bg-slate-800`} title="Limpiar todo y borrar borrador">
            <FaTrash /> Limpiar
          </button>
        </div>
      </div>

      {showCode && (
        <div className="border-b border-slate-800 bg-slate-900/60 p-3">
          <div className="flex flex-col gap-2 lg:flex-row">
            <textarea
              value={codeText}
              onChange={(e) => setCodeText(e.target.value)}
              spellCheck={false}
              rows={6}
              placeholder={'Pegá acá tu código (C, C++, Java o JavaScript) o subí un archivo…\n\nint main() {\n    for (int i = 0; i < 5; i++) {\n        printf("%d\\n", i);\n    }\n}'}
              className="min-h-[7rem] flex-1 resize-y rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 outline-none focus:border-violet-500"
            />
            <div className="flex shrink-0 flex-row gap-2 lg:flex-col">
              <button
                onClick={() => convertCode(codeText)}
                className="rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold hover:opacity-90"
              >
                Generar diagrama
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
              >
                <FaFileUpload /> Subir archivo
              </button>
            </div>
          </div>
          {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{msg.text}</p>}
        </div>
      )}
      <input ref={fileRef} type="file" accept=".c,.cpp,.cc,.h,.java,.js,.ts,.txt" className="hidden" onChange={onFile} />
      {!showCode && msg && <p className={`px-4 py-1 text-xs ${msg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{msg.text}</p>}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="w-full shrink-0 overflow-y-auto border-b border-slate-800 p-3 lg:w-40 lg:border-b-0 lg:border-r">
          <p className="mb-2 text-[9px] uppercase tracking-widest text-slate-500">Arrastrá o clickear</p>
          <div className="flex flex-wrap gap-2 lg:flex-col">
            {PALETTE.map((p, i) => (
              <button
                key={i}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/flow-item', String(i))}
                onClick={() => addNode(i)}
                className="cursor-grab rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left text-[9px] text-slate-200 hover:border-violet-500"
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
            • <b>Decisión</b>: salida <span className="text-emerald-300">Sí</span> abajo, <span className="text-rose-300">No</span> a la derecha.
            <br />• Para un <b>for</b>: Inicialización → Decisión → … → Actualización → vuelve a la Decisión.
            <br />• <b>Conector</b>: dos círculos con la misma letra continúan el diagrama.
            <br />• Seleccioná y presioná <kbd>Supr</kbd> para borrar.
          </p>
        </aside>

        <div className="relative min-h-[30vh] flex-1">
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
            <Background gap={20} />
            <Controls />
            <MiniMap pannable zoomable className="!bg-slate-900 mb-2.5" />
          </ReactFlow>
        </div>

        <aside className="flex w-full shrink-0 flex-col border-t border-slate-800 lg:w-[300px] lg:border-l lg:border-t-0">
          <div className="flex items-center gap-1 border-b border-slate-800 p-2">
            {LANGS.map((l) => (
              <button
                key={l.id}
                onClick={() => setLang(l.id)}
                className={`rounded-md px-3 py-1 text-xs ${lang === l.id ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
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
          {copied && <div className="bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">¡Copiado!</div>}
          {warnings.length > 0 && (
            <ul className="space-y-1 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {[...new Set(warnings)].map((w, i) => <li key={i}>⚠ {w}</li>)}
            </ul>
          )}
          <pre className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-relaxed text-emerald-200">{code}</pre>
        </aside>
      </div>

      {showPaymentModal && (
        <DiagramaPaymentModal
          onClose={() => setShowPaymentModal(false)}
          onSuccess={handleModalSuccess}
        />
      )}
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