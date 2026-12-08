import { useEffect, useRef, useState } from 'react';
import type { UcDocument } from '../types';
import { fromJson, toJson } from '../export/serialize';
import { useHistory } from './useHistory';
import { useUseCaseActions, type UseCaseApi } from './useUseCaseActions';

interface Options {
  initialDocument: () => UcDocument;
  storageKey?: string;
  onChange?: (doc: UcDocument) => void;
}

/** Editor independiente: historial propio y autoguardado en localStorage. */
export function useUseCaseDocument({ initialDocument, storageKey, onChange }: Options): UseCaseApi {
  const history = useHistory<UcDocument>(initialDocument);
  const { doc, reset } = history;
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

  const actions = useUseCaseActions(history);
  return { ...actions, saveError };
}
