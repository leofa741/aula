import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';

interface DecodedToken {
  id: string;
  role: string;
  email: string;
}

async function getUser(_req: NextRequest): Promise<DecodedToken | null> {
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

// ✅ GET - Verificar si el usuario tiene acceso a un módulo premium
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const modulo = new URL(req.url).searchParams.get('modulo');
    if (!modulo) return fail('Módulo requerido', 400);

    // Admin/profesor/superadmin tienen acceso libre
    if (['admin', 'superadmin', 'profesor'].includes(user.role)) {
      return NextResponse.json({ tieneAcceso: true, motivo: 'staff' });
    }

    // Alumno: verificar suscripción
    const suscripcion = await SuscripcionPremium.findOne({ 
      email: user.email,
      activa: true 
    });

    if (!suscripcion) {
      return NextResponse.json({ tieneAcceso: false, motivo: 'sin_suscripcion' });
    }

    if (new Date() > suscripcion.fechaVencimiento) {
      return NextResponse.json({ tieneAcceso: false, motivo: 'vencido' });
    }

    if (!suscripcion.modulos.includes(modulo)) {
      return NextResponse.json({ tieneAcceso: false, motivo: 'modulo_no_incluido' });
    }

    return NextResponse.json({ 
      tieneAcceso: true, 
      motivo: 'activo',
      fechaVencimiento: suscripcion.fechaVencimiento 
    });
  } catch (error) {
    console.error('Error en GET premium/check:', error);
    return fail('Error al verificar acceso', 500);
  }
}