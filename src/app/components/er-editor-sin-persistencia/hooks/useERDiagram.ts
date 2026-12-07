"use client";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Connection, EdgeChange, NodeChange, OnEdgesChange, OnNodesChange } from "@xyflow/react";
import { applyEdgeChanges, applyNodeChanges } from "../lib/changes";
import type { ERDiagram, ERLink, ERLinkData, ERNode, ERNodeData, ERNodeType } from "../types";
import { createLink, createNode, uid, withSize } from "../lib/model";
import { parseJson, toJson } from "../lib/export";


type Updater = (d: ERDiagram) => ERDiagram;
interface State { past: ERDiagram[]; present: ERDiagram; future: ERDiagram[]; key?: string }
type Action =
  | { type: "commit"; fn: Updater; key?: string }
  | { type: "transient"; fn: Updater }
  | { type: "checkpoint" } | { type: "undo" } | { type: "redo" }
  | { type: "load"; diagram: ERDiagram };

const LIMIT = 100;

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "commit": {
      const next = a.fn(s.present);
      if (next === s.present) return s;
      // ediciones seguidas del mismo campo cuentan como un solo paso
      const merge = !!a.key && a.key === s.key;
      return { past: merge ? s.past : [...s.past, s.present].slice(-LIMIT), present: next, future: [], key: a.key };
    }
    case "transient": return { ...s, present: a.fn(s.present) };
    case "checkpoint": return { past: [...s.past, s.present].slice(-LIMIT), present: s.present, future: [] };
    case "undo":
      return s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s;
    case "redo":
      return s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s;
    case "load": return { past: [], present: a.diagram, future: [] };
  }
}

export interface UseERDiagramOptions {
  initialDiagram: ERDiagram;
  /** Clave de autoguardado en localStorage; null lo desactiva. */
  storageKey?: string | null;
  onChange?: (diagram: ERDiagram) => void;
}

