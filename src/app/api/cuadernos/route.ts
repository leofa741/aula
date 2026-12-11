import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import Notebook from '@/app/models/Notebook';
import { fail, getUser, isAdmin, readJson } from '@/features/case-studio/ai/http';
import { cleanSettings, cleanSources } from '@/features/case-studio/ai/validate';
import { getAllowance, guard } from '@/features/case-studio/ai/access';

const MAX_BYTES = 1_500_000;
const MAX_PER_USER = 30;

// ✅ GET - Sin id: mis cuadernos. Con id: un cuaderno completo (dueño o admin)
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    const id = new URL(req.url).searchParams.get('id');
    if (!id) {
      const list = await Notebook.find({ owner: user.id }).select('name projectIds sources.name createdAt updatedAt').sort({ updatedAt: -1 }).lean();
      return NextResponse.json(list.map((n: any) => ({
        _id: n._id, name: n.name, updatedAt: n.updatedAt, createdAt: n.createdAt,
        sources: Array.isArray(n.sources) ? n.sources.length : 0, projects: (n.projectIds ?? []).length,
      })));
    }
    if (!mongoose.isValidObjectId(id)) return fail('ID inválido', 400);
    const nb = await Notebook.findById(id).select('-runs');
    if (!nb) return fail('Cuaderno no encontrado', 404);
    if (String(nb.owner) !== user.id && !isAdmin(user)) return fail('Acceso denegado', 403);
    return NextResponse.json(nb);
  } catch (error) {
    console.error('Error en GET cuadernos:', error);
    return fail('Error al obtener los cuadernos', 500);
  }
}

// ✅ POST - Crear un cuaderno
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const blocked = guard(await getAllowance(req, user), 'access');
    if (blocked) return blocked;
    const { body, error } = await readJson(req, MAX_BYTES);
    if (error) return error;
    const name = String(body.name ?? '').trim();
    if (!name || name.length > 120) return fail('El nombre es obligatorio (máximo 120 caracteres)', 400);
    if ((await Notebook.countDocuments({ owner: user.id })) >= MAX_PER_USER) return fail(`Llegaste al máximo de ${MAX_PER_USER} cuadernos. Borra alguno para crear otro.`, 400);
    const created = await Notebook.create({ owner: user.id, name, sources: [], settings: cleanSettings(body.settings) });
    return NextResponse.json({ _id: created._id, name: created.name }, { status: 201 });
  } catch (error) {
    console.error('Error en POST cuadernos:', error);
    return fail('Error al crear el cuaderno', 500);
  }
}

// ✅ PUT - Guardar nombre, fuentes y opciones (solo el dueño)
export async function PUT(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID requerido', 400);
    const { body, error } = await readJson(req, MAX_BYTES);
    if (error) return error;

    const update: Record<string, unknown> = {};
    if ('name' in body) {
      const name = String(body.name ?? '').trim();
      if (!name || name.length > 120) return fail('Nombre inválido', 400);
      update.name = name;
    }
    if ('sources' in body) {
      const res = cleanSources(body.sources);
      if (res.error) return fail(res.error, 400);
      update.sources = res.sources;
    }
    if ('settings' in body) update.settings = cleanSettings(body.settings);
    if (!Object.keys(update).length) return fail('No hay datos para actualizar', 400);

    const updated = await Notebook.findOneAndUpdate({ _id: id, owner: user.id }, { $set: update }, { new: true }).select('name updatedAt');
    if (!updated) return fail('Cuaderno no encontrado', 404);
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error en PUT cuadernos:', error);
    return fail('Error al guardar el cuaderno', 500);
  }
}

// ✅ DELETE - Eliminar un cuaderno (los proyectos generados se conservan)
export async function DELETE(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const id = new URL(req.url).searchParams.get('id');
    if (!id || !mongoose.isValidObjectId(id)) return fail('ID requerido', 400);
    const deleted = await Notebook.findOneAndDelete({ _id: id, owner: user.id });
    if (!deleted) return fail('Cuaderno no encontrado', 404);
    return NextResponse.json({ message: 'Cuaderno eliminado correctamente' });
  } catch (error) {
    console.error('Error en DELETE cuadernos:', error);
    return fail('Error al eliminar el cuaderno', 500);
  }
}
