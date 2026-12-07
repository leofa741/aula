import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';
import Submission from '@/app/models/Submission';
import { Resend } from 'resend';
import mongoose from 'mongoose';

const resend = new Resend(process.env.RESEND_API_KEY);

const STAFF_ROLES = ['superadmin', 'admin', 'profesor', 'professor'];

const escapeHtml = (s: string) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ✅ GET: Obtener entregas (staff: todas; alumno: solo las suyas)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id: courseId, moduleId } = await params;

    const filter: any = { courseId, moduleId };
    if (!STAFF_ROLES.includes(session.user.role)) {
      filter.studentId = new mongoose.Types.ObjectId(session.user.id);
    }

    const submissions = await Submission.find(filter).sort({ submittedAt: -1 });
    return NextResponse.json({ success: true, submissions }, { status: 200 });
  } catch (error) {
    console.error('Error en GET submissions:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// ✅ POST: Crear o actualizar entrega con múltiples archivos (upsert)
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

    const { studentId, studentName, studentEmail, deliveryLink, deliveryFiles, deliveryFile, deliveryFileName } = body;

    if (!studentId || !studentName || !studentEmail) {
      return NextResponse.json({ error: 'Faltan datos del alumno' }, { status: 400 });
    }

    // Un alumno solo puede entregar a su nombre
    if (!STAFF_ROLES.includes(session.user.role) && String(studentId) !== String(session.user.id)) {
      return NextResponse.json({ error: 'No puedes entregar por otro alumno' }, { status: 403 });
    }

    // Normalizar archivos: acepta el formato nuevo (array) y el viejo (un solo archivo)
    const files: { url: string; name: string }[] = Array.isArray(deliveryFiles)
      ? deliveryFiles.filter((f: any) => f?.url && f?.name).map((f: any) => ({ url: f.url, name: f.name }))
      : deliveryFile
        ? [{ url: deliveryFile, name: deliveryFileName || 'archivo.pdf' }]
        : [];

    if (files.length === 0) {
      return NextResponse.json({ error: 'Debes adjuntar al menos un archivo' }, { status: 400 });
    }

    let studentObjectId;
    try {
      studentObjectId = new mongoose.Types.ObjectId(studentId);
    } catch (e) {
      return NextResponse.json({ error: 'ID de alumno inválido' }, { status: 400 });
    }

    const course = await Course.findById(courseId).populate('professor', 'name email');
    if (!course) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    const newSubmission = await Submission.findOneAndUpdate(
      {
        courseId: String(courseId),
        moduleId: String(moduleId),
        studentId: studentObjectId,
      },
      {
        $set: {
          studentName: String(studentName),
          studentEmail: String(studentEmail),
          deliveryLink: deliveryLink || null,
          deliveryFiles: files,
          // compatibilidad con entregas viejas / otras vistas
          deliveryFile: files[0].url,
          deliveryFileName: files[0].name,
          status: 'pendiente',
          feedback: '',
          submittedAt: new Date(),
        },
        $push: {
          activityLog: {
            type: 'submission',
            description: `Entrega enviada (o reenviada) con ${files.length} archivo(s)`,
            timestamp: new Date(),
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // 📧 Notificar al profesor
    const professor = course.professor as any;
    if (professor?.email) {
      try {
        const fileList = files.map((f) => `• ${escapeHtml(f.name)}`).join('<br>');

        await resend.emails.send({
          from: 'Aula Virtual <noreply@atutiempo.com.ar>',
          to: professor.email,
          subject: `📬 Nueva entrega en: ${course.title}`,
          html: `
            <div style="font-family: sans-serif; background: #0f172a; color: #f1f5f9; padding: 20px; border-radius: 8px;">
              <h2 style="color: #f59e0b;">📬 Nueva Entrega de Alumno</h2>
              <p>Hola <strong>${escapeHtml(professor.name)}</strong>,</p>
              <p>El alumno <strong>${escapeHtml(studentName)}</strong> ha entregado una resolución.</p>
              <div style="background: #1e293b; padding: 15px; border-left: 4px solid #f59e0b; margin: 20px 0;">
                <strong>Curso:</strong> ${escapeHtml(course.title)}<br>
                <strong>Módulo:</strong> ${escapeHtml(moduleId)}<br>
                <strong>Archivos (${files.length}):</strong><br>${fileList}
              </div>
            </div>
          `,
        });
      } catch (emailError) {
        console.error('⚠️ Error enviando email (no crítico):', emailError);
      }
    }

    return NextResponse.json({ success: true, submission: newSubmission }, { status: 201 });
  } catch (error: any) {
    console.error('💥 ERROR en POST submissions:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}
