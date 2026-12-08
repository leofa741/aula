import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import Diagram from '@/app/models/Diagram';

interface DecodedToken {
  id: string;
  role: string;
}

const MAX_BYTES = 2_000_000; // tamaño máximo de un diagrama
const MAX_PER_USER = 4; // máximo de diagramas por usuario
connectDB();

/** Usuario de la sesión de next-auth (cookie). Ajusta el import de authOptions si tu ruta es otra. */
async function getUser(_req: NextRequest): Promise<DecodedToken | null> {
  try {
    const session = await getServerSession(authOptions);
    const u: any = session?.user;
    if (!u?.id) return null;
    return { id: String(u.id), role: String(u.role ?? '') };
  } catch {
    return null;
  }
}

const isAdmin = (u: DecodedToken) => u.role === 'admin' || u.role === 'superadmin';
const fail = (message: string, status: number) => NextResponse.json({ message }, { status });

async function readBody(req: NextRequest): Promise<{ body?: any; error?: NextResponse }> {
  const text = await req.text();
  if (text.length > MAX_BYTES) return { error: fail('El diagrama es demasiado grande', 413) };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: fail('JSON inválido', 400) };
  }
}

const isEr = (v: any) => v && typeof v === 'object' && Array.isArray(v.nodes) && Array.isArray(v.edges);

// ✅ GET - Sin id: lista de mis diagramas. Con id: un diagrama completo (dueño o admin)
export async function GET(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      const list = await Diagram.find({ owner: user.id }).select('name createdAt updatedAt').sort({ updatedAt: -1 });
      return NextResponse.json(list);
    }
    if (!mongoose.isValidObjectId(id)) return fail('ID inválido', 400);

    const diagram = await Diagram.findById(id);
    if (!diagram) return fail('Diagrama no encontrado', 404);
    if (String(diagram.owner) !== user.id && !isAdmin(user)) return fail('Acceso denegado', 403);
    return NextResponse.json(diagram);
  } catch (error) {
    console.error('Error en GET diagramas:', error);
    return fail('Error al obtener los diagramas', 500);
  }
}

// ✅ POST - Crear un diagrama
export async function POST(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const { body, error } = await readBody(req);
    if (error) return error;
    const name = String(body.name ?? '').trim();
    if (!name || name.length > 120) return fail('El nombre es obligatorio (máximo 120 caracteres)', 400);
    if (!isEr(body.er)) return fail('Diagrama inválido', 400);

    if ((await Diagram.countDocuments({ owner: user.id })) >= MAX_PER_USER)
      return fail(`Llegaste al máximo de ${MAX_PER_USER} diagramas. Borra alguno para crear otro.`, 400);

    const created = await Diagram.create({ owner: user.id, name, er: body.er, clases: body.clases ?? null });
    return NextResponse.json({ _id: created._id, name: created.name }, { status: 201 });
  } catch (error) {
    console.error('Error en POST diagramas:', error);
    return fail('Error al crear el diagrama', 500);
  }
}

// ✅ PUT - Guardar cambios (solo el dueño). Acepta name, er y clases por separado
export async function PUT(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID de diagrama requerido', 400);

    const { body, error } = await readBody(req);
    if (error) return error;

    const update: Record<string, unknown> = {};
    if ('name' in body) {
      const name = String(body.name ?? '').trim();
      if (!name || name.length > 120) return fail('Nombre inválido', 400);
      update.name = name;
    }
    if ('er' in body) {
      if (!isEr(body.er)) return fail('Diagrama inválido', 400);
      update.er = body.er;
    }
    if ('clases' in body) update.clases = body.clases ?? null;
    if (!Object.keys(update).length) return fail('No hay datos para actualizar', 400);

    const updated = await Diagram.findOneAndUpdate({ _id: id, owner: user.id }, { $set: update }, { new: true })
      .select('name updatedAt');
    if (!updated) return fail('Diagrama no encontrado', 404);
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error en PUT diagramas:', error);
    return fail('Error al guardar el diagrama', 500);
  }
}

// ✅ DELETE - Eliminar un diagrama (solo el dueño)
export async function DELETE(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID requerido', 400);

    const deleted = await Diagram.findOneAndDelete({ _id: id, owner: user.id });
    if (!deleted) return fail('Diagrama no encontrado', 404);
    return NextResponse.json({ message: 'Diagrama eliminado correctamente' });
  } catch (error) {
    console.error('Error en DELETE diagramas:', error);
    return fail('Error al eliminar el diagrama', 500);
  }
}
