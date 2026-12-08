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
    if (!['admin', 'superadmin', 'profesor'].includes(user.role)) {
      return fail('Acceso denegado', 403);
    }

    const suscripciones = await SuscripcionPremium.find({})
      .sort({ fechaVencimiento: 1 })
      .lean();

    const ahora = new Date();
    const suscripcionesConEstado = suscripciones.map((s: any) => {
      const vencimiento = new Date(s.fechaVencimiento);
      const activa = s.activa && ahora < vencimiento;
      const diasRestantes = Math.ceil((vencimiento.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24));
      
      return {
        ...s,
        activa,
        diasRestantes,
        estado: activa 
          ? diasRestantes <= 30 ? 'por_vencer' : 'activa'
          : 'vencida',
      };
    });

    return NextResponse.json(suscripcionesConEstado);
  } catch (error) {
    console.error('Error en GET suscripciones:', error);
    return fail('Error al obtener las suscripciones', 500);
  }
}