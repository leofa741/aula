"use client";
import { useRef } from "react";
import type { ERDiagramApi } from "../hooks/useERDiagram";
import { downloadPng, downloadText, parseJson, toJson, toSvg } from "../lib/export";
import { toIdentifier } from "../lib/relational";
import { askConfirm, askTextarea, showError, showInfo } from "../lib/dialogs";
import { sqlToDiagram } from "../lib/importSql";

interface Props { api: ERDiagramApi; grid: boolean; onToggleGrid: () => void; onFit: () => void }

export function Toolbar({ api, grid, onToggleGrid, onFit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { diagram } = api;
  const file = toIdentifier(diagram.name);

  /** Convierte un script SQL (DDL) en diagrama y lo carga. Se puede deshacer con Ctrl+Z. */
  const importSql = async (text: string, name: string) => {
    try {
      const { diagram: imported, warnings, stats } = sqlToDiagram(text, name);
      if (api.diagram.nodes.length &&
        !(await askConfirm("¿Reemplazar el diagrama actual?", "Se cargará el diagrama del SQL. Puedes volver atrás con Deshacer (Ctrl+Z).", "Sí, importar"))) return;
      api.load(imported);
      setTimeout(onFit, 50);
      await showInfo("Importación lista", `${stats.entities} entidades y ${stats.relationships} relaciones.`, warnings);
    } catch (e) {
      showError("No se pudo importar el SQL", e instanceof Error ? e.message : "Script no reconocido.");
    }
  };

  const importFile = async (f?: File) => {
    if (!f) return;
    const text = await f.text();
    if (/\.(sql|ddl)$/i.test(f.name) || !text.trimStart().startsWith("{")) return importSql(text, f.name.replace(/\.[^.]+$/, ""));
    try {
      api.load(parseJson(text));
      setTimeout(onFit, 50);
    } catch (e) {
      showError(
        "Formato no reconocido",
        `${e instanceof Error ? e.message : ""} Si viene de otro programa, expórtalo como SQL (DDL) y ábrelo o pégalo aquí.`.trim(),
      );
    }
  };

  const pasteSql = async () => {
    const text = await askTextarea("Importar desde SQL", "Pega aquí el script con los CREATE TABLE (PostgreSQL, MySQL, SQL Server o SQLite)", "CREATE TABLE cliente (\n  id INT PRIMARY KEY,\n  nombre VARCHAR(100) NOT NULL\n);");
    if (text) await importSql(text, diagram.name === "Nuevo diagrama" ? "Importado" : diagram.name);
  };

  const createNew = async () => {
    if (await askConfirm("¿Crear un diagrama vacío?", "Se reemplazará el diagrama actual.", "Sí, crear"))
      api.load({ name: "Nuevo diagrama", nodes: [], edges: [] });
  };

  return (
    <header className="er-toolbar">
      <strong>ER Studio</strong>
      <button onClick={createNew}>Nuevo</button>
      <button onClick={() => input.current?.click()} title="Abre un diagrama .json o un script .sql">Abrir</button>
      <button onClick={pasteSql}>Pegar SQL</button>
      <input ref={input} type="file" accept=".json,.sql,.ddl,.txt" hidden onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} />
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
