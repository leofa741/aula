// components/editor-flujo/payment.ts
// Funciones del navegador para consultar / iniciar el pago.
// La verificación real del pago tiene que hacerla el SERVIDOR (rutas /api/flujo-pago/...).

export const DEMO_KEY = 'flujo-demo-pagado';
export const PENDING_KEY = 'flujo-diagrama-pendiente';

// El "pago simulado" solo existe mientras desarrollás (npm run dev). En producción no se muestra ni se acepta.
export const canSimulate = process.env.NODE_ENV !== 'production';

/** ¿Este usuario ya pagó? Se lo pregunta al servidor. */
export async function hasPaid(): Promise<boolean> {
  if (canSimulate && typeof window !== 'undefined' && sessionStorage.getItem(DEMO_KEY) === '1') return true;
  try {
    const r = await fetch('/api/flujo-pago/estado', { cache: 'no-store' });
    if (!r.ok) return false;
    const d = await r.json();
    return d.paid === true;
  } catch {
    return false;
  }
}

/** Pide al servidor crear el cobro y lleva al alumno a la página de pago. */
export async function startCheckout(): Promise<void> {
  const r = await fetch('/api/flujo-pago/crear', { method: 'POST' });
  if (r.status === 404) throw new Error('La pasarela de pago todavía no está configurada.');
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) throw new Error(d.error || 'No se pudo iniciar el pago.');
  window.location.href = d.url;
}
