import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import UseCaseProjectLm from '@/app/models/UseCaseProjectLm';


interface DecodedToken {
  id: string;
  role: string;
}

const MAX_BYTES = 4_000_000; // tamaño máximo de un proyecto
const MAX_PER_USER = 30;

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
const fail = (message: string, status: number, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ message, ...extra }, { status });

async function readBody(req: NextRequest): Promise<{ body?: any; error?: NextResponse }> {
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BYTES) return { error: fail('El proyecto es demasiado grande', 413) };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: fail('JSON inválido', 400) };
  }
}

/** Mongo no admite claves que empiecen con $ o contengan punto. */
function hasUnsafeKeys(value: unknown, depth = 0): boolean {
  if (depth > 14 || !value || typeof value !== 'object') return depth > 14;
  if (Array.isArray(value)) return value.some((v) => hasUnsafeKeys(v, depth + 1));
  return Object.entries(value as Record<string, unknown>).some(
    ([k, v]) => k.startsWith('$') || k.includes('.') || hasUnsafeKeys(v, depth + 1),
  );
}

const isProject = (v: any) =>
  v && typeof v === 'object' && v.schemaVersion === 2 &&
  v.meta && typeof v.meta === 'object' &&
  Array.isArray(v.useCases?.nodes) && Array.isArray(v.useCases?.edges) &&
  Array.isArray(v.requirements) &&
  Array.isArray(v.classes?.classes) && Array.isArray(v.classes?.relations) &&
  Array.isArray(v.sequences) && !hasUnsafeKeys(v);

const summarize = (d: any) => ({
  useCases: d.useCases.nodes.filter((n: any) => n?.type === 'useCase').length,
  requirements: d.requirements.length,
  classes: d.classes.classes.length,
  sequences: d.sequences.length,
  entities: Array.isArray(d.er?.entities) ? d.er.entities.length : 0,
});

// ✅ GET - Sin id: lista de mis proyectos. Con id: un proyecto completo (dueño o admin)
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      const list = await UseCaseProjectLm.find({ owner: user.id })
        .select('name summary createdAt updatedAt')
        .sort({ updatedAt: -1 });
      return NextResponse.json(list);
    }
    if (!mongoose.isValidObjectId(id)) return fail('ID inválido', 400);

    const project = await UseCaseProjectLm.findById(id);
    if (!project) return fail('Proyecto no encontrado', 404);
    if (String(project.owner) !== user.id && !isAdmin(user)) return fail('Acceso denegado', 403);
    return NextResponse.json(project);
  } catch (error) {
    console.error('Error en GET proyectos de casos de uso:', error);
    return fail('Error al obtener los proyectos', 500);
  }
}

// ✅ POST - Crear un proyecto
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const { body, error } = await readBody(req);
    if (error) return error;
    const name = String(body.name ?? '').trim();
    if (!name || name.length > 120) return fail('El nombre es obligatorio (máximo 120 caracteres)', 400);
    if (!isProject(body.data)) return fail('Proyecto inválido', 400);

    if ((await UseCaseProjectLm.countDocuments({ owner: user.id })) >= MAX_PER_USER)
      return fail(`Llegaste al máximo de ${MAX_PER_USER} proyectos. Borra alguno para crear otro.`, 400);

    const created = await UseCaseProjectLm.create({
      owner: user.id, name, data: body.data, summary: summarize(body.data),
    });
    return NextResponse.json({ _id: created._id, name: created.name, updatedAt: created.updatedAt }, { status: 201 });
  } catch (error) {
    console.error('Error en POST proyectos de casos de uso:', error);
    return fail('Error al crear el proyecto', 500);
  }
}

// ✅ PUT - Guardar cambios (solo el dueño).
// `baseUpdatedAt` es la versión sobre la que se editó: si otra pestaña guardó antes, responde 409.
export async function PUT(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID de proyecto requerido', 400);

    const { body, error } = await readBody(req);
    if (error) return error;

    const update: Record<string, unknown> = {};
    if ('name' in body) {
      const name = String(body.name ?? '').trim();
      if (!name || name.length > 120) return fail('Nombre inválido', 400);
      update.name = name;
    }
    if ('data' in body) {
      if (!isProject(body.data)) return fail('Proyecto inválido', 400);
      update.data = body.data;
      update.summary = summarize(body.data);
    }
    if (!Object.keys(update).length) return fail('No hay datos para actualizar', 400);

    const filter: Record<string, unknown> = { _id: id, owner: user.id };
    if (body.baseUpdatedAt) {
      const base = new Date(body.baseUpdatedAt);
      if (Number.isNaN(base.getTime())) return fail('baseUpdatedAt inválido', 400);
      filter.updatedAt = base;
    }

    const updated = await UseCaseProjectLm.findOneAndUpdate(filter, { $set: update }, { new: true }).select('name updatedAt');
    if (updated) return NextResponse.json(updated);

    // No coincidió: ¿no existe, o cambió desde que lo abriste?
    const current = await UseCaseProjectLm.findOne({ _id: id, owner: user.id }).select('updatedAt');
    if (!current) return fail('Proyecto no encontrado', 404);
    return fail('El proyecto se modificó desde otra pestaña o dispositivo', 409, { updatedAt: current.updatedAt });
  } catch (error) {
    console.error('Error en PUT proyectos de casos de uso:', error);
    return fail('Error al guardar el proyecto', 500);
  }
}

// ✅ DELETE - Eliminar un proyecto (solo el dueño)
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID requerido', 400);

    const deleted = await UseCaseProjectLm.findOneAndDelete({ _id: id, owner: user.id });
    if (!deleted) return fail('Proyecto no encontrado', 404);
    return NextResponse.json({ message: 'Proyecto eliminado correctamente' });
  } catch (error) {
    console.error('Error en DELETE proyectos de casos de uso:', error);
    return fail('Error al eliminar el proyecto', 500);
  }
}
