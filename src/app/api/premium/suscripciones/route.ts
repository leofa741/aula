import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';
import { fail, getUser } from '@/features/case-studio/ai/http';
import { APPROVER_ROLES, detalleModulos } from '@/app/lib/premium';

// Panel staff: igual que antes (activa, diasRestantes, estado) pero con el detalle por módulo.
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    if (!APPROVER_ROLES.includes(user.role)) return fail('Acceso denegado', 403);

    const subs = await SuscripcionPremium.find({}).lean();
    const out = subs.map((s: any) => {
      const detalle = detalleModulos(s);
      const activos = detalle.filter((d) => d.activo);
      const maxHasta = Math.max(0, ...detalle.map((d) => d.hasta?.getTime() ?? 0));
      const minActivo = activos.length ? Math.min(...activos.map((d) => d.diasRestantes)) : 0;
      return {
        ...s,
        activa: activos.length > 0,
        fechaVencimiento: maxHasta ? new Date(maxHasta) : s.fechaVencimiento,
        diasRestantes: activos.length ? minActivo : Math.ceil((maxHasta - Date.now()) / 86_400_000),
        estado: !activos.length ? 'vencida' : minActivo <= 30 ? 'por_vencer' : 'activa',
        detalle,
      };
    });
    // Lo que vence antes, primero.
    out.sort((a: any, b: any) => a.diasRestantes - b.diasRestantes);
    return NextResponse.json(out);
  } catch (error) {
    console.error('Error en GET suscripciones:', error);
    return fail('Error al obtener las suscripciones', 500);
  }
}
