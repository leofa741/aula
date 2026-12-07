"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ERDiagramEditor, parseJson, toJson } from "../er-editor";
import { showError } from "../er-editor/lib/dialogs";
import type { ERDiagram } from "../er-editor/types";
import { ClassDiagramView } from "./ClassDiagramView";
import { erToClassDiagram } from "./convert";
import { getDiagram, saveDiagram, type SavedClasses, type SavePatch } from "./diagramsApi";
import type { ClassDiagram } from "./types";

type Status = "loading" | "saved" | "saving" | "error";
const LABEL: Record<Status, string> = { loading: "Cargando…", saved: "✔ Guardado", saving: "Guardando…", error: "⚠ Error al guardar (reintentar)" };
const SAVE_DELAY = 1500;

/** Huella del modelo ER: ignora posiciones y selección, así mover nodos no regenera las clases. */
const signature = (d: ERDiagram) =>
  JSON.stringify([
    d.name,
    d.nodes.map((n) => [n.id, n.type, n.data]),
    d.edges.map((e) => [e.id, e.source, e.target, e.data]),
  ]);

interface Props {
  /** Diagrama guardado en el servidor */
  diagramId: string;
  /** Enlace de vuelta a "Mis diagramas" */
  backHref?: string;
}

/** Une el editor ER (sin modificarlo) con el diagrama de clases y guarda todo en el servidor. */
export function ERWorkspace({ diagramId, backHref }: Props) {
  const er = useRef<ERDiagram | null>(null);
  const lastJson = useRef("");
  const loadedClasses = useRef<SavedClasses | null>(null);
  const pending = useRef<SavePatch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [initial, setInitial] = useState<ERDiagram | null>(null);
  const [saved, setSaved] = useState<SavedClasses | null>(null);
  const [view, setView] = useState<"er" | "classes">("er");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<Status>("loading");

  const flush = useCallback(async (keepalive = false) => {
    clearTimeout(timer.current);
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    setStatus("saving");
    try {
      await saveDiagram(diagramId, patch, keepalive);
      setStatus("saved");
    } catch {
      pending.current = { ...patch, ...pending.current }; // se reintenta con el próximo cambio
      setStatus("error");
    }
  }, [diagramId]);

  const queue = useCallback((patch: SavePatch) => {
    pending.current = { ...pending.current, ...patch };
    setStatus("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), SAVE_DELAY);
  }, [flush]);

  // cargar desde el servidor
  useEffect(() => {
    let off = false;
    getDiagram(diagramId)
      .then((d) => {
        if (off) return;
        const diagram = parseJson(JSON.stringify(d.er));
        lastJson.current = toJson(diagram);
        er.current = diagram;
        setInitial(diagram);
        if (d.clases?.diagram) { loadedClasses.current = d.clases; setSaved(d.clases); }
        setReady(true);
        setStatus("saved");
      })
      .catch((e) => {
        if (off) return;
        setStatus("error");
        showError("No se pudo abrir el diagrama", e instanceof Error ? e.message : "Error desconocido");
      });
    return () => { off = true; };
  }, [diagramId]);

  // guardar al cerrar la pestaña o salir de la página
  useEffect(() => {
    const onHide = () => { flush(true); };
    window.addEventListener("pagehide", onHide);
    return () => { window.removeEventListener("pagehide", onHide); flush(true); };
  }, [flush]);

  // cambios en las clases
  useEffect(() => {
    if (saved && saved !== loadedClasses.current) queue({ clases: saved });
  }, [saved, queue]);

  const onErChange = useCallback((d: ERDiagram) => {
    er.current = d;
    setReady(true);
    const json = toJson(d);
    if (json === lastJson.current) return;
    lastJson.current = json;
    queue({ name: d.name, er: JSON.parse(json) });
  }, [queue]);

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
      <nav className="ws-tabs mt-45">
        {backHref && <a className="ws-back" href={backHref}>← Mis diagramas</a>}
        <button className={view === "er" ? "is-active" : ""} onClick={() => setView("er")}>Entidad-Relación</button>
        <button className={view === "classes" ? "is-active" : ""} disabled={!ready} onClick={openClasses}>
          Convertir a diagrama de clases →
        </button>
        <span className="ws-spacer" />
        <button className={`ws-status is-${status}`} onClick={() => status === "error" && flush()}>{LABEL[status]}</button>
      </nav>
      <div className="ws-body">
        {initial ? (
          <ERDiagramEditor key={diagramId} initialDiagram={initial} storageKey={null} onChange={onErChange} />
        ) : (
          <p className="ws-loading">{status === "error" ? "No se pudo cargar el diagrama." : "Cargando diagrama…"}</p>
        )}
        {view === "classes" && saved && (
          <div className="ws-overlay">
            <ClassDiagramView key={saved.sig} diagram={saved.diagram} onChange={update} onRegenerate={generate} />
          </div>
        )}
      </div>
    </div>
  );
}
