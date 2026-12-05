"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EXPORT_FORMATS,
  downloadBlob,
  exportBlob,
  exportFilename,
  exportSvg,
  exportText,
  type ExportFormat,
} from "./exporters";
import type { Diagram } from "./types";

/** Diálogo de exportación: vista previa de cada formato, copiar y descargar. */
export function ExportDialog({ diagram, onClose }: { diagram: Diagram; onClose: () => void }) {
  const [format, setFormat] = useState<ExportFormat>("svg");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const meta = EXPORT_FORMATS.find((f) => f.id === format)!;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const text = useMemo(() => (format === "png" ? "" : exportText(format, diagram)), [format, diagram]);
  const svgUrl = useMemo(
    () => (format === "svg" || format === "png" ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(exportSvg(diagram).svg) : ""),
    [format, diagram],
  );

  const flash = (m: string) => {
    setNote(m);
    setTimeout(() => setNote(null), 2200);
  };

  const download = async () => {
    setBusy(true);
    try {
      downloadBlob(await exportBlob(format, diagram), exportFilename(diagram, format));
    } catch (e) {
      flash(e instanceof Error ? e.message : "No se pudo exportar.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      flash("Copiado al portapapeles");
    } catch {
      flash("No se pudo copiar: selecciona el texto manualmente.");
    }
  };

  return (
    <div className="sdx-modal" role="dialog" aria-modal="true" aria-label="Exportar diagrama" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sdx-dialog">
        <header>
          <h2>Exportar diagrama</h2>
          <button className="sdx-btn icon" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <div className="sdx-dialog-body">
          <nav className="sdx-formats" aria-label="Formato">
            {EXPORT_FORMATS.map((f) => (
              <button key={f.id} className={f.id === format ? "on" : ""} onClick={() => setFormat(f.id)}>
                <b>{f.label}</b>
                <small>.{f.ext}</small>
              </button>
            ))}
          </nav>

          <div className="sdx-preview">
            <p className="sdx-hint">{meta.hint}</p>
            {(format === "svg" || format === "png") && (
              <div className="sdx-preview-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={svgUrl} alt="Vista previa del diagrama" />
              </div>
            )}
            {format !== "png" && format !== "svg" && <textarea readOnly value={text} spellCheck={false} onFocus={(e) => e.currentTarget.select()} />}
            {format === "svg" && <p className="sdx-hint">Se exporta con el marco UML «sd {diagram.title}».</p>}

            <div className="sdx-row end">
              {note && <span className="sdx-note-msg">{note}</span>}
              {meta.text && format !== "svg" && (
                <button className="sdx-btn" onClick={copy}>
                  Copiar
                </button>
              )}
              <button className="sdx-btn primary" onClick={download} disabled={busy}>
                {busy ? "Generando…" : `Descargar ${exportFilename(diagram, format)}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
