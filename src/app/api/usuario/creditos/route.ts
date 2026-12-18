import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
// ✅ 1. Importamos también la interfaz IUser junto con el modelo
import User, { IUser } from '@/app/models/User'; 
import { getUser } from '@/features/case-studio/ai/http';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    // ✅ 2. Forzamos a TypeScript a entender que el resultado de .lean() es IUser | null
    const userData = await User.findOne({ email: user.email })
      .select('creditosDiagramas')
      .lean() as IUser | null;

    // ✅ 3. Usamos '??' (nullish coalescing) que es más seguro para números que '||'
    return NextResponse.json({ 
      creditosDiagramas: userData?.creditosDiagramas ?? 0 
    });
  } catch (error) {
    console.error('Error al obtener créditos:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}