import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';
import Submission from '@/app/models/Submission';
import { Resend } from 'resend';
import mongoose from 'mongoose';

const resend = new Resend(process.env.RESEND_API_KEY);

// ✅ GET: Obtener entregas
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; moduleId: string }> }
) {
  try {
    await connectDB();
    const { id: courseId, moduleId } = await params;

    const submissions = await Submission.find({
      courseId,
      moduleId
    }).sort({ submittedAt: -1 });

    return NextResponse.json({ success: true, submissions }, { status: 200 });
  } catch (error) {
    console.error('Error en GET submissions:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// ✅ POST: Crear o actualizar entrega (upsert para evitar duplicate key)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; moduleId: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id: courseId, moduleId } = await params;
    const body = await req.json();
    
    console.log('📥 Body recibido en POST submissions:', JSON.stringify(body, null, 2));

    const { studentId, studentName, studentEmail, deliveryLink, deliveryFile, deliveryFileName } = body;

    if (!studentId || !studentName || !studentEmail) {
      return NextResponse.json({ error: 'Faltan datos del alumno' }, { status: 400 });
    }

    // ✅ Convertir studentId a ObjectId
    let studentObjectId;
    try {
      studentObjectId = new mongoose.Types.ObjectId(studentId);
    } catch (e) {
      return NextResponse.json({ error: 'ID de alumno inválido' }, { status: 400 });
    }

    const course = await Course.findById(courseId).populate('professor', 'name email');
    if (!course) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    // ✅ SOLUCIÓN: Usar findOneAndUpdate con upsert
    // Si ya existe una entrega para este alumno/módulo/curso, la actualiza.
    // Si no existe, la crea.
    const newSubmission = await Submission.findOneAndUpdate(
      {
        courseId: String(courseId),
        moduleId: String(moduleId),
        studentId: studentObjectId
      },
      {
        $set: {
          studentName: String(studentName),
          studentEmail: String(studentEmail),
          deliveryLink: deliveryLink || null,
          deliveryFile: deliveryFile || null,
          deliveryFileName: deliveryFileName || null,
          status: 'pendiente',
          feedback: '',
          submittedAt: new Date()
        },
        $push: {
          activityLog: {
            type: 'submission',
            description: 'Entrega enviada (o reenviada) por el alumno',
            timestamp: new Date()
          }
        }
      },
      {
        upsert: true,        // ✅ Crea si no existe, actualiza si existe
        new: true,           // ✅ Devuelve el documento actualizado
        setDefaultsOnInsert: true
      }
    );

    console.log('✅ Entrega creada/actualizada:', newSubmission._id);

    // 📧 Notificar al profesor
    const professor = course.professor as any;
    if (professor?.email) {
      try {
        const attachmentInfo = deliveryFileName ? `\n📎 Archivo: ${deliveryFileName}` : '';
        
        await resend.emails.send({
          from: 'Aula Virtual <noreply@atutiempo.com.ar>',
          to: professor.email,
          subject: `📬 Nueva entrega en: ${course.title}`,
          html: `
            <div style="font-family: sans-serif; background: #0f172a; color: #f1f5f9; padding: 20px; border-radius: 8px;">
              <h2 style="color: #f59e0b;">📬 Nueva Entrega de Alumno</h2>
              <p>Hola <strong>${professor.name}</strong>,</p>
              <p>El alumno <strong>${studentName}</strong> ha entregado una resolución.${attachmentInfo}</p>
              <div style="background: #1e293b; padding: 15px; border-left: 4px solid #f59e0b; margin: 20px 0;">
                <strong>Curso:</strong> ${course.title}<br>
                <strong>Módulo:</strong> ${moduleId}
              </div>
            </div>
          `
        });
        console.log('📧 Email enviado al profesor');
      } catch (emailError) {
        console.error('⚠️ Error enviando email (no crítico):', emailError);
      }
    }
    

    return NextResponse.json({ success: true, submission: newSubmission }, { status: 201 });
  } catch (error: any) {
    console.error('💥 ERROR en POST submissions:', error.message);
    console.error('Nombre del error:', error.name);
    
    return NextResponse.json({ 
      error: 'Error interno', 
      details: error.message
    }, { status: 500 });
  }
}

// ✅ PUT: Actualizar estado
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string; moduleId: string; submissionId: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { submissionId } = await params;
    const body = await req.json();
    const { status, feedback } = body;

    const submission = await Submission.findById(submissionId).populate('studentId', 'name email');
    if (!submission) return NextResponse.json({ error: 'Entrega no encontrada' }, { status: 404 });

    submission.status = status;
    submission.feedback = feedback || '';
    await submission.save();

    const student = submission.studentId as any;
    if (student?.email) {
      const isApproved = status === 'aprobado';
      
      await resend.emails.send({
        from: 'Aula Virtual <noreply@atutiempo.com.ar>',
        to: student.email,
        subject: `📚 Tu entrega ha sido ${isApproved ? 'Aprobada' : 'Revisada'}`,
        html: `
          <div style="font-family: sans-serif; background: #0f172a; color: #f1f5f9; padding: 20px; border-radius: 8px;">
            <h2 style="color: ${isApproved ? '#10b981' : '#f43f5e'}">${isApproved ? '¡Aprobada! 🎉' : 'Requiere ajustes ⚠️'}</h2>
            <p>Hola <strong>${student.name}</strong>,</p>
            <p>Tu profesor ha revisado tu entrega.</p>
            <div style="background: #1e293b; padding: 15px; border-left: 4px solid ${isApproved ? '#10b981' : '#f43f5e'}; margin: 20px 0;">
              <strong>Devolución:</strong><br>"${feedback || 'Sin comentarios adicionales.'}"
            </div>
          </div>
        `
      });
    }

    return NextResponse.json({ success: true, submission });
  } catch (error: any) {
    console.error('Error en PUT submissions:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}