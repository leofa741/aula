import { useCallback, useEffect, useRef, useState } from 'react';
import type { Connection, EdgeChangeset, NodeChangeset } from '@xyflow/react';
import type { ElementData, ElementKind, RelationData, RelationKind, UcDocument, UcEdge, UcNode } from '../types';
import { createEdge, createNode, uid } from '../model/factory';
import { ownerBoundary } from '../model/geometry';
import { checkConnection } from '../model/rules';
import { fromJson, toJson } from '../export/serialize';
import { useHistory } from './useHistory';

interface Options {
  initialDocument: () => UcDocument;
  storageKey?: string;
  onChange?: (doc: UcDocument) => void;
}

export function useUseCaseDocument({ initialDocument, storageKey, onChange }: Options) {
  const history = useHistory<UcDocument>(initialDocument);
  const { doc, commit, patch, checkpoint, reset } = history;
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Se lee después de montar para no romper la hidratación de Next.js
  useEffect(() => {
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) reset(fromJson(saved));
      } catch {
        /* almacenamiento no disponible o dato dañado */
      }
    }
    setLoaded(true);
  }, [storageKey, reset]);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, toJson(doc));
          setSaveError(false);
        } catch {
          setSaveError(true);
        }
      }
      onChangeRef.current?.(doc);
    }, 400);
    return () => clearTimeout(timer);
  }, [doc, loaded, storageKey]);

  const resizing = useRef(false);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<UcNode>) => {
      // El borrado no pasa por aquí: lo hace removeSelected (deleteKeyCode={null})
      // Un punto de deshacer al empezar a redimensionar
      for (const c of changes) {
        if (c.type !== 'dimensions' || c.resizing === undefined) continue;
        if (c.resizing && !resizing.current) checkpoint();
        resizing.current = c.resizing;
      }
      patch((d) => ({ ...d, nodes: changes.applyTo(d.nodes) }));
    },
    [patch, checkpoint],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<UcEdge>) => {
      patch((d) => ({ ...d, edges: changes.applyTo(d.edges) }));
    },
    [patch],
  );

  const addElement = useCallback(
    (kind: ElementKind, position: { x: number; y: number }) => {
      const node = { ...createNode(kind, position), selected: true };
      commit((d) => ({
        ...d,
        nodes: [...d.nodes.map((n) => ({ ...n, selected: false })), node],
        edges: d.edges.map((e) => ({ ...e, selected: false })),
      }));
    },
    [commit],
  );

  /** Devuelve un mensaje de error si la conexión no es válida. */
  const connect = useCallback(
    (kind: RelationKind, c: Connection): string | null => {
      const source = doc.nodes.find((n) => n.id === c.source);
      const target = doc.nodes.find((n) => n.id === c.target);
      if (!source || !target) return null;
      const finalKind: RelationKind = source.type === 'note' || target.type === 'note' ? 'anchor' : kind;
      const error = checkConnection(finalKind, source, target, doc.edges);
      if (error) return error;
      const edge = { ...createEdge(finalKind, source.id, target.id), sourceHandle: c.sourceHandle, targetHandle: c.targetHandle };
      commit((d) => ({ ...d, edges: [...d.edges, edge] }));
      return null;
    },
    [doc, commit],
  );

  const updateElement = useCallback(
    (id: string, data: Partial<ElementData>) =>
      commit(
        (d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)) }),
        `node:${id}:${Object.keys(data).join()}`,
      ),
    [commit],
  );

  const updateRelation = useCallback(
    (id: string, data: Partial<RelationData>) =>
      commit(
        (d) => ({ ...d, edges: d.edges.map((e) => (e.id === id ? { ...e, data: { ...e.data!, ...data } } : e)) }),
        `edge:${id}:${Object.keys(data).join()}`,
      ),
    [commit],
  );

  const rename = useCallback((name: string) => commit((d) => ({ ...d, name }), 'name'), [commit]);

  const removeSelected = useCallback(() => {
    if (!doc.nodes.some((n) => n.selected) && !doc.edges.some((e) => e.selected)) return;
    commit((d) => {
      const gone = new Set(d.nodes.filter((n) => n.selected).map((n) => n.id));
      return {
        ...d,
        nodes: d.nodes.filter((n) => !n.selected),
        edges: d.edges.filter((e) => !e.selected && !gone.has(e.source) && !gone.has(e.target)),
      };
    });
  }, [doc, commit]);

  const duplicateSelected = useCallback(() => {
    if (!doc.nodes.some((n) => n.selected)) return;
    commit((d) => {
      const ids = new Map<string, string>();
      const copies = d.nodes
        .filter((n) => n.selected)
        .map((n) => {
          const id = uid(n.type!);
          ids.set(n.id, id);
          return { ...structuredClone(n), id, position: { x: n.position.x + 30, y: n.position.y + 30 } };
        });
      const edges = d.edges
        .filter((e) => ids.has(e.source) && ids.has(e.target))
        .map((e) => ({ ...structuredClone(e), id: uid('rel'), source: ids.get(e.source)!, target: ids.get(e.target)! }));
      return {
        ...d,
        nodes: [...d.nodes.map((n) => ({ ...n, selected: false })), ...copies],
        edges: [...d.edges, ...edges],
      };
    });
  }, [doc, commit]);

  const select = useCallback(
    (id: string) =>
      patch((d) => ({
        ...d,
        nodes: d.nodes.map((n) => ({ ...n, selected: n.id === id })),
        edges: d.edges.map((e) => ({ ...e, selected: e.id === id })),
      })),
    [patch],
  );

  // Mover un límite arrastra los elementos que contiene
  const drag = useRef<{ id: string; x: number; y: number; children: Set<string> } | null>(null);

  const onNodeDragStart = useCallback(
    (_: unknown, node: UcNode) => {
      checkpoint();
      drag.current =
        node.type === 'boundary'
          ? {
              id: node.id,
              ...node.position,
              children: new Set(
                doc.nodes.filter((n) => !n.selected && ownerBoundary(n, doc.nodes)?.id === node.id).map((n) => n.id),
              ),
            }
          : null;
    },
    [doc, checkpoint],
  );

  const onNodeDrag = useCallback(
    (_: unknown, node: UcNode) => {
      const state = drag.current;
      if (!state || state.id !== node.id) return;
      const dx = node.position.x - state.x;
      const dy = node.position.y - state.y;
      drag.current = { ...state, ...node.position };
      patch((d) => ({
        ...d,
        nodes: d.nodes.map((n) =>
          state.children.has(n.id) ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } } : n,
        ),
      }));
    },
    [patch],
  );

  return {
    ...history,
    saveError,
    onNodesChange, onEdgesChange, onNodeDragStart, onNodeDrag,
    addElement, connect, updateElement, updateRelation, rename,
    removeSelected, duplicateSelected, select,
  };
}

export type UseCaseDocumentApi = ReturnType<typeof useUseCaseDocument>;