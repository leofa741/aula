import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';
import { fail, getUser } from '@/features/case-studio/ai/http';
import { detalleModulos, emailFilter } from '@/app/lib/premium';

// Mantiene los campos de siempre (activa, modulos, fechaInicio, fechaVencimiento, diasRestantes) y agrega `detalle` con las fechas de cada módulo.
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const sub: any = user.email ? await SuscripcionPremium.findOne(emailFilter(user.email)).lean() : null;
    const detalle = detalleModulos(sub);
    if (!sub || !detalle.length) return NextResponse.json({ activa: false, modulos: [], detalle: [], mensaje: 'No tenés suscripciones activas' });

    const activos = detalle.filter((d) => d.activo);
    const ref = activos.length ? activos : detalle;
    const hastas = ref.map((d) => d.hasta?.getTime() ?? 0);
    const desdes = ref.map((d) => d.desde?.getTime()).filter((x): x is number => !!x);
    const maxHasta = new Date(Math.max(...hastas));
    return NextResponse.json({
      activa: activos.length > 0,
      modulos: detalle.map((d) => d.modulo),
      fechaInicio: desdes.length ? new Date(Math.min(...desdes)) : null,
      fechaVencimiento: maxHasta,
      diasRestantes: Math.ceil((maxHasta.getTime() - Date.now()) / 86_400_000),
      detalle,
      mensaje: activos.length ? `Tenés ${activos.length} módulo(s) activo(s)` : 'Tu suscripción ha vencido',
    });
  } catch (error) {
    console.error('Error en GET mi-suscripcion:', error);
    return fail('Error al obtener la suscripción', 500);
  }
}
