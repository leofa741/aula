"use client";

import { useCallback, useRef, useState } from "react";
import type { Diagram } from "./types";

interface HistoryState {
  present: Diagram;
  past: Diagram[];
  future: Diagram[];
}

/**
 * Estado del diagrama con deshacer/rehacer.
 * `commit(fn, key)`: si se llama repetidamente con la misma `key` en menos de
 * 700 ms (p. ej. al teclear), los cambios se funden en un solo paso del historial.
 */
export function useDiagramHistory(initial: Diagram, limit = 100) {
  const [state, setState] = useState<HistoryState>({ present: initial, past: [], future: [] });
  const ref = useRef(state);
  const last = useRef<{ key: string; t: number } | null>(null);

  const set = useCallback((next: HistoryState) => {
    ref.current = next;
    setState(next);
  }, []);

  const commit = useCallback(
    (fn: (d: Diagram) => Diagram, key?: string) => {
      const cur = ref.current;
      const next = fn(cur.present);
      if (next === cur.present) return;
      const now = Date.now();
      const merge = !!key && last.current?.key === key && now - last.current.t < 700;
      last.current = key ? { key, t: now } : null;
      set({
        present: next,
        past: merge ? cur.past : [...cur.past, cur.present].slice(-limit),
        future: [],
      });
    },
    [limit, set],
  );

  const undo = useCallback(() => {
    const cur = ref.current;
    if (!cur.past.length) return;
    last.current = null;
    set({
      present: cur.past[cur.past.length - 1],
      past: cur.past.slice(0, -1),
      future: [cur.present, ...cur.future],
    });
  }, [set]);

  const redo = useCallback(() => {
    const cur = ref.current;
    if (!cur.future.length) return;
    last.current = null;
    set({
      present: cur.future[0],
      past: [...cur.past, cur.present],
      future: cur.future.slice(1),
    });
  }, [set]);

  /** Sustituye el diagrama y vacía el historial (importar, nuevo, cargar). */
  const reset = useCallback(
    (d: Diagram) => {
      last.current = null;
      set({ present: d, past: [], future: [] });
    },
    [set],
  );

  return {
    diagram: state.present,
    commit,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
