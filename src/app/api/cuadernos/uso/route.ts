import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import { fail, getUser } from '@/features/case-studio/ai/http';
import { getAllowance, publicAllowance } from '@/features/case-studio/ai/access';

export const runtime = 'nodejs';

// ✅ GET - Estado del plan del usuario: acceso, consumo y precio vigente
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    return NextResponse.json(publicAllowance(await getAllowance(req, user)));
  } catch (error) {
    console.error('Error en GET uso de cuadernos:', error);
    return fail('Error al consultar el plan', 500);
  }
}
