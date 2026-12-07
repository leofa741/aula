"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ERDiagramEditor } from "../er-editor-sin-persistencia";
import type { ERDiagram } from "../er-editor-sin-persistencia/types";
import { ClassDiagramView } from "./ClassDiagramView";
import { erToClassDiagram } from "./convert";
import type { ClassDiagram } from "./types";


interface Saved { sig: string; diagram: ClassDiagram }

/** Huella del modelo ER: ignora posiciones y selección, así mover nodos no regenera. */
const signature = (d: ERDiagram) =>
  JSON.stringify([
    d.name,
    d.nodes.map((n) => [n.id, n.type, n.data]),
    d.edges.map((e) => [e.id, e.source, e.target, e.data]),
  ]);

/** Une el editor ER (sin modificarlo) con el diagrama de clases. */
export function ERWorkspace({ storageKey = "er-studio" }: { storageKey?: string }) {
  const er = useRef<ERDiagram | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [view, setView] = useState<"er" | "classes">("er");
  const [ready, setReady] = useState(false);
  const key = `${storageKey}:clases`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        // formato anterior (sin huella): se regenera al abrir la pestaña
        setSaved(parsed.diagram ? parsed : { sig: "", diagram: parsed });
      }
    } catch { /* sin almacenamiento */ }
  }, [key]);

  useEffect(() => {
    try { if (saved) localStorage.setItem(key, JSON.stringify(saved)); } catch { /* sin espacio */ }
  }, [saved, key]);

  const onErChange = useCallback((d: ERDiagram) => { er.current = d; setReady(true); }, []);

  const generate = useCallback(() => {
    if (er.current) setSaved({ sig: signature(er.current), diagram: erToClassDiagram(er.current) });
  }, []);

  const update = useCallback(
    (fn: (d: ClassDiagram) => ClassDiagram) => setSaved((s) => (s ? { ...s, diagram: fn(s.diagram) } : s)),
    [],
  );

  const openClasses = () => {
    // si el modelo ER cambió desde la última generación, se carga el nuevo
    if (er.current && (!saved || saved.sig !== signature(er.current))) generate();
    setView("classes");
  };

  return (
    <div className="ws">
      <nav className="ws-tabs">
        <button className={view === "er" ? "is-active" : ""} onClick={() => setView("er")}>Entidad-Relación</button>
        <button className={view === "classes" ? "is-active" : ""} disabled={!ready} onClick={openClasses}>
          Convertir a diagrama de clases →
        </button>
      </nav>
      <div className="ws-body">
        <ERDiagramEditor storageKey={storageKey} onChange={onErChange} />
        {view === "classes" && saved && (
          <div className="ws-overlay">
            <ClassDiagramView key={saved.sig} diagram={saved.diagram} onChange={update} onRegenerate={generate} />
          </div>
        )}
      </div>
    </div>
  );
}
