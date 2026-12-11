/**
 * Precios de la API de Claude (USD por millón de tokens) y cálculo del precio al alumno.
 * Fuente: https://platform.claude.com/docs/en/about-claude/pricing  (revisa y actualiza si cambian).
 * Sin dependencias de servidor: se usa también en el cliente.
 */
export interface ModelPrice { input: number; output: number; cacheRead: number; cacheWrite: number }

const PRICES: Record<string, ModelPrice> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 }, // prompts hasta 100k tokens
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  'claude-sonnet-4-5': { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
};
/** Modelo desconocido: se asume el más caro para no subestimar el gasto. */
const FALLBACK: ModelPrice = { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 };

export interface Usage { model: string; input: number; output: number; cacheRead: number; cacheWrite: number }

export function priceOf(model: string): ModelPrice {
  const key = Object.keys(PRICES).filter((k) => model.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return key ? PRICES[key] : FALLBACK;
}

/** Costo real en USD de una llamada. */
export function costUsd(u: Usage): number {
  const p = priceOf(u.model);
  return (u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * p.cacheWrite) / 1_000_000;
}

/** Costo típico de una generación completa (análisis + modelo de datos) con Sonnet 5.5 y fuentes medianas. Recalibra con el uso real. */
export const TYPICAL_GENERATION_USD = 0.19;

/** Saldo mínimo para permitir cada tipo de operación (acota cuánto se puede pasar de la cuota). */
export const MIN_REMAINING_USD = { analysis: 0.15, er: 0.06, ask: 0.01, pdf: 0.02 } as const;

export interface PlanConfig {
  /** Gasto de API incluido en el plan (USD) */
  budgetUsd: number;
  /** Duración del plan en días (ventana móvil de consumo) */
  windowDays: number;
  /** Ganancia sobre el costo: 1 = +100% (precio = 2 × costo) */
  margin: number;
  /** Cotización ARS por USD con la que se calcula el precio */
  usdArs: number;
}

export function planFromEnv(env: Record<string, string | undefined>): PlanConfig {
  const n = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return { budgetUsd: n(env.AI_PLAN_BUDGET_USD, 2.5), windowDays: n(" ", 180), margin: n(" ", 5), usdArs: n(" ", 1655) };
}

/** Precio al alumno en ARS = presupuesto × (1 + ganancia) × cotización, redondeado hacia arriba a $500. */
export function planPriceArs(p: PlanConfig): number {
  return Math.ceil((p.budgetUsd * (1 + p.margin) * p.usdArs) / 500) * 500;
}

export const approxGenerations = (remainingUsd: number) => Math.max(0, Math.floor(remainingUsd / TYPICAL_GENERATION_USD));
