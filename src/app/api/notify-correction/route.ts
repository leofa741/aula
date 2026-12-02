import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { studentEmail, studentName, courseTitle, moduleTitle, status, feedback, classroomUrl } = body;

    if (!studentEmail || !status) {
      return NextResponse.json({ success: false, message: 'Faltan datos' }, { status: 400 });
    }

    const isApproved = status === 'aprobado';
    const statusColor = isApproved ? '#10b981' : '#f43f5e';
    const statusGradientEnd = isApproved ? '#059669' : '#e11d48';
    const statusText = isApproved ? '¡Aprobada! 🎉' : 'Requiere ajustes ⚠️';

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: system-ui, sans-serif; background-color: #0f172a; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background-color: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155; }
          .header { background: linear-gradient(135deg, ${statusColor} 0%, ${statusGradientEnd} 100%); padding: 32px 24px; text-align: center; }
          .header h1 { color: #ffffff; font-size: 22px; font-weight: 700; margin: 0; }
          .content { padding: 32px 24px; color: #f1f5f9; }
          .feedback-box { background-color: #0f172a; border-left: 4px solid ${statusColor}; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0; font-style: italic; color: #cbd5e1; }
          .button { display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; margin-top: 24px; }
          .footer { background-color: #0f172a; padding: 24px; text-align: center; color: #64748b; font-size: 12px; border-top: 1px solid #334155; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${statusText}</h1>
          </div>
          <div class="content">
            <p>Hola, <strong>${studentName}</strong>:</p>
            <p>Tu profesor ha revisado tu entrega para la actividad: <strong>${moduleTitle}</strong> del curso <em>${courseTitle}</em>.</p>
            
            <p><strong>Devolución del profesor:</strong></p>
            <div class="feedback-box">
              "${feedback || 'Sin comentarios adicionales.'}"
            </div>

            <div style="text-align: center;">
              <a href="${classroomUrl}" class="button">Ver mi curso y continuar</a>
            </div>
          </div>
          <div class="footer">
            <p>Sistema Aula Virtual - Notificación automática</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const { data, error } = await resend.emails.send({
      from: 'Aula Virtual <noreply@atutiempo.com.ar>',
      to: studentEmail,
      subject: `📚 Tu entrega ha sido ${isApproved ? 'Aprobada' : 'Revisada'}: ${moduleTitle}`,
      html: htmlContent,
    });

    if (error) {
      console.error('❌ Error de Resend:', error);
      return NextResponse.json({ success: false, message: 'Error al enviar la notificación.', error }, { status: 500 });
    }

    console.log(`✅ Notificación de corrección enviada a: ${studentEmail}. ID: ${data?.id}`);

    return NextResponse.json({ success: true, emailId: data?.id });
  } catch (error) {
    console.error('Error enviando notificación de corrección:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor.' }, { status: 500 });
  }
}