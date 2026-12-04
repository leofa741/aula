import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';
import mongoose from 'mongoose';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; moduleId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !['admin', 'superadmin', 'profesor', 'professor'].includes(session.user.role)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const { studentId } = await req.json();
    // ✅ NORMALIZACIÓN: Limpiamos el ID antes de guardarlo
    const cleanStudentId = String(studentId).trim();
    
    await connectDB();

    let arrayFilter: any;
    if (mongoose.Types.ObjectId.isValid(params.moduleId)) {
      arrayFilter = { 'elem._id': new mongoose.Types.ObjectId(params.moduleId) };
    } else {
      arrayFilter = { 'elem.order': Number(params.moduleId) };
    }

    const updateQuery = {
      $addToSet: { 'modules.$[elem].unlockedFor': cleanStudentId }
    };

    const result = await Course.findOneAndUpdate(
      { _id: params.id },
      updateQuery,
      { 
        new: true,
        arrayFilters: [arrayFilter],
        runValidators: true
      }
    );

    if (!result) {
      return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Módulo habilitado correctamente' 
    });
  } catch (error) {
    console.error('Error al desbloquear módulo:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}