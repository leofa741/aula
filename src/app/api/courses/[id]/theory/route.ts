import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import connectDB from '@/app/lib/mongoose';
import { authOptions } from '@/app/lib/auth';
import Course from '@/app/models/Course';

async function getAuthorizedCourse(courseId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: 'No autorizado' }, { status: 401 }) };

  const course = await Course.findById(courseId);
  if (!course) return { error: NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 }) };

  const isOwner = course.professor.toString() === session.user.id;
  const isAdmin = ['admin', 'superadmin'].includes(session.user.role);
  if (!isOwner && !isAdmin) return { error: NextResponse.json({ error: 'No tienes permiso' }, { status: 403 }) };

  return { course };
}

// ✅ POST: agregar uno o varios PDFs de teoría. body: { files: [{ name, url }] }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { course, error } = await getAuthorizedCourse((await params).id);
    if (error) return error;

    const { files } = await req.json();
    if (!Array.isArray(files) || files.length === 0) {
      return NextResponse.json({ error: 'No se enviaron archivos' }, { status: 400 });
    }

    for (const f of files) {
      if (f?.url && f?.name) course!.theory.push({ name: f.name, url: f.url });
    }
    await course!.save();

    return NextResponse.json({ success: true, theory: course!.theory }, { status: 201 });
  } catch (e) {
    console.error('Error al agregar teoría:', e);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// ✅ DELETE: /api/courses/[id]/theory?fileId=...
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { course, error } = await getAuthorizedCourse((await params).id);
    if (error) return error;

    const fileId = req.nextUrl.searchParams.get('fileId');
    if (!fileId) return NextResponse.json({ error: 'Falta fileId' }, { status: 400 });

    course!.theory = course!.theory.filter((t: any) => String(t._id) !== fileId);
    await course!.save();

    return NextResponse.json({ success: true, theory: course!.theory }, { status: 200 });
  } catch (e) {
    console.error('Error al eliminar teoría:', e);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
