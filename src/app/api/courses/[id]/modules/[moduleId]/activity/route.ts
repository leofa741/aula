import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Submission from '@/app/models/Submission';

// ✅ POST: Registrar actividad del alumno
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id: courseId, moduleId } = await params;
    const body = await req.json();
    const { type, description } = body;

    if (!type || !description) {
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 });
    }

    // Buscar la entrega del alumno en este módulo
    let submission = await Submission.findOne({
      courseId,
      moduleId,
      studentId: session.user.id
    });

    // Si no existe entrega, crear una básica
    if (!submission) {
      submission = await Submission.create({
        moduleId,
        courseId,
        studentId: session.user.id,
        studentName: session.user.name || 'Alumno',
        studentEmail: session.user.email || '',
        status: 'pendiente',
        activityLog: []
      });
    }

    // Agregar entrada al log de actividad
    submission.activityLog.push({
      type,
      description,
      timestamp: new Date()
    });

    await submission.save();

    return NextResponse.json({ success: true, activityLog: submission.activityLog }, { status: 200 });
  } catch (error) {
    console.error('Error al registrar actividad:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// ✅ GET: Obtener actividad de un alumno (para el profesor)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id: courseId, moduleId } = await params;
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId');

    const query: any = { courseId, moduleId };
    if (studentId) query.studentId = studentId;

    const submissions = await Submission.find(query)
      .populate('studentId', 'name email')
      .sort({ submittedAt: -1 });

    return NextResponse.json({ success: true, submissions }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}