"use client";

import { useRef } from "react";
import type { Diagnostic } from "./types";

export interface TopBarProps {
  title: string;
  readOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  diagnostics: Diagnostic[];
  onUndo: () => void;
  onRedo: () => void;
  onFit: () => void;
  onNew: () => void;
  onSample: () => void;
  onImportFile: (text: string) => void;
  onExport: () => void;
  onShowDiagnostics: () => void;
}

export function TopBar(p: TopBarProps) {
  const file = useRef<HTMLInputElement>(null);
  const errors = p.diagnostics.filter((d) => d.level === "error").length;
  const warnings = p.diagnostics.length - errors;

  return (
    <header className="sdx-top">
      <div className="sdx-brand">
        <span className="sdx-badge">sd</span>
        <strong title={p.title}>{p.title || "Diagrama de secuencia"}</strong>
      </div>

      {!p.readOnly && (
        <div className="sdx-group">
          <button className="sdx-btn icon" onClick={p.onUndo} disabled={!p.canUndo} title="Deshacer (Ctrl+Z)">
            ↶
          </button>
          <button className="sdx-btn icon" onClick={p.onRedo} disabled={!p.canRedo} title="Rehacer (Ctrl+Y)">
            ↷
          </button>
        </div>
      )}

      <div className="sdx-group">
        <button className="sdx-btn" onClick={p.onFit} title="Ajustar a la pantalla">
          Ajustar vista
        </button>
        {!p.readOnly && (
          <>
            <button className="sdx-btn" onClick={p.onNew}>
              Nuevo
            </button>
            <button className="sdx-btn" onClick={p.onSample}>
              Ejemplo
            </button>
            <button className="sdx-btn" onClick={() => file.current?.click()}>
              Importar JSON
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) p.onImportFile(await f.text());
              }}
            />
          </>
        )}
      </div>

      <div className="sdx-spacer" />

      {!p.readOnly && p.diagnostics.length > 0 && (
        <button className={`sdx-pill ${errors ? "err" : "warn"}`} onClick={p.onShowDiagnostics} title="Ver diagnóstico">
          {errors > 0 && `${errors} error${errors > 1 ? "es" : ""}`}
          {errors > 0 && warnings > 0 && " · "}
          {warnings > 0 && `${warnings} aviso${warnings > 1 ? "s" : ""}`}
        </button>
      )}

      <button className="sdx-btn primary" onClick={p.onExport}>
        Exportar
      </button>
    </header>
  );
}
