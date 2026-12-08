import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';

async function getUser(_req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const u: any = session?.user;
    if (!u?.id) return null;
    return { 
      id: String(u.id), 
      role: String(u.role ?? ''),
      email: String(u.email ?? ''),
    };
  } catch {
    return null;
  }
}

const fail = (message: string, status: number) => NextResponse.json({ message }, { status });

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const suscripcion = await SuscripcionPremium.findOne({ email: user.email });

    if (!suscripcion) {
      return NextResponse.json({ 
        activa: false, 
        modulos: [],
        mensaje: 'No tenés suscripciones activas' 
      });
    }

    const ahora = new Date();
    const vencimiento = new Date(suscripcion.fechaVencimiento);
    const estaActiva = suscripcion.activa && ahora < vencimiento;
    const diasRestantes = Math.ceil((vencimiento.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24));

    return NextResponse.json({
      activa: estaActiva,
      modulos: suscripcion.modulos,
      fechaInicio: suscripcion.fechaInicio,
      fechaVencimiento: suscripcion.fechaVencimiento,
      diasRestantes,
      mensaje: estaActiva 
        ? `Tu suscripción vence en ${diasRestantes} días` 
        : 'Tu suscripción ha vencido',
    });
  } catch (error) {
    console.error('Error en GET mi-suscripcion:', error);
    return fail('Error al obtener la suscripción', 500);
  }
}