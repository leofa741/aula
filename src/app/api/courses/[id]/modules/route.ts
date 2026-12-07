import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/app/lib/mongoose';
import { authOptions } from '@/app/lib/auth';
import Course from '@/app/models/Course';

// ✅ GET: Obtener módulos + teoría
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const course = await Course.findById((await params).id).select('modules title status theory');
    if (!course) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    const sortedModules = [...course.modules].sort((a: any, b: any) => a.order - b.order);
    return NextResponse.json(
      {
        success: true,
        modules: sortedModules,
        courseTitle: course.title,
        theory: course.theory || [],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error al obtener módulos:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// ✅ POST: Crear un nuevo módulo
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const courseId = (await params).id;
    const course = await Course.findById(courseId);
    if (!course) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    const isOwner = course.professor.toString() === session.user.id;
    const isAdmin = ['admin', 'superadmin'].includes(session.user.role);
    if (!isOwner && !isAdmin) return NextResponse.json({ error: 'No tienes permiso' }, { status: 403 });

    const body = await req.json();
    const { title, description, content, type, links, pdfs, pdfNames, assignmentType, assignedStudentIds, customGroupName } = body;

    if (!title) return NextResponse.json({ error: 'El título es obligatorio' }, { status: 400 });

    const nextOrder =
      course.modules.length > 0 ? Math.max(...course.modules.map((m: any) => m.order)) + 1 : 1;

    course.modules.push({
      title,
      description: description || '',
      content: content || '',
      type: type || 'texto',
      links: links || [],
      pdfs: pdfs || [],
      pdfNames: pdfNames || [],
      order: nextOrder,
      assignmentType: assignmentType || 'todos',
      assignedStudentIds: assignedStudentIds || [],
      customGroupName: customGroupName || '',
    });

    await course.save();
    return NextResponse.json({ success: true, modules: course.modules }, { status: 201 });
  } catch (error) {
    console.error('Error al crear módulo:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
