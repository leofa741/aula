const BASE = '/api/casos-de-uso';

export class ApiError extends Error {
  constructor(message: string, public status: number, public payload?: any) {
    super(message);
  }
}

export interface ProjectSummary { useCases: number; requirements: number; classes: number; sequences: number; entities?: number }
export interface ProjectListItem { _id: string; name: string; createdAt: string; updatedAt: string; summary: ProjectSummary | null }
export interface ProjectRecord { _id: string; name: string; data: unknown; createdAt: string; updatedAt: string }

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  } catch {
    throw new ApiError('Sin conexión con el servidor', 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body?.message ?? `Error ${res.status}`, res.status, body);
  return body as T;
}

export const projectsApi = {
  list: () => request<ProjectListItem[]>(BASE),
  get: (id: string) => request<ProjectRecord>(`${BASE}?id=${encodeURIComponent(id)}`),
  create: (name: string, data: unknown) =>
    request<{ _id: string; name: string; updatedAt: string }>(BASE, { method: 'POST', body: JSON.stringify({ name, data }) }),
  save: (id: string, body: { name: string; data: unknown; baseUpdatedAt?: string }) =>
    request<{ name: string; updatedAt: string }>(`${BASE}?id=${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => request<{ message: string }>(`${BASE}?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
