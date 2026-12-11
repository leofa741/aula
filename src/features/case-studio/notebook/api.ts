import { ApiError, request } from '../persistence/api';
import type { GenerationSettings, NotebookSource } from '../ai/types';

const BASE = '/api/cuadernos';

export interface NotebookListItem { _id: string; name: string; updatedAt: string; sources: number; projects: number }
export interface NotebookRecord {
  _id: string;
  name: string;
  sources: NotebookSource[];
  settings: GenerationSettings;
  projectIds: string[];
  updatedAt: string;
}
export interface PlanInfo {
  hasAccess: boolean;
  staff: boolean;
  /** % del cupo de IA consumido en la ventana del plan */
  usedPct: number;
  /** Generaciones completas aproximadas que aún alcanzan */
  remainingGenerations: number;
  windowDays: number;
  priceArs: number;
  moduleId: string;
}
export interface GenerateStats { actors: number; useCases: number; requirements: number; classes: number; sequences: number }

async function upload(file: File): Promise<{ name: string; text: string; chars: number; truncated: boolean }> {
  const form = new FormData();
  form.append('file', file);
  let res: Response;
  try {
    res = await fetch(`${BASE}/fuentes`, { method: 'POST', body: form });
  } catch {
    throw new ApiError('Sin conexión con el servidor', 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body?.message ?? `Error ${res.status}`, res.status, body);
  return body;
}

export const notebooksApi = {
  usage: () => request<PlanInfo>(`${BASE}/uso`),
  list: () => request<NotebookListItem[]>(BASE),
  get: (id: string) => request<NotebookRecord>(`${BASE}?id=${encodeURIComponent(id)}`),
  create: (name: string) => request<{ _id: string; name: string }>(BASE, { method: 'POST', body: JSON.stringify({ name }) }),
  save: (id: string, body: { name?: string; sources?: NotebookSource[]; settings?: GenerationSettings }) =>
    request<{ name: string; updatedAt: string }>(`${BASE}?id=${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => request<{ message: string }>(`${BASE}?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  upload,
  analyze: (id: string) => request<{ projectId: string; stats: GenerateStats }>(`${BASE}/generar`, { method: 'POST', body: JSON.stringify({ id, stage: 'analysis' }) }),
  dataModel: (id: string, projectId: string) =>
    request<{ projectId: string; entities: number; relationships: number; classes: number }>(`${BASE}/generar`, { method: 'POST', body: JSON.stringify({ id, stage: 'er', projectId }) }),
  ask: (id: string, question: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    request<{ answer: string }>(`${BASE}/preguntar`, { method: 'POST', body: JSON.stringify({ id, question, history }) }),
};
