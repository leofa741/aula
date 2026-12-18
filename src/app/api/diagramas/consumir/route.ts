import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import User, { IUser } from '@/app/models/User'; // <-- Importar IUser
import { getUser } from '@/features/case-studio/ai/http';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const updatedUser = await User.findOneAndUpdate(
      { email: user.email, creditosDiagramas: { $gt: 0 } },
      { $inc: { creditosDiagramas: -1 } },
      { new: true }
    ).lean() as IUser | null; // <-- Agregar esto

    if (!updatedUser) {
      return NextResponse.json({ error: 'No tienes créditos disponibles' }, { status: 403 });
    }

    return NextResponse.json({ 
      success: true, 
      creditosRestantes: updatedUser.creditosDiagramas ?? 0 
    });
  } catch (error) {
    console.error('Error al consumir crédito:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}