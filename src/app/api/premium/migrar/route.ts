import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import SolicitudPremium from '@/app/models/SolicitudPremium';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';
import { fail, getUser, isAdmin } from '@/features/case-studio/ai/http';
import { emailFilter, planBackfill } from '@/app/lib/premium';

// POST /api/premium/migrar            → SIMULACRO: muestra qué cambiaría, no toca nada.
// POST /api/premium/migrar?aplicar=1  → aplica. Es idempotente (se puede repetir sin efecto).
// Solo admin/superadmin. Se usa una vez para separar las fechas por módulo de suscripciones viejas.
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    if (!isAdmin(user)) return fail('Acceso denegado', 403);
    const aplicar = new URL(req.url).searchParams.get('aplicar') === '1';

    const [subs, sols] = await Promise.all([SuscripcionPremium.find({}).lean(), SolicitudPremium.find({ estado: 'aprobado' }).lean()]);
    const cambios = planBackfill(subs as any[], sols as any[]);
    if (aplicar) {
      for (const c of cambios) {
        await SuscripcionPremium.updateOne(emailFilter(c.email), { $set: { [`periodos.${c.modulo}`]: { desde: c.desde, hasta: c.hasta } } }, { strict: false } as any);
      }
    }
    return NextResponse.json({
      aplicado: aplicar,
      total: cambios.length,
      quedanVencidos: cambios.filter((c) => c.vencido).length,
      cambios,
    });
  } catch (error) {
    console.error('Error en migrar premium:', error);
    return fail('Error en la migración', 500);
  }
}
