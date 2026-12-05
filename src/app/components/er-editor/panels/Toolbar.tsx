"use client";
import { useRef } from "react";
import Swal from "sweetalert2";
import type { ERDiagramApi } from "../hooks/useERDiagram";
import { downloadPng, downloadText, parseJson, toJson, toSvg } from "../lib/export";
import { toIdentifier } from "../lib/relational";

interface Props { api: ERDiagramApi; grid: boolean; onToggleGrid: () => void; onFit: () => void }

export function Toolbar({ api, grid, onToggleGrid, onFit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { diagram } = api;
  const file = toIdentifier(diagram.name);

  // 🆕 Función para crear un nuevo diagrama con SweetAlert2
  const handleNewDiagram = async () => {
    const result = await Swal.fire({
      title: '¿Crear un diagrama vacío?',
      text: 'Se descartará el diagrama actual.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, crear',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      background: '#0f172a',
      color: '#f1f5f9',
    });

    if (result.isConfirmed) {
      api.load({ name: "Nuevo diagrama", nodes: [], edges: [] });
    }
  };

  // 🆕 Función para importar archivo con SweetAlert2 (reemplaza el alert nativo)
  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      api.load(parseJson(await f.text()));
      setTimeout(onFit, 50);
    } catch (e) {
      await Swal.fire({
        icon: 'error',
        title: 'Error al importar',
        text: e instanceof Error ? e.message : "No se pudo importar el archivo.",
        background: '#0f172a',
        color: '#f1f5f9',
        confirmButtonColor: '#ef4444',
      });
    }
  };

  return (
    <header className="er-toolbar">
      <strong>ER Studio</strong>
      <button onClick={handleNewDiagram}>Nuevo</button>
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