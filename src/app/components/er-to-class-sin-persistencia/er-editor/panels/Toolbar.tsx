"use client";
import { useRef } from "react";

import { downloadPng, downloadText, parseJson, toJson, toSvg } from "@/app/components/er-editor-sin-persistencia/lib/export";

import { askConfirm, showError } from "../lib/dialogs";
import { ERDiagramApi } from "@/app/components/er-editor-sin-persistencia/hooks/useERDiagram";
import { toIdentifier } from "@/app/components/er-editor-sin-persistencia/lib/relational";

interface Props { api: ERDiagramApi; grid: boolean; onToggleGrid: () => void; onFit: () => void }

export function Toolbar({ api, grid, onToggleGrid, onFit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { diagram } = api;
  const file = toIdentifier(diagram.name);

  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      api.load(parseJson(await f.text()));
      setTimeout(onFit, 50);
    } catch (e) {
      showError("No se pudo abrir", e instanceof Error ? e.message : "No se pudo importar el archivo.");
    }
  };

  const createNew = async () => {
    if (await askConfirm("¿Crear un diagrama vacío?", "Se reemplazará el diagrama actual.", "Sí, crear"))
      api.load({ name: "Nuevo diagrama", nodes: [], edges: [] });
  };

  return (
    <header className="er-toolbar">
      <strong>ER Studio</strong>
      <button onClick={createNew}>Nuevo</button>
      <button onClick={() => input.current?.click()}>Abrir</button>
      <input ref={input} type="file" accept=".json" hidden onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} />
      <i />
      <button onClick={api.undo} disabled={!api.canUndo} title="Ctrl+Z">↶ Deshacer</button>
      <button onClick={api.redo} disabled={!api.canRedo} title="Ctrl+Y">↷ Rehacer</button>
      <button onClick={api.duplicate} title="Ctrl+D">Duplicar</button>
      <button onClick={api.removeSelected} title="Supr">Eliminar</button>
      <i />
      <button onClick={() => api.align("x")} title="Alinear seleccionados en columna">Alinear ⇅</button>
      <button onClick={() => api.align("y")} title="Alinear seleccionados en fila">Alinear ⇆</button>
      <button onClick={onToggleGrid} aria-pressed={grid}>Cuadrícula</button>
      <button onClick={onFit}>Ajustar vista</button>
      <span className="er-spacer" />
      <span>Exportar:</span>
      <button onClick={() => downloadPng(diagram, `${file}.png`)}>PNG</button>
      <button onClick={() => downloadText(`${file}.svg`, toSvg(diagram).svg, "image/svg+xml")}>SVG</button>
      <button onClick={() => downloadText(`${file}.er.json`, toJson(diagram), "application/json")}>JSON</button>
    </header>
  );
}
