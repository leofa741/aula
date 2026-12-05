"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ERDiagramEditor } from "../er-editor";
import type { ERDiagram } from "../er-editor/types";
import { ClassDiagramView } from "./ClassDiagramView";
import { erToClassDiagram } from "./convert";
import type { ClassDiagram } from "./types";

/** Une el editor ER (sin modificarlo) con el diagrama de clases. */
export function ERWorkspace({ storageKey = "er-studio" }: { storageKey?: string }) {
  const er = useRef<ERDiagram | null>(null);
  const [classes, setClasses] = useState<ClassDiagram | null>(null);
  const [view, setView] = useState<"er" | "classes">("er");
  const [ready, setReady] = useState(false);
  const key = `${storageKey}:clases`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) setClasses(JSON.parse(saved));
    } catch { /* sin almacenamiento */ }
  }, [key]);

  useEffect(() => {
    try { if (classes) localStorage.setItem(key, JSON.stringify(classes)); } catch { /* sin espacio */ }
  }, [classes, key]);

  const onErChange = useCallback((d: ERDiagram) => { er.current = d; setReady(true); }, []);
  const generate = () => { if (er.current) setClasses(erToClassDiagram(er.current)); };
  const update = useCallback((fn: (d: ClassDiagram) => ClassDiagram) => setClasses((d) => (d ? fn(d) : d)), []);

  return (
    <div className="ws">
      <nav className="ws-tabs">
        <button className={view === "er" ? "is-active" : ""} onClick={() => setView("er")}>Entidad-Relación</button>
        <button
          className={view === "classes" ? "is-active" : ""}
          disabled={!ready}
          onClick={() => { if (!classes) generate(); setView("classes"); }}
        >
          Convertir a diagrama de clases →
        </button>
      </nav>
      <div className="ws-body">
        <ERDiagramEditor storageKey={storageKey} onChange={onErChange} />
        {view === "classes" && classes && (
          <div className="ws-overlay">
            <ClassDiagramView diagram={classes} onChange={update} onRegenerate={generate} />
          </div>
        )}
      </div>
    </div>
  );
}
