import type { NextRequest } from 'next/server';
import { getModuleAccess } from '@/app/lib/premium';
import mongoose from 'mongoose';
import NotebookUsage from '@/app/models/NotebookUsage';
import { fail, type SessionUser } from './http';
import { MIN_REMAINING_USD, approxGenerations, planFromEnv, planPriceArs, type Usage, costUsd } from './pricing';

/** Id del módulo premium (el mismo que usan /api/premium/check y /api/solicitudes). */
export const MODULE_ID = 'cuadernos-ia';
const STAFF = ['admin', 'superadmin', 'profesor'];

export interface Allowance {
  /** Tiene el módulo activo (suscripción aprobada) o es staff */
  hasAccess: boolean;
  staff: boolean;
  budgetUsd: number;
  spentUsd: number;
  remainingUsd: number;
  windowDays: number;
}

export async function getAllowance(req: NextRequest, user: SessionUser): Promise<Allowance> {
  const plan = planFromEnv(process.env);
  const staff = STAFF.includes(user.role);
  const budgetUsd = staff ? Number(process.env.AI_STAFF_BUDGET_USD) || 10 : plan.budgetUsd;
  const acc = staff ? null : await getModuleAccess(user.email, MODULE_ID);
  const hasAccess = staff || !!acc?.tieneAcceso;
  // El cupo se cuenta desde la última activación del módulo (así renovar da cupo nuevo); si no hay fecha, ventana móvil.
  const rolling = new Date(Date.now() - plan.windowDays * 86_400_000);
  const since = acc?.desde && acc.desde > rolling ? acc.desde : rolling;
  const agg = await NotebookUsage.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(user.id), createdAt: { $gte: since } } },
    { $group: { _id: null, total: { $sum: '$costUsd' } } },
  ]);
  const spentUsd = agg[0]?.total ?? 0;
  return { hasAccess, staff, budgetUsd, spentUsd, remainingUsd: Math.max(0, budgetUsd - spentUsd), windowDays: plan.windowDays };
}

/** Devuelve una respuesta 402 si no puede usar la IA para esta operación; null si puede. */
export function guard(a: Allowance, kind: keyof typeof MIN_REMAINING_USD | 'access') {
  if (!a.hasAccess) return fail('Este módulo requiere activación. Actívalo para usar los cuadernos con IA.', 402, { reason: 'no_access' });
  if (kind !== 'access' && a.remainingUsd < MIN_REMAINING_USD[kind]) {
    return fail('Agotaste el cupo de IA de tu plan. Contacta al docente para ampliarlo.', 402, { reason: 'budget' });
  }
  return null;
}

/** Datos para la pantalla (sin exponer costos internos). */
export function publicAllowance(a: Allowance) {
  const plan = planFromEnv(process.env);
  return {
    hasAccess: a.hasAccess,
    staff: a.staff,
    usedPct: a.budgetUsd > 0 ? Math.min(100, Math.round((a.spentUsd / a.budgetUsd) * 100)) : 100,
    remainingGenerations: approxGenerations(a.remainingUsd),
    windowDays: a.windowDays,
    priceArs: planPriceArs(plan),
    moduleId: MODULE_ID,
  };
}

/** Acumula el consumo real de una operación y lo guarda al terminar (aunque falle después de gastar tokens). */
export function createMeter(userId: string, notebookId: string | null, kind: 'analysis' | 'er' | 'ask' | 'pdf') {
  const usages: Usage[] = [];
  return {
    onUsage: (u: Usage) => { usages.push(u); },
    async flush() {
      if (!usages.length) return;
      try {
        await NotebookUsage.insertMany(usages.map((u) => ({
          owner: userId, notebook: notebookId, kind, model: u.model, inputTokens: u.input, outputTokens: u.output,
          cacheReadTokens: u.cacheRead, cacheWriteTokens: u.cacheWrite, costUsd: costUsd(u),
        })));
      } catch (e) {
        console.error('No se pudo registrar el uso de IA:', e);
      }
    },
  };
}
