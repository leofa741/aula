import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import SolicitudPremium from '@/app/models/SolicitudPremium';
import { fail, getUser, readJson } from '@/features/case-studio/ai/http';
import { APPROVER_ROLES, escapeRegex, getCatalogo, getModuleAccess, isValidComprobante, normalizeEmail } from '@/app/lib/premium';

const MAX_PENDIENTES = 5;
const DIAS_RENOVACION = 30;
const ESTADOS = ['pendiente', 'aprobado', 'rechazado'];

// GET: staff → todas (filtros opcionales); cualquiera con ?mine=1 → las propias.
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const sp = new URL(req.url).searchParams;
    const filter: Record<string, any> = {};

    if (sp.get('mine') === '1') {
      const email = normalizeEmail(user.email);
      if (!email) return fail('Tu sesión no tiene correo', 400);
      filter.email = new RegExp(`^${escapeRegex(email)}$`, 'i');
    } else {
      if (!APPROVER_ROLES.includes(user.role)) return fail('Acceso denegado', 403);
      const q = (sp.get('q') ?? '').trim().slice(0, 80);
      if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ email: rx }, { nombre: rx }]; }
    }
    const estado = sp.get('estado');
    if (estado && ESTADOS.includes(estado)) filter.estado = estado;
    const modulo = sp.get('modulo');
    if (modulo && /^[a-z0-9-]{1,40}$/.test(modulo)) filter.modulo = modulo;

    const limit = Math.min(100, Math.max(1, Number(sp.get('limit')) || 100));
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const [list, total] = await Promise.all([
      SolicitudPremium.find(filter).sort({ fechaSolicitud: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      SolicitudPremium.countDocuments(filter),
    ]);
    const res = NextResponse.json(list);
    res.headers.set('X-Total-Count', String(total));
    return res;
  } catch (error) {
    console.error('Error en GET solicitudes:', error);
    return fail('Error al obtener las solicitudes', 500);
  }
}

// POST: crear solicitud. El PRECIO sale del catálogo del servidor.
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const email = normalizeEmail(user.email);
    if (!email) return fail('Tu sesión no tiene correo', 400);

    const { body, error } = await readJson(req, 10_000);
    if (error) return error;
    
    const catalogo = getCatalogo();
    const mod = catalogo[String(body?.modulo ?? '')];
    if (!mod) return fail('Módulo inválido', 400);
    if (!isValidComprobante(body?.comprobante)) return fail('El comprobante no es válido. Vuelve a subir la imagen.', 400);

    const emailRx = new RegExp(`^${escapeRegex(email)}$`, 'i');
    const pendientes = await SolicitudPremium.find({ email: emailRx, estado: 'pendiente' }).select('modulo').lean();
    
    if (pendientes.some((p: any) => p.modulo === mod.id)) {
      return fail('Ya tienes una solicitud pendiente para este módulo. Espera a que sea revisada.', 409);
    }
    if (pendientes.length >= MAX_PENDIENTES) {
      return fail('Tienes demasiadas solicitudes pendientes.', 429);
    }

    // ✅ FIX: El pack de diagramas es un consumible (suma créditos).
    // Permitimos comprarlo siempre, sin importar cuántos días queden de la suscripción anterior.
    if (mod.id !== 'pack-diagramas-5') {
      const acc = await getModuleAccess(email, mod.id);
      if (acc.tieneAcceso && acc.diasRestantes > DIAS_RENOVACION) {
        return fail(`Ya tienes este módulo activo (${acc.diasRestantes} días restantes). Podrás renovarlo cuando queden ${DIAS_RENOVACION} días o menos.`, 409);
      }
    }

    const nombre = String(user.name || body?.nombre || email).slice(0, 120);
    const doc = await SolicitudPremium.create({
      email, 
      nombre, 
      modulo: mod.id, 
      comprobante: body.comprobante, 
      monto: mod.precio, 
      estado: 'pendiente', 
      fechaSolicitud: new Date(),
    });
    
    await SolicitudPremium.updateOne({ _id: doc._id }, { $set: { userId: user.id } }, { strict: false } as any);
    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    console.error('Error en POST solicitudes:', error);
    return fail('Error al crear la solicitud', 500);
  }
}