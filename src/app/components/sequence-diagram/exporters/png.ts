import type { Diagram } from "../types";
import { exportSvg } from "./svg";

/** Rasteriza el SVG en un canvas. `scale` 2 = imagen nítida en pantallas retina. */
export async function exportPng(d: Diagram, scale = 2): Promise<Blob> {
  const { svg, width, height } = exportSvg(d);
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  const img = new Image();
  img.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("No se pudo renderizar el SVG a imagen."));
    img.src = url;
  });

  // Los navegadores limitan el tamaño del canvas: reducimos la escala si hace falta.
  const maxSide = 16000;
  const k = Math.min(scale, maxSide / width, maxSide / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo generar el PNG."))), "image/png"),
  );
}