export function useERDiagram({ initialDiagram, storageKey = "er-studio", onChange }: UseERDiagramOptions) {
  const [state, dispatch] = useReducer(reducer, { past: [], present: initialDiagram, future: [] });
  const [ready, setReady] = useState(false);
  const clipboard = useRef<{ nodes: ERNode[]; edges: ERLink[] }>({ nodes: [], edges: [] });
  const diagram = state.present;
  const latest = useRef(diagram);
  latest.current = diagram;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) dispatch({ type: "load", diagram: parseJson(saved) });
      } catch { /* almacenamiento no disponible o dato corrupto */ }
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      try { if (storageKey) localStorage.setItem(storageKey, toJson(diagram)); } catch { /* sin espacio */ }
      onChangeRef.current?.(diagram);
    }, 400);
    return () => clearTimeout(t);
  }, [diagram, ready, storageKey]);

  const commit = useCallback((fn: Updater, key?: string) => dispatch({ type: "commit", fn, key }), []);
  const transient = useCallback((fn: Updater) => dispatch({ type: "transient", fn }), []);

  const actions = useMemo(() => {
    const select = (ids: string[]) =>
      transient((d) => ({
        ...d,
        nodes: d.nodes.map((n) => ({ ...n, selected: ids.includes(n.id) })),
        edges: d.edges.map((e) => ({ ...e, selected: ids.includes(e.id) })),
      }));

    const insert = (nodes: ERNode[], edges: ERLink[] = []) =>
      commit((d) => ({
        ...d,
        nodes: [...d.nodes.map((n) => ({ ...n, selected: false })), ...nodes.map((n) => ({ ...n, selected: true }))],
        edges: [...d.edges.map((e) => ({ ...e, selected: false })), ...edges],
      }));

    const copy = () => {
      const nodes = latest.current.nodes.filter((n) => n.selected);
      const ids = new Set(nodes.map((n) => n.id));
      clipboard.current = { nodes, edges: latest.current.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
    };

    const paste = () => {
      const { nodes, edges } = clipboard.current;
      if (!nodes.length) return;
      const map = new Map(nodes.map((n) => [n.id, uid()]));
      const moved = nodes.map((n) => ({ ...n, id: map.get(n.id)!, position: { x: n.position.x + 40, y: n.position.y + 40 } }));
      clipboard.current = { nodes: moved, edges: edges.map((e) => ({ ...e, id: uid("e"), source: map.get(e.source)!, target: map.get(e.target)! })) };
      insert(moved, clipboard.current.edges);
    };

    return {
      select, copy, paste,
      duplicate: () => { copy(); paste(); },
      addNode: (type: ERNodeType, position: { x: number; y: number }) => insert([createNode(type, position)]),
      addAttribute: (ownerId: string) => {
        const d = latest.current;
        const owner = d.nodes.find((n) => n.id === ownerId);
        if (!owner) return;
        const count = d.edges.filter((e) => e.source === ownerId || e.target === ownerId).length;
        const angle = -Math.PI / 2 + count * 0.9;
        const node = createNode("attribute", {
          x: owner.position.x + Math.cos(angle) * 180,
          y: owner.position.y + Math.sin(angle) * 130,
        }, { name: `atributo${count + 1}` });
        insert([node], [createLink(ownerId, node.id)]);
      },
      updateNode: (id: string, patch: Partial<ERNodeData>) =>
        commit((d) => ({
          ...d,
          nodes: d.nodes.map((n) => (n.id === id ? withSize({ ...n, data: { ...n.data, ...patch } }) : n)),
        }), `node:${id}:${Object.keys(patch).join()}`),
      updateLink: (id: string, patch: Partial<ERLinkData>) =>
        commit((d) => ({
          ...d,
          edges: d.edges.map((e) => (e.id === id ? { ...e, data: { ...e.data, ...patch } } : e)),
        }), `link:${id}:${Object.keys(patch).join()}`),
      rename: (name: string) => commit((d) => ({ ...d, name }), "name"),
      removeSelected: () =>
        commit((d) => {
          const gone = new Set(d.nodes.filter((n) => n.selected).map((n) => n.id));
          const edges = d.edges.filter((e) => !e.selected && !gone.has(e.source) && !gone.has(e.target));
          if (!gone.size && edges.length === d.edges.length) return d;
          return { ...d, nodes: d.nodes.filter((n) => !gone.has(n.id)), edges };
        }),
      /** Reglas de conexión de la notación Chen. */
      connect: ({ source, target }: Connection) => {
        if (!source || !target || source === target) return;
        commit((d) => {
          const a = d.nodes.find((n) => n.id === source)!, b = d.nodes.find((n) => n.id === target)!;
          const linked = d.edges.filter((e) => (e.source === source && e.target === target) || (e.source === target && e.target === source)).length;
          if (a.type === "entity" && b.type === "entity") {
            const rel = createNode("relationship", { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 });
            return {
              ...d, nodes: [...d.nodes, rel],
              edges: [...d.edges, createLink(a.id, rel.id, { cardinality: "1" }), createLink(b.id, rel.id, { cardinality: "N" })],
            };
          }
          if (a.type === "relationship" && b.type === "relationship") return d;
          if (a.type !== "attribute" && b.type !== "attribute") {
            if (linked >= 2) return d; // dos enlaces = relación recursiva
            return { ...d, edges: [...d.edges, createLink(source, target, { cardinality: linked ? "N" : "1" })] };
          }
          if (linked) return d;
          // el dueño siempre queda como source y cada atributo tiene un único dueño
          const [owner, child] = b.type === "attribute" ? [a, b] : [b, a];
          const owned = d.edges.some((e) => e.target === child.id);
          if (owned) return d;
          return { ...d, edges: [...d.edges, createLink(owner.id, child.id)] };
        });
      },
      onNodesChange: (changes: Parameters<OnNodesChange<ERNode>>[0]) =>
        transient((d) => ({ ...d, nodes: changes.applyTo(d.nodes) })),
      onEdgesChange: (changes: Parameters<OnEdgesChange<ERLink>>[0]) =>
        transient((d) => ({ ...d, edges: changes.applyTo(d.edges) })),
      align: (axis: "x" | "y") =>
        commit((d) => {
          const sel = d.nodes.filter((n) => n.selected);
          if (sel.length < 2) return d;
          const size = axis === "x" ? "width" : "height";
          const c = sel.reduce((s, n) => s + n.position[axis] + (n[size] ?? 0) / 2, 0) / sel.length;
          return { ...d, nodes: d.nodes.map((n) => n.selected ? { ...n, position: { ...n.position, [axis]: c - (n[size] ?? 0) / 2 } } : n) };
        }),
      load: (next: ERDiagram) => commit(() => next),
      checkpoint: () => dispatch({ type: "checkpoint" }),
      undo: () => dispatch({ type: "undo" }),
      redo: () => dispatch({ type: "redo" }),
    };
  }, [commit, transient]);

  return { diagram, canUndo: state.past.length > 0, canRedo: state.future.length > 0, ...actions };
}

export type ERDiagramApi = ReturnType<typeof useERDiagram>;
