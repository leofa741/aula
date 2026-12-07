"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { askConfirm, askText, showError } from "../er-editor/lib/dialogs";
import { createDiagram, deleteDiagram, listDiagrams, type DiagramSummary } from "./diagramsApi";
import "./my-diagrams.css";

export function MyDiagrams({ basePath = "/diagrama-er" }: { basePath?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<DiagramSummary[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    listDiagrams().then((l) => { setItems(l); setError(""); }).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const create = async () => {
    const name = await askText("Nuevo diagrama", "Nombre del diagrama");
    if (!name) return;
    try {
      const { _id } = await createDiagram(name);
      router.push(`${basePath}/${_id}`);
    } catch (e) {
      showError("No se pudo crear", e instanceof Error ? e.message : "Error desconocido");
    }
  };

  const remove = async (d: DiagramSummary) => {
    if (!(await askConfirm(`¿Eliminar "${d.name}"?`, "Esta acción no se puede deshacer.", "Sí, eliminar"))) return;
    try {
      await deleteDiagram(d._id);
      setItems((l) => l?.filter((x) => x._id !== d._id) ?? null);
    } catch (e) {
      showError("No se pudo eliminar", e instanceof Error ? e.message : "Error desconocido");
    }
  };

  return (
    <div className="md " >
      <header className="md-header mt-40" style={{ paddingTop: 0 }}>
        <h1
        className="md-title text-2xl font-bold text-gray-800 dark:text-gray-100"
        >Mis diagramas</h1>
        <button onClick={create}>+ Nuevo diagrama</button>
      </header>
      {error && <p className="md-error">{error} <button onClick={load}>Reintentar</button></p>}
      {!error && items === null && <p>Cargando…</p>}
      {items?.length === 0 && <p className="md-empty">Todavía no tienes diagramas. Crea el primero.</p>}
      <ul>
        {items?.map((d) => (
          <li key={d._id}>
            <button className="md-open" onClick={() => router.push(`${basePath}/${d._id}`)}>
              <b>{d.name}</b>
              <small>Modificado {new Date(d.updatedAt).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</small>
            </button>
            <button className="md-del" onClick={() => remove(d)} aria-label={`Eliminar ${d.name}`}>🗑</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
