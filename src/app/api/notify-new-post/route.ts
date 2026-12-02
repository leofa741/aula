import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import UserModel from '@/app/models/User';
import connectDB from '@/app/lib/mongoose';

const resend = new Resend(process.env.RESEND_API_KEY);

interface PostNotification {
  postTitle: string;
  postUrl: string;
  courseTitle?: string;
}

export async function POST(req: Request) {
  try {
    const body: PostNotification = await req.json();
    const { postTitle, postUrl, courseTitle } = body;

    if (!postTitle || !postUrl) {
      return NextResponse.json(
        { success: false, message: 'Faltan datos obligatorios del post.' },
        { status: 400 }
      );
    }

    await connectDB();

    // 1. OBTENER ALUMNOS: Filtramos exactamente como en tu base de datos
    const students = await UserModel.find({ 
      role: 'alumno', 
      isActive: true 
      // paymentStatus: 'pagado' // 👈 DESCOMENTA si solo querés avisar a los que ya pagaron
    }).select('name email').lean();

    if (students.length === 0) {
      return NextResponse.json({ success: true, message: 'No hay alumnos activos para notificar.' });
    }

    // 2. EXTRAER EMAILS VÁLIDOS
    const studentEmails = students
      .map((student: any) => student.email)
      .filter((email: string) => email && email.includes('@'));

    if (studentEmails.length === 0) {
      return NextResponse.json({ success: true, message: 'No se encontraron emails válidos de alumnos.' });
    }

    // 3. ENVIAR CORREO MASIVO CON RESEND
    // Resend permite enviar a múltiples destinatarios en un solo llamado
    const { data, error } = await resend.emails.send({
      from: 'Aula Virtual <noreply@atutiempo.com.ar>',
      to: studentEmails,
      subject: `📢 Nuevo material disponible: ${postTitle}`,
      html: buildStudentEmailHTML('', postTitle, courseTitle, postUrl),
      text: buildStudentTextContent('', postTitle, courseTitle, postUrl),
    });

    if (error) {
      console.error('❌ Error de Resend:', error);
      return NextResponse.json(
        { success: false, message: 'Error al enviar las notificaciones.', error },
        { status: 500 }
      );
    }

    console.log(`✅ Notificación masiva enviada a ${studentEmails.length} alumnos. ID: ${data?.id}`);

    return NextResponse.json({ 
      success: true, 
      message: `Notificación enviada a ${studentEmails.length} alumnos.`,
      stats: { total: students.length, successful: studentEmails.length, failed: 0 },
      emailId: data?.id
    });

  } catch (error) {
    console.error('❌ Error al enviar notificaciones masivas:', error);
    return NextResponse.json(
      { success: false, message: 'Error interno del servidor al procesar la notificación.' },
      { status: 500 }
    );
  }
}

// ─────────────────────────────────────────────────────────────
// 🔹 PLANTILLA HTML (Adaptada para el ALUMNO)
// ─────────────────────────────────────────────────────────────
function buildStudentEmailHTML(studentName: string, postTitle: string, courseTitle: string | undefined, postUrl: string): string {
  const styles = {
    body: 'background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0;',
    container: 'max-width: 600px; margin: 40px auto; background-color: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid #334155;',
    header: 'background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 32px 24px; text-align: center;',
    headerTitle: 'color: #ffffff; font-size: 22px; font-weight: 700; margin: 0; letter-spacing: -0.025em;',
    headerSubtitle: 'color: #c7d2fe; font-size: 14px; margin: 8px 0 0 0; font-weight: 500;',
    content: 'padding: 32px 24px;',
    greeting: 'color: #f8fafc; font-size: 18px; font-weight: 600; margin: 0 0 24px 0;',
    infoCard: 'background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 20px; margin-bottom: 24px;',
    label: 'color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; margin: 0 0 6px 0; font-weight: 600;',
    value: 'color: #f1f5f9; font-size: 16px; font-weight: 600; margin: 0;',
    buttonContainer: 'text-align: center; margin-top: 32px;',
    button: 'display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;',
    footer: 'background-color: #0f172a; padding: 24px; text-align: center; border-top: 1px solid #334155;',
    footerText: 'color: #64748b; font-size: 12px; margin: 0; line-height: 1.5;'
  };

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Nueva Discusion - Aula Virtual</title>
    </head>
    <body style="${styles.body}">
      <div style="${styles.container}">
        <div style="${styles.header}">
          <h1 style="${styles.headerTitle}">📢 Nuevo Material Disponible</h1>
          <p style="${styles.headerSubtitle}">Aula Virtual</p>
        </div>

        <div style="${styles.content}">
          <p style="${styles.greeting}">Hola${studentName ? `, ${studentName}` : ''}:</p>
          
          <p style="color: #cbd5e1; font-size: 15px; line-height: 1.6; margin: 0 0 24px 0;">
            Se ha publicado nuevo contenido en el aula virtual. Te invitamos a revisarlo para continuar con tu aprendizaje.
          </p>

          <div style="${styles.infoCard}">
            ${courseTitle ? `<p style="${styles.label}">Curso</p><p style="${styles.value}; margin-bottom: 16px;">${courseTitle}</p>` : ''}
            <p style="${styles.label}">Título del Material</p>
            <p style="${styles.value}">${postTitle}</p>
          </div>

          <div style="${styles.buttonContainer}">
            <a href="${postUrl}" style="${styles.button}">
              Acceder al Material
            </a>
          </div>
        </div>

        <div style="${styles.footer}">
          <p style="${styles.footerText}">
            Este es un mensaje automático del sistema del Aula Virtual.<br>
            Por favor, no respondas directamente a este correo.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
}

// ─────────────────────────────────────────────────────────────
// 🔹 VERSIÓN TEXTO PLANO (FALLBACK)
// ─────────────────────────────────────────────────────────────
function buildStudentTextContent(studentName: string, postTitle: string, courseTitle: string | undefined, postUrl: string): string {
  return `
NUEVO MATERIAL DISPONIBLE - AULA VIRTUAL
========================================================

Hola${studentName ? `, ${studentName}` : ''},

Se ha publicado nuevo contenido en el aula virtual.

DETALLES:
${courseTitle ? `• Curso: ${courseTitle}` : ''}
• Material: ${postTitle}

Ingresa al aula virtual para acceder al material:
${postUrl}

---
Sistema Aula Virtual
  `.trim();
}