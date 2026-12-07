import type { ClassDiagram } from "./types";

export interface DiagramSummary { _id: string; name: string; updatedAt: string }
export interface SavedClasses { sig: string; diagram: ClassDiagram }
export interface DiagramFull extends DiagramSummary { er: unknown; clases: SavedClasses | null }
export interface SavePatch { name?: string; er?: unknown; clases?: SavedClasses | null }

const URL_BASE = "/api/diagramas";

/** Ajusta esta función si guardas el token en otro lugar (cookie, contexto, etc.). */
const getToken = () => {
  try { return localStorage.getItem("token"); } catch { return null; }
};

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message ?? "Error del servidor");
  return body as T;
}

export const listDiagrams = () => call<DiagramSummary[]>(URL_BASE);
export const getDiagram = (id: string) => call<DiagramFull>(`${URL_BASE}?id=${id}`);
export const deleteDiagram = (id: string) => call<{ message: string }>(`${URL_BASE}?id=${id}`, { method: "DELETE" });

export const createDiagram = (name: string) =>
  call<{ _id: string }>(URL_BASE, {
    method: "POST",
    body: JSON.stringify({ name, er: { format: "er-studio", version: 1, name, nodes: [], edges: [] } }),
  });

/** keepalive permite terminar el guardado aunque el usuario cierre la pestaña. */
export const saveDiagram = (id: string, patch: SavePatch, keepalive = false) =>
  call<DiagramSummary>(`${URL_BASE}?id=${id}`, { method: "PUT", body: JSON.stringify(patch), keepalive });
