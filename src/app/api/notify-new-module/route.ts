import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const { courseId, courseTitle, moduleTitle, moduleType, classroomUrl } = await req.json();
    await connectDB();
    
    const course = await Course.findById(courseId).populate('students', 'email name');
    if (!course || !course.students || course.students.length === 0) {
      return NextResponse.json({ success: true, message: 'No hay alumnos para notificar' });
    }

    const studentEmails = course.students
      .map((s: any) => s.email)
      .filter((email: string) => email && email.includes('@'));

    if (studentEmails.length === 0) {
      return NextResponse.json({ success: true, message: 'No se encontraron emails válidos' });
    }

    const htmlContent = `
      <div style="font-family: system-ui, sans-serif; background-color: #0f172a; margin: 0; padding: 0;">
        <div style="max-width: 600px; margin: 40px auto; background-color: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155;">
          <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 32px 24px; text-align: center;">
            <h1 style="color: #ffffff; font-size: 22px; font-weight: 700; margin: 0;">📚 Nuevo Material Disponible</h1>
          </div>
          <div style="padding: 32px 24px; color: #f1f5f9;">
            <p>Hola,</p>
            <p>El profesor ha añadido nuevo contenido al curso <strong>${courseTitle}</strong>.</p>
            <div style="background-color: #312e81; border: 1px solid #4338ca; border-radius: 8px; padding: 16px; margin: 20px 0; color: #e0e7ff;">
              <strong>Módulo:</strong> ${moduleTitle}<br>
              <strong>Tipo:</strong> ${moduleType}
            </div>
            <div style="text-align: center;">
              <a href="${classroomUrl}" style="display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">Ir al Curso y Revisar</a>
            </div>
          </div>
          <div style="background-color: #0f172a; padding: 24px; text-align: center; color: #64748b; font-size: 12px; border-top: 1px solid #334155;">
            <p>Sistema Aula Virtual - Notificación automática</p>
          </div>
        </div>
      </div>
    `;

    const { data, error } = await resend.emails.send({
      from: 'Aula Virtual <noreply@atutiempo.com.ar>',
      to: studentEmails,
      subject: `📚 Nuevo material en: ${courseTitle}`,
      html: htmlContent,
    });

    if (error) {
      console.error('❌ Error de Resend:', error);
      return NextResponse.json({ success: false, error }, { status: 500 });
    }

    console.log(`✅ Notificación enviada a ${studentEmails.length} alumnos. ID: ${data?.id}`);
    return NextResponse.json({ success: true, data });

  } catch (error) {
    console.error('❌ Error enviando notificación:', error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}