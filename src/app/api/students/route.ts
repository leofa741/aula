   // app/api/students/route.ts
// app/api/students/route.ts
import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose'; // Asegúrate de que esta ruta sea la correcta
import User from '@/app/models/User';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';



export async function GET() {

   const session = await getServerSession(authOptions);
  
    if (!session || !["admin", "superadmin"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  
  try {
    await connectDB();
    
    // Buscamos todos los usuarios con rol de estudiante, excluyendo la contraseña
    const students = await User.find({ role: 'alumno' }).select('-password');
    
    return NextResponse.json({ students }, { status: 200 });
  } catch (error) {
    console.error('Error al obtener estudiantes:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}