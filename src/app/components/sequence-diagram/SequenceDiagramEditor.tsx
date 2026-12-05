"use client";

import "@xyflow/react/dist/style.css";
import "./sequence-diagram.css";

import Swal from "sweetalert2";

import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type FinalConnectionState,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { MessageEdge } from "./edges/MessageEdge";
import { EditorContext, type EditorActions } from "./EditorContext";
import { ExportDialog } from "./ExportDialog";
import { exportJson, parseDiagram } from "./exporters";
import { buildEdges, buildNodes, type FlowNode } from "./flow";
import { useDiagramHistory } from "./history";
import { computeLayout } from "./layout";
import {
  addFragment,
  addMessage,
  addNote,
  addParticipant,
  createEmptyDiagram,
  duplicateRow,
  moveRow,
  removeFragment,
  removeParticipant,
  removeRow,
  reorderParticipantsByX,
  sampleDiagram,
  updateParticipant,
} from "./model";
import { FragmentNode } from "./nodes/FragmentNode";
import { LifelineNode } from "./nodes/LifelineNode";
import { NoteNode } from "./nodes/NoteNode";
import { PropertiesPanel } from "./PropertiesPanel";
import { TopBar } from "./TopBar";
import { Toolbox } from "./Toolbox";
import type { Diagram, FragmentOperator, MessageKind, ParticipantKind, Selection } from "./types";
import { HEAD_W } from "./constants";
import { validateDiagram } from "./validate";

// Deben ser constantes de módulo: si cambian entre renders React Flow reinicia los nodos.
const nodeTypes = { lifeline: LifelineNode, note: NoteNode, fragment: FragmentNode };
const edgeTypes = { message: MessageEdge };
const NONE: Selection = { type: "none" };

export interface SequenceDiagramEditorProps {
  /** Diagrama inicial. Si se omite se carga el guardado local o un ejemplo. */
  initialDiagram?: Diagram;
  /** Se llama con el diagrama completo tras cada cambio (para guardarlo en tu backend). */
  onChange?: (diagram: Diagram) => void;
  /** Clave de localStorage para autoguardado. `null` lo desactiva. */
  storageKey?: string | null;
  /** Solo lectura: sin paneles de edición (sigue permitiendo exportar). */
  readOnly?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function SequenceDiagramEditor(props: SequenceDiagramEditorProps) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}

function Editor({
  initialDiagram,
  onChange,
  storageKey = "sequence-diagram:v1",
  readOnly = false,
  className,
  style,
}: SequenceDiagramEditorProps) {
  const { diagram, commit, undo, redo, reset, canUndo, canRedo } = useDiagramHistory(initialDiagram ?? sampleDiagram());
  const [rawSelection, setSelection] = useState<Selection>(NONE);
  const [dragX, setDragX] = useState<Record<string, number> | undefined>();
  const [activeKind, setActiveKind] = useState<MessageKind>("sync");
  const [exportOpen, setExportOpen] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Record<string, number> | undefined>(undefined);
  const rf = useReactFlow();

  /* ───────── derivados ───────── */
  const layout = useMemo(() => computeLayout(diagram, dragX), [diagram, dragX]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const diagnostics = useMemo(() => validateDiagram(diagram), [diagram]);

  // La selección solo es válida mientras el elemento exista
  const selection = useMemo<Selection>(() => {
    const s = rawSelection;
    if (s.type === "participant" && !diagram.participants.some((p) => p.id === s.id)) return NONE;
    if (s.type === "row" && !diagram.rows.some((r) => r.id === s.id)) return NONE;
    if (s.type === "fragment" && !diagram.fragments.some((f) => f.id === s.id)) return NONE;
    return s;
  }, [rawSelection, diagram]);

  /* ───────── utilidades ───────── */
  // Avisos breves (toast de SweetAlert2)
  const say = useCallback((msg: string, icon: "info" | "success" | "error" | "warning" = "info") => {
    void Swal.fire({
      toast: true,
      position: "bottom",
      icon,
      title: msg,
      showConfirmButton: false,
      timer: 3200,
      timerProgressBar: true,
    });
  }, []);

  const fit = useCallback(
    (delay = 60) => window.setTimeout(() => rf.fitView({ padding: 0.15, maxZoom: 1, duration: 250 }), delay),
    [rf],
  );

  const focusRoot = () => rootRef.current?.focus({ preventScroll: true });

  /* ───────── persistencia ───────── */
  useEffect(() => {
    // Se carga tras montar (no en el render inicial) para que SSR e hidratación coincidan.
    if (!initialDiagram && storageKey) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          reset(parseDiagram(raw));
          fit(120);
        }
      } catch {
        /* almacenamiento bloqueado o dato corrupto: se queda el ejemplo */
      }
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      onChangeRef.current?.(diagram);
      if (storageKey && !readOnly) {
        try {
          window.localStorage.setItem(storageKey, exportJson(diagram));
        } catch {
          /* cuota llena o bloqueado */
        }
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [diagram, ready, storageKey, readOnly]);

  /* ───────── nodos y aristas de React Flow ───────── */
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(buildNodes(layout, selection, readOnly));

  useEffect(() => {
    setNodes((prev) => {
      const old = new Map(prev.map((n) => [n.id, n]));
      return buildNodes(layout, selection, readOnly).map((n) => {
        const o = old.get(n.id);
        // Conservar lo medido evita que React Flow pierda los handles al reconstruir
        return o ? ({ ...n, measured: o.measured, dragging: o.dragging } as FlowNode) : n;
      });
    });
  }, [layout, selection, readOnly, setNodes]);

  const edges = useMemo(() => buildEdges(layout, selection, diagram.settings.showNumbers), [layout, selection, diagram.settings.showNumbers]);

  /* ───────── arrastre de lifelines (solo horizontal) ───────── */
  // Compatible con React Flow 12 (recibe un array de cambios) y 13 (recibe un NodeChangeset
  // iterable). Los cambios se pasan SIN modificar a onNodesChange; aquí solo se leen.
  const handleNodesChange: typeof onNodesChange = useCallback(
    (changes) => {
      onNodesChange(changes);

      type Change = { type: string; id?: string; position?: { x: number; y: number }; dragging?: boolean };
      const moved: Record<string, number> = {};
      let any = false;
      for (const c of changes as unknown as Iterable<Change>) {
        if (c.type === "position" && c.position && c.dragging && c.id) {
          moved[c.id] = c.position.x + HEAD_W / 2;
          any = true;
        }
      }
      if (any) {
        const next = { ...(dragRef.current ?? {}), ...moved };
        dragRef.current = next;
        setDragX(next);
        // Los lifelines solo se mueven en horizontal: se fija su y al valor del layout
        const tops = new Map(layoutRef.current.participants.map((p) => [p.participant.id, p.top]));
        setNodes((ns) =>
          ns.map((n) => (n.type === "lifeline" && tops.has(n.id) ? { ...n, position: { x: n.position.x, y: tops.get(n.id)! } } : n)),
        );
      }
    },
    [onNodesChange, setNodes],
  );

  const onNodeDragStop = useCallback(
    (_: unknown, node: { id: string }) => {
      const xs = dragRef.current;
      dragRef.current = undefined;
      setDragX(undefined);
      if (xs) commit((d) => reorderParticipantsByX(d, xs));
      setSelection({ type: "participant", id: node.id });
    },
    [commit],
  );

  /* ───────── crear mensajes arrastrando entre lifelines ───────── */
  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (readOnly) return;
      const fromId = state.fromNode?.id;
      if (!fromId) return;
      const pt = "changedTouches" in event ? event.changedTouches[0] : event;
      const pos = rf.screenToFlowPosition({ x: pt.clientX, y: pt.clientY });
      const L = layoutRef.current;

      // Destino = lifeline más cercano (≤ 90 px) distinto del origen
      let target: string | null = null;
      let best = 90;
      for (const [id, x] of Object.entries(L.cxById)) {
        if (id === fromId) continue;
        const dist = Math.abs(x - pos.x);
        if (dist < best) {
          best = dist;
          target = id;
        }
      }
      if (!target) return;

      // Posición en el tiempo = antes de la primera fila cuyo centro queda bajo el puntero
      let at = L.rows.findIndex((r) => r.y > pos.y);
      if (at < 0) at = L.rows.length;

      let newId = "";
      commit((d) => {
        const r = addMessage(d, { kind: activeKind, from: fromId, to: target }, at);
        newId = r.id;
        return r.diagram;
      });
      setSelection({ type: "row", id: newId });
      focusRoot();
    },
    [activeKind, commit, readOnly, rf],
  );

  /* ───────── acciones de la caja de herramientas ───────── */
  const selectedRowIndex = selection.type === "row" ? diagram.rows.findIndex((r) => r.id === selection.id) : -1;

  const doAddParticipant = (kind: ParticipantKind) => {
    let id = "";
    commit((d) => {
      const r = addParticipant(d, kind);
      id = r.id;
      return r.diagram;
    });
    setSelection({ type: "participant", id });
    fit();
  };

  const doAddMessage = () => {
    const ps = diagram.participants;
    if (!ps.length) return;
    const sel = selection.type === "participant" ? ps.findIndex((p) => p.id === selection.id) : 0;
    const from = ps[Math.max(0, sel)];
    const to = ps[sel + 1] ?? ps[sel - 1] ?? from;
    let id = "";
    commit((d) => {
      const r = addMessage(d, { kind: activeKind, from: from.id, to: to.id }, selectedRowIndex >= 0 ? selectedRowIndex + 1 : undefined);
      id = r.id;
      return r.diagram;
    });
    setSelection({ type: "row", id });
  };

  const doAddSelfMessage = () => {
    const p = selection.type === "participant" ? diagram.participants.find((x) => x.id === selection.id) : diagram.participants[0];
    if (!p) return;
    let id = "";
    commit((d) => {
      const r = addMessage(d, { kind: "sync", from: p.id, to: p.id }, selectedRowIndex >= 0 ? selectedRowIndex + 1 : undefined);
      id = r.id;
      return r.diagram;
    });
    setSelection({ type: "row", id });
  };

  const doAddFragment = (op: FragmentOperator) => {
    if (selection.type !== "row") return say("Selecciona primero un mensaje para envolverlo.", "warning");
    let id = "";
    commit((d) => {
      const r = addFragment(d, op, selection.id);
      id = r.id;
      return r.diagram;
    });
    setSelection({ type: "fragment", id });
  };

  const doAddNote = () => {
    const row = selectedRowIndex >= 0 ? diagram.rows[selectedRowIndex] : undefined;
    const ids =
      selection.type === "participant"
        ? [selection.id]
        : row?.type === "message"
          ? [row.to ?? row.from].filter((x): x is string => !!x)
          : row?.type === "note"
            ? row.participantIds
            : [];
    let id = "";
    commit((d) => {
      const r = addNote(d, ids, row?.id);
      id = r.id;
      return r.diagram;
    });
    setSelection({ type: "row", id });
    setFocusToken((t) => t + 1);
  };

  const doMoveRow = useCallback((id: string, delta: number) => commit((d) => moveRow(d, id, delta)), [commit]);

  const doDuplicate = useCallback(
    (id: string) => {
      let nid = id;
      commit((d) => {
        const r = duplicateRow(d, id);
        nid = r.id;
        return r.diagram;
      });
      setSelection({ type: "row", id: nid });
    },
    [commit],
  );

  const doDelete = useCallback(() => {
    if (selection.type === "row") commit((d) => removeRow(d, selection.id));
    else if (selection.type === "participant") commit((d) => removeParticipant(d, selection.id));
    else if (selection.type === "fragment") commit((d) => removeFragment(d, selection.id));
    setSelection(NONE);
  }, [commit, selection]);

  /* ───────── teclado ───────── */
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable=true]")) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (readOnly) return;

    if (mod && k === "z") {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    } else if (mod && k === "y") {
      e.preventDefault();
      redo();
    } else if (mod && k === "d" && selection.type === "row") {
      e.preventDefault();
      doDuplicate(selection.id);
    } else if ((k === "delete" || k === "backspace") && selection.type !== "none") {
      e.preventDefault();
      doDelete();
    } else if (e.altKey && (k === "arrowup" || k === "arrowdown") && selection.type === "row") {
      e.preventDefault();
      doMoveRow(selection.id, k === "arrowup" ? -1 : 1);
    } else if (k === "escape") {
      setSelection(NONE);
    }
  };

  /* ───────── barra superior ───────── */
  const hasContent = diagram.participants.length > 0;
  const actions = useMemo<EditorActions>(
    () => ({
      readOnly,
      renameParticipant: (id, name) => commit((d) => updateParticipant(d, id, { name })),
    }),
    [commit, readOnly],
  );

  const miniColor = (n: { type?: string }) => (n.type === "fragment" ? "transparent" : n.type === "note" ? "#fde68a" : "#93c5fd");

  return (
    <EditorContext.Provider value={actions}>
      <div ref={rootRef} className={`sdx ${className ?? ""}`} style={style} tabIndex={0} onKeyDown={onKeyDown}>
        <TopBar
          title={diagram.title}
          readOnly={readOnly}
          canUndo={canUndo}
          canRedo={canRedo}
          diagnostics={diagnostics}
          onUndo={undo}
          onRedo={redo}
          onFit={() => fit(0)}
          onNew={async () => {
            if (hasContent) {
              const { isConfirmed } = await Swal.fire({
                title: "¿Empezar un diagrama nuevo?",
                text: "Se descartará el actual. Puedes deshacer con Ctrl+Z.",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Sí, empezar de nuevo",
                cancelButtonText: "Cancelar",
                confirmButtonColor: "#2563eb",
                focusCancel: true,
              });
              if (!isConfirmed) return;
            }
            commit(() => createEmptyDiagram());
            setSelection(NONE);
          }}
          onSample={() => {
            commit(() => sampleDiagram());
            setSelection(NONE);
            fit();
          }}
          onImportFile={(text) => {
            try {
              const d = parseDiagram(text);
              commit(() => d);
              setSelection(NONE);
              fit();
              say("Diagrama importado.", "success");
            } catch (e) {
              say(e instanceof Error ? e.message : "No se pudo importar el archivo.", "error");
            }
          }}
          onExport={() => setExportOpen(true)}
          onShowDiagnostics={() => setSelection(NONE)}
        />

        <div className="sdx-body">
          {!readOnly && (
            <Toolbox
              diagram={diagram}
              selection={selection}
              activeKind={activeKind}
              onActiveKind={setActiveKind}
              onAddParticipant={doAddParticipant}
              onAddMessage={doAddMessage}
              onAddSelfMessage={doAddSelfMessage}
              onAddFragment={doAddFragment}
              onAddNote={doAddNote}
              onSelect={setSelection}
            />
          )}

          <main className="sdx-canvas">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={handleNodesChange}
              onNodeDragStop={onNodeDragStop}
              onConnectEnd={onConnectEnd}
              onNodeClick={(_, node) => {
                focusRoot();
                if (node.type === "lifeline") setSelection({ type: "participant", id: node.id });
                else if (node.type === "fragment") setSelection({ type: "fragment", id: node.id });
                else if (node.type === "note") setSelection({ type: "row", id: node.id });
              }}
              onNodeDoubleClick={(_, node) => node.type !== "lifeline" && setFocusToken((t) => t + 1)}
              onEdgeClick={(_, edge) => {
                focusRoot();
                setSelection({ type: "row", id: edge.id });
              }}
              onEdgeDoubleClick={() => setFocusToken((t) => t + 1)}
              onPaneClick={() => {
                focusRoot();
                setSelection(NONE);
              }}
              connectionMode={ConnectionMode.Loose}
              nodesDraggable={!readOnly}
              nodesConnectable={!readOnly}
              edgesFocusable={false}
              deleteKeyCode={null}
              multiSelectionKeyCode={null}
              selectionKeyCode={null}
              zoomOnDoubleClick={false}
              elevateNodesOnSelect={false}
              minZoom={0.15}
              maxZoom={2.5}
              fitView
              fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
              
              
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#cbd5e1" />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap pannable zoomable nodeColor={miniColor} nodeStrokeWidth={0} position="bottom-right" />
            </ReactFlow>

            {!hasContent && (
              <div className="sdx-empty">
                <strong>Lienzo vacío</strong>
                <span>Añade participantes desde la caja de herramientas y arrastra desde su línea de vida para crear mensajes.</span>
              </div>
            )}
          </main>

          {!readOnly && (
            <PropertiesPanel
              diagram={diagram}
              selection={selection}
              diagnostics={diagnostics}
              commit={commit}
              onSelect={setSelection}
              onMoveRow={doMoveRow}
              onDuplicateRow={doDuplicate}
              focusToken={focusToken}
            />
          )}
        </div>

        {exportOpen && <ExportDialog diagram={diagram} onClose={() => setExportOpen(false)} />}
      </div>
    </EditorContext.Provider>
  );
}

export default SequenceDiagramEditor;