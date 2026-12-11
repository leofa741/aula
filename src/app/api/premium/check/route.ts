import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import { fail, getUser } from '@/features/case-studio/ai/http';
import { STAFF_ROLES, getModuleAccess, isValidModuleId } from '@/app/lib/premium';

// GET /api/premium/check?modulo=casos-de-uso → { tieneAcceso, desde, hasta, diasRestantes }
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const modulo = new URL(req.url).searchParams.get('modulo');
    if (!isValidModuleId(modulo)) return fail('Módulo inválido', 400);
    if (STAFF_ROLES.includes(user.role)) return NextResponse.json({ tieneAcceso: true, staff: true, desde: null, hasta: null, diasRestantes: null });
    const acc = await getModuleAccess(user.email, modulo);
    return NextResponse.json(acc);
  } catch (error) {
    console.error('Error en premium/check:', error);
    return fail('Error al verificar el acceso', 500);
  }

}
