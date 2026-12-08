import { useCallback, useRef, useState } from 'react';

interface History<T> { past: T[]; present: T; future: T[] }

const LIMIT = 100;

export function useHistory<T>(initial: () => T) {
  const [state, setState] = useState<History<T>>(() => ({ past: [], present: initial(), future: [] }));
  const lastKey = useRef<string | null>(null);

  /** Guarda un punto de deshacer. Con la misma `key` seguida, agrupa los cambios. */
  const commit = useCallback((update: (doc: T) => T, key?: string) => {
    const merge = key !== undefined && key === lastKey.current;
    lastKey.current = key ?? null;
    setState((s) => ({
      past: merge ? s.past : [...s.past.slice(-LIMIT), s.present],
      present: update(s.present),
      future: [],
    }));
  }, []);

  /** Cambia el documento sin crear historial (selección, arrastre). */
  const patch = useCallback((update: (doc: T) => T) => {
    setState((s) => ({ ...s, present: update(s.present) }));
  }, []);

  const checkpoint = useCallback(() => commit((d) => d), [commit]);

  const undo = useCallback(() => {
    lastKey.current = null;
    setState((s) =>
      s.past.length
        ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] }
        : s,
    );
  }, []);

  const redo = useCallback(() => {
    lastKey.current = null;
    setState((s) =>
      s.future.length
        ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) }
        : s,
    );
  }, []);

  const reset = useCallback((doc: T) => {
    lastKey.current = null;
    setState({ past: [], present: doc, future: [] });
  }, []);

  return {
    doc: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    commit, patch, checkpoint, undo, redo, reset,
  };
}
