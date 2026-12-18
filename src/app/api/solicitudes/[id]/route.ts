import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import SolicitudPremium from '@/app/models/SolicitudPremium';
import User from '@/app/models/User'; // ✅ NUEVO: Importamos el modelo de Usuario
import { fail, getUser, readJson } from '@/features/case-studio/ai/http';
import { APPROVER_ROLES, getCatalogo, grantModule, normalizeEmail } from '@/app/lib/premium';

// PATCH { estado: 'aprobado' | 'rechazado', motivo? }

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let claimedId: string | null = null;
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    if (!APPROVER_ROLES.includes(user.role)) return fail('Acceso denegado', 403);

    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail('ID inválido', 400);
    
    const { body, error } = await readJson(req, 5_000);
    if (error) return error;
    
    const estado = body?.estado;
    if (estado !== 'aprobado' && estado !== 'rechazado') return fail('Estado inválido', 400);
    const motivo = typeof body?.motivo === 'string' ? body.motivo.trim().slice(0, 300) : '';

    const actual: any = await SolicitudPremium.findById(id).lean();
    if (!actual) return fail('Solicitud no encontrada', 404);
    if (actual.estado !== 'pendiente') return fail(`La solicitud ya fue ${actual.estado}.`, 409);
    if (normalizeEmail(actual.email) === normalizeEmail(user.email)) return fail('No puedes resolver tu propia solicitud.', 403);
    
    const mod = getCatalogo()[actual.modulo];
    if (estado === 'aprobado' && !mod) return fail('El módulo de esta solicitud ya no existe en el catálogo.', 400);

    const now = new Date();
    const set: Record<string, unknown> = { estado, aprobadoPor: normalizeEmail(user.email), resueltaEn: now };
    if (estado === 'rechazado' && motivo) set.motivoRechazo = motivo;
    
    // Reclamo atómico: solo gana quien la encuentra todavía "pendiente".
    const claimed: any = await SolicitudPremium.findOneAndUpdate(
      { _id: id, estado: 'pendiente' }, 
      { $set: set }, 
      { new: true, strict: false } as any
    ).lean();
    
    if (!claimed) return fail('La solicitud ya fue resuelta por otra persona.', 409);
    claimedId = id;

    if (estado === 'aprobado') {
      const { hasta } = await grantModule(claimed.email, claimed.modulo, mod.meses, now);
      claimed.fechaPago = now;
      claimed.fechaVencimiento = hasta;
      
      await SolicitudPremium.updateOne(
        { _id: id }, 
        { $set: { fechaPago: now, fechaVencimiento: hasta } }, 
        { strict: false } as any
      );

      // ✅ NUEVO: Sumar 5 créditos de diagramas al usuario aprobado
      await User.findOneAndUpdate(
        { email: normalizeEmail(claimed.email) },
        { $inc: { creditosDiagramas: 5 } } // Incrementa en 5 de forma segura
      );
    }
    
    claimedId = null;
    return NextResponse.json(claimed);
  } catch (error) {
    console.error('Error en PATCH solicitud:', error);
    // Si ya habíamos reclamado la solicitud pero falló el alta, la devolvemos a "pendiente" para poder reintentar.
    if (claimedId) {
      try { 
        await SolicitudPremium.updateOne(
          { _id: claimedId }, 
          { $set: { estado: 'pendiente' }, $unset: { aprobadoPor: '', resueltaEn: '', motivoRechazo: '' } }, 
          { strict: false } as any
        ); 
      } catch (e) { 
        console.error('No se pudo revertir la solicitud:', e); 
      }
    }
    return fail('Error al actualizar la solicitud', 500);
  }
}