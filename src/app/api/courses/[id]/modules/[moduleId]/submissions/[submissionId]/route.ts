import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';
import Submission from '@/app/models/Submission';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const escapeHtml = (s: string) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ✅ PUT: Calificar una entrega (solo profesor dueño del curso o admin)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string; submissionId: string }> }
) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id: courseId, submissionId } = await params;

    const course = await Course.findById(courseId);
    if (!course) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    const isOwner = course.professor.toString() === session.user.id;
    const isAdmin = ['admin', 'superadmin'].includes(session.user.role);
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'No tienes permiso para calificar' }, { status: 403 });
    }

    const body = await req.json();
    const { status, feedback } = body;

    if (!['aprobado', 'rechazado'].includes(status)) {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    }

    const submission = await Submission.findById(submissionId).populate('studentId', 'name email');
    if (!submission) return NextResponse.json({ error: 'Entrega no encontrada' }, { status: 404 });

    submission.status = status;
    submission.feedback = feedback || '';
    await submission.save();

    // 📧 Notificar al alumno
    const student = submission.studentId as any;
    if (student?.email) {
      try {
        const isApproved = status === 'aprobado';
        const { error } = await resend.emails.send({
          from: 'Aula Virtual <noreply@atutiempo.com.ar>',
          to: student.email,
          subject: `📚 Tu entrega ha sido ${isApproved ? 'Aprobada' : 'Revisada'}`,
          html: `
            <div style="font-family: sans-serif; background: #0f172a; color: #f1f5f9; padding: 20px; border-radius: 8px;">
              <h2 style="color: ${isApproved ? '#10b981' : '#f43f5e'}">${isApproved ? '¡Aprobada! 🎉' : 'Requiere ajustes ⚠️'}</h2>
              <p>Hola <strong>${escapeHtml(student.name)}</strong>,</p>
              <p>Tu profesor ha revisado tu entrega.</p>
              <div style="background: #1e293b; padding: 15px; border-left: 4px solid ${isApproved ? '#10b981' : '#f43f5e'}; margin: 20px 0;">
                <strong>Devolución:</strong><br>"${escapeHtml(feedback || 'Sin comentarios adicionales.')}"
              </div>
            </div>
          `,
        });
        if (error) console.error('Error enviando notificación al alumno:', error);
      } catch (emailError) {
        console.error('⚠️ Error enviando email (no crítico):', emailError);
      }
    }

    return NextResponse.json({ success: true, submission });
  } catch (error: any) {
    console.error('Error en PUT submission:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
