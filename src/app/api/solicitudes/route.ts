import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import SolicitudPremium from '@/app/models/SolicitudPremium';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';

interface DecodedToken {
  id: string;
  role: string;
  email: string;
  name: string;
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
      name: String(u.name ?? ''),
    };
  } catch {
    return null;
  }
}

const fail = (message: string, status: number) => NextResponse.json({ message }, { status });

// ✅ GET - Listar solicitudes (solo admin/profesor/superadmin)
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    if (!['admin', 'superadmin', 'profesor'].includes(user.role)) {
      return fail('Acceso denegado', 403);
    }

    const solicitudes = await SolicitudPremium.find({})
      .sort({ fechaSolicitud: -1 })
      .lean();
    
    return NextResponse.json(solicitudes);
  } catch (error) {
    console.error('Error en GET solicitudes:', error);
    return fail('Error al obtener las solicitudes', 500);
  }
}

// ✅ POST - Crear solicitud de pago (alumno)
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const body = await req.json();
    const { modulo, comprobante, monto } = body;

    if (!modulo || !comprobante) {
      return fail('Datos incompletos', 400);
    }

    const solicitud = await SolicitudPremium.create({
      email: user.email,
      nombre: user.name,
      modulo,
      comprobante,
      monto: monto || 20000,
      estado: 'pendiente',
    });

    return NextResponse.json(solicitud, { status: 201 });
  } catch (error) {
    console.error('Error en POST solicitud:', error);
    return fail('Error al crear la solicitud', 500);
  }
}