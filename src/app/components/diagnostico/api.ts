// Pequeño wrapper de fetch: lanza Error con el mensaje del servidor si algo falla.
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Error de conexión');
  return data as T;
}

export const fmtDate = (d?: string) =>
  d
    ? new Date(d).toLocaleDateString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '';
