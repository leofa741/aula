export interface PlanConfig {
  budgetUsd: number;
  windowDays: number;
  margin: number;
  usdArs: number;
}

export function planFromEnv(env: Record<string, string | undefined>): PlanConfig {
  const n = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return { 
    budgetUsd: n(env.AI_PLAN_BUDGET_USD, 2.5), 
    windowDays: n(env.AI_PLAN_DAYS, 180), 
    margin: n(env.AI_MARGIN, 3), 
    usdArs: n(env.AI_USD_ARS, 1655) 
  };
}

export function planPriceArs(p: PlanConfig): number {
  return Math.ceil((p.budgetUsd * (1 + p.margin) * p.usdArs) / 500) * 500;
}

export const TYPICAL_GENERATION_USD = 0.19;
export const approxGenerations = (remainingUsd: number) => Math.max(0, Math.floor(remainingUsd / TYPICAL_GENERATION_USD));