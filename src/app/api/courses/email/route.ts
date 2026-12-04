import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';
import User from '@/app/models/User';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    if (!session || !['admin', 'superadmin', 'profesor'].includes(session.user.role)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const body = await req.json();
    const { courseId, studentIds, subject, message } = body;

    // 1. VALIDACIÓN: courseId ahora es OPCIONAL. Solo subject, message y studentIds son obligatorios.
    if (!subject || !message || !studentIds || (Array.isArray(studentIds) && studentIds.length === 0)) {
      return NextResponse.json({ error: 'Faltan datos obligatorios o no hay alumnos seleccionados' }, { status: 400 });
    }

    // 2. OBTENER TÍTULO DEL CURSO (Si aplica)
    let courseTitle = "Aula Virtual"; // Valor por defecto para envíos globales
    
    if (courseId && courseId !== 'global' && courseId !== null) {
      const course = await Course.findById(courseId);
      if (!course) {
        return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
      }
      courseTitle = course.title;
    }

    // 3. OBTENER DATOS DE LOS ALUMNOS SELECCIONADOS
    const students = await User.find({ _id: { $in: studentIds } })
      .select('name email')
      .lean();

    if (students.length === 0) {
      return NextResponse.json({ error: 'No se encontraron alumnos válidos en la base de datos' }, { status: 404 });
    }

    const studentEmails = students
      .map((s: any) => s.email)
      .filter((email: string) => email && email.includes('@'));

    if (studentEmails.length === 0) {
      return NextResponse.json({ error: 'Los alumnos seleccionados no tienen emails válidos' }, { status: 400 });
    }

    // 4. CONSTRUIR HTML Y ENVIAR
    const htmlContent = buildEmailHTML(courseTitle, subject, message);

    const { data, error } = await resend.emails.send({
      from: 'Aula Virtual <noreply@atutiempo.com.ar>',
      to: studentEmails,
      subject: `📧 ${subject}`,
      html: htmlContent,
    });

    if (error) {
      console.error('❌ Error de Resend:', error);
      return NextResponse.json({ success: false, error }, { status: 500 });
    }

    console.log(`✅ Correo enviado a ${studentEmails.length} alumnos. ID: ${data?.id}`);

    return NextResponse.json({
      success: true,
      message: `Correo enviado exitosamente a ${studentEmails.length} alumnos`,
      emailId: data?.id,
      recipients: studentEmails.length,
    });

  } catch (error: any) {
    console.error('Error al enviar correos:', error);
    return NextResponse.json({ error: 'Error interno del servidor', details: error.message }, { status: 500 });
  }
}

function buildEmailHTML(courseTitle: string, subject: string, message: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
        .header { background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%); padding: 32px 24px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 22px; }
        .content { padding: 32px 24px; color: #f1f5f9; }
        .course-badge { display: inline-block; background: #312e81; color: #c7d2fe; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-bottom: 16px; }
        .message-box { background: #0f172a; border-left: 4px solid #8b5cf6; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0; color: #e2e8f0; white-space: pre-wrap; line-height: 1.6; }
        .footer { background: #0f172a; padding: 24px; text-align: center; color: #64748b; font-size: 12px; border-top: 1px solid #334155; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📧 Mensaje del Aula Virtual</h1>
        </div>
        <div class="content">
          <span class="course-badge">📚 ${courseTitle}</span>
          <h2 style="color: #f1f5f9; font-size: 18px; margin: 0 0 16px 0;">${subject}</h2>
          <div class="message-box">${message.replace(/\n/g, '<br>')}</div>
        </div>
        <div class="footer">
          <p>Sistema Aula Virtual - Notificación automática</p>
        </div>
      </div>
    </body>
    </html>
  `;
}