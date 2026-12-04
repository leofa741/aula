import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Suggestion from '@/app/models/Suggestion';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { category, message } = body;

    if (!message || message.trim() === '') {
      return NextResponse.json({ error: 'El mensaje es obligatorio' }, { status: 400 });
    }

    if (!category) {
      return NextResponse.json({ error: 'La categoría es obligatoria' }, { status: 400 });
    }

    const newSuggestion = await Suggestion.create({
      studentId: session.user.id,
      studentName: session.user.name || 'Usuario',
      studentEmail: session.user.email || 'sin-email@ejemplo.com',
      category: category, // ✅ Guardamos la categoría
      message: message.trim(),
      isRead: false,
    });

    return NextResponse.json({ success: true, suggestion: newSuggestion }, { status: 201 });
  } catch (error: any) {
    console.error('💥 Error al crear sugerencia:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}
// ✅ GET: Obtener sugerencias
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const role = (session.user as any).role || 'alumno';
    const isStaff = ['admin', 'superadmin', 'profesor'].includes(role);

    let query: any = {};
    if (!isStaff) {
      query = { studentId: session.user.id };
    }

    const suggestions = await Suggestion.find(query).sort({ createdAt: -1 }).lean(); 
    
    // 🆕 Calculamos cuántas están sin leer SOLO para el staff
    let unreadCount = 0;
    if (isStaff) {
      unreadCount = suggestions.filter((s: any) => !s.isRead).length;
    }
      
    return NextResponse.json({ 
      success: true, 
      suggestions, 
      unreadCount // 🆕 Enviamos este dato al frontend
    }, { status: 200 });
  } catch (error: any) {
    console.error('💥 Error al obtener sugerencias:', error);
    return NextResponse.json({ error: 'Error interno del servidor', details: error.message }, { status: 500 });
  }
}