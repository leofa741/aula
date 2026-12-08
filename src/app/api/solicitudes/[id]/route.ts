import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import SolicitudPremium from '@/app/models/SolicitudPremium';
import SuscripcionPremium from '@/app/models/SuscripcionPremium';
import mongoose from 'mongoose';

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

// ✅ PATCH - Aprobar o rechazar solicitud (solo admin/profesor/superadmin)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ← Cambiado a Promise
) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    if (!['admin', 'superadmin', 'profesor'].includes(user.role)) {
      return fail('Acceso denegado', 403);
    }

    const { id } = await params;  // ← Ahora hay que hacer await
    
    if (!mongoose.isValidObjectId(id)) return fail('ID inválido', 400);

    const body = await req.json();
    const { estado } = body;

    if (!['aprobado', 'rechazado'].includes(estado)) {
      return fail('Estado inválido', 400);
    }

    const solicitud = await SolicitudPremium.findById(id);
    if (!solicitud) return fail('Solicitud no encontrada', 404);

    solicitud.estado = estado;
    solicitud.aprobadoPor = user.email;

    if (estado === 'aprobado') {
      solicitud.fechaPago = new Date();
      solicitud.fechaVencimiento = new Date(Date.now() + 6 * 30 * 24 * 60 * 60 * 1000); // 6 meses
      await solicitud.save();

      // Crear o actualizar suscripción
      const existing = await SuscripcionPremium.findOne({ email: solicitud.email });
      
      if (existing) {
        if (!existing.modulos.includes(solicitud.modulo)) {
          existing.modulos.push(solicitud.modulo);
        }
        existing.fechaVencimiento = solicitud.fechaVencimiento;
        existing.activa = true;
        await existing.save();
      } else {
        await SuscripcionPremium.create({
          email: solicitud.email,
          modulos: [solicitud.modulo],
          fechaVencimiento: solicitud.fechaVencimiento,
          activa: true,
        });
      }
    } else {
      await solicitud.save();
    }

    return NextResponse.json(solicitud);
  } catch (error) {
    console.error('Error en PATCH solicitud:', error);
    return fail('Error al actualizar la solicitud', 500);
  }
}