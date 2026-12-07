import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/app/lib/mongoose';
import { authOptions } from '@/app/lib/auth';
import Course from '@/app/models/Course';
import Submission from '@/app/models/Submission';

async function getAuthorizedCourse(courseId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { error: NextResponse.json({ error: 'No autorizado' }, { status: 401 }) };
  }

  const course = await Course.findById(courseId);
  if (!course) {
    return { error: NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 }) };
  }

  const isOwner = course.professor.toString() === session.user.id;
  const isAdmin = ['admin', 'superadmin'].includes(session.user.role);
  if (!isOwner && !isAdmin) {
    return { error: NextResponse.json({ error: 'No tienes permiso para modificar este curso' }, { status: 403 }) };
  }

  return { course };
}

// Busca el módulo por _id o por order (funciona tenga o no _id)
const findModuleIndex = (course: any, moduleId: string) =>
  course.modules.findIndex(
    (m: any) => m._id?.toString() === moduleId || String(m.order) === moduleId
  );

// ✅ PUT: Editar un módulo específico (guarda TODOS los campos)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const { id: courseId, moduleId } = await params;
    const { course, error } = await getAuthorizedCourse(courseId);
    if (error) return error;

    const body = await req.json();
    const {
      title, description, content, type,
      links, pdfs, pdfNames,
      assignmentType, assignedStudentIds, customGroupName,
    } = body;

    if (!title) {
      return NextResponse.json({ error: 'El título es obligatorio' }, { status: 400 });
    }

    const idx = findModuleIndex(course, moduleId);
    if (idx === -1) {
      return NextResponse.json({ error: 'Módulo no encontrado' }, { status: 404 });
    }

    const module = course!.modules[idx];
    module.title = title;
    module.description = description || '';
    module.content = content || '';
    module.type = type || 'texto';
    module.links = links || [];
    module.pdfs = pdfs || [];
    module.pdfNames = pdfNames || [];

    if (assignmentType !== undefined) module.assignmentType = assignmentType;
    if (assignedStudentIds !== undefined) module.assignedStudentIds = assignedStudentIds;
    if (customGroupName !== undefined) module.customGroupName = customGroupName;

    course!.markModified('modules');
    await course!.save();

    return NextResponse.json(
      { success: true, message: 'Módulo actualizado correctamente', module },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al actualizar módulo:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

// ✅ DELETE: Eliminar un módulo, sus entregas, y reordenar
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const { id: courseId, moduleId } = await params;
    const { course, error } = await getAuthorizedCourse(courseId);
    if (error) return error;

    const idx = findModuleIndex(course, moduleId);
    if (idx === -1) {
      return NextResponse.json({ error: 'Módulo no encontrado' }, { status: 404 });
    }

    const deletedOrder = course!.modules[idx].order;
    const deletedId = course!.modules[idx]._id?.toString();

    course!.modules.splice(idx, 1);
    course!.modules.forEach((m: any, index: number) => {
      m.order = index + 1;
    });
    course!.markModified('modules');
    await course!.save();

    // Entregas del módulo borrado (se identifican por order o por _id)
    const keys = [String(deletedOrder)];
    if (deletedId) keys.push(deletedId);
    await Submission.deleteMany({ courseId: String(courseId), moduleId: { $in: keys } });

    // Los módulos siguientes bajaron una posición: movemos sus entregas igual (solo ids numéricos)
    const later = await Submission.find({ courseId: String(courseId), moduleId: { $regex: /^\d+$/ } });
    for (const s of later) {
      const n = parseInt(s.moduleId, 10);
      if (n > deletedOrder) {
        s.moduleId = String(n - 1);
        await s.save();
      }
    }

    return NextResponse.json(
      { success: true, message: 'Módulo y entregas eliminados', modules: course!.modules },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error al eliminar módulo:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
