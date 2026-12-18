// components/editor-flujo/paywall.config.ts
// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DEL COBRO POR DESCARGA DEL DIAGRAMA
//  Solo se cobra el diagrama generado desde el código que sube o pega el alumno.
//  Los ejemplos y los diagramas armados a mano son gratis.
// ─────────────────────────────────────────────────────────────

export const PAYWALL = {
  // false = la descarga es gratis y no aparece ningún modal
  enabled: true,

  // ▶ COLOCÁ ACÁ EL IMPORTE (por ejemplo 1500). Mientras sea null, el modal muestra "Importe a definir".
  amount: null as number | null,

  currency: 'ARS',

  // Texto que ve el alumno como concepto del cobro
  concept: 'Uso y servicio de la herramienta de diagramas de flujo',
};

export function formatPrice(): string {
  if (PAYWALL.amount === null) return 'Importe a definir';
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: PAYWALL.currency }).format(PAYWALL.amount);
}