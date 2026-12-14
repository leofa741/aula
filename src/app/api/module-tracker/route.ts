import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import connectDB from '@/app/lib/mongoose';
import ModuleTracker from '@/app/models/ModuleTracker';

connectDB();

interface DecodedToken {
  id: string;
  role: string;
  email: string;
}

function getTokenFromRequest(req: NextRequest): string | null {
  return req.headers.get('Authorization')?.split(' ')[1] || null;
}

// ✅ POST: Registrar que un alumno entró a un módulo
export async function POST(req: NextRequest) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) return NextResponse.json({ message: 'No autorizado' }, { status: 401 });

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as DecodedToken;
    
    const body = await req.json();
    const { moduleName, modulePath } = body;

    if (!moduleName || !modulePath) {
      return NextResponse.json({ message: 'Datos incompletos' }, { status: 400 });
    }

    await ModuleTracker.create({
      userId: decoded.id,
      userEmail: decoded.email,
      moduleName,
      modulePath,
    });

    return NextResponse.json({ message: 'Visita registrada' }, { status: 201 });
  } catch (error) {
    console.error('Error en POST ModuleTracker:', error);
    return NextResponse.json({ message: 'Error al registrar la visita' }, { status: 500 });
  }
}

// ✅ GET: Obtener el historial de visitas (SOLO STAFF)
export async function GET(req: NextRequest) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) return NextResponse.json({ message: 'No autorizado' }, { status: 401 });

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as DecodedToken;
    
    // 🔒 Seguridad: Solo admin, superadmin y profesor pueden ver esto
    if (!['admin', 'superadmin', 'profesor'].includes(decoded.role)) {
      return NextResponse.json({ message: 'Acceso denegado: Solo personal autorizado' }, { status: 403 });
    }

    // 🆕 1. Leer parámetros de la URL
    const { searchParams } = new URL(req.url);
    const limitParam = searchParams.get('limit');
    const skipParam = searchParams.get('skip');
    const searchParam = searchParams.get('search');

    // 🆕 2. Definir límites seguros (máximo 500 por petición para no saturar el servidor)
    const limit = limitParam ? Math.min(parseInt(limitParam, 10), 500) : 100;
    const skip = skipParam ? parseInt(skipParam, 10) : 0;

    // 🆕 3. Crear un objeto de consulta (si hay búsqueda, filtramos en la BD)
    const query: any = {};
    if (searchParam) {
      query.moduleName = { $regex: searchParam, $options: 'i' }; // Búsqueda insensible a mayúsculas
    }

    // 🆕 4. Ejecutar la consulta con skip, limit y sort
    const visits = await ModuleTracker.find(query)
      .sort({ visitedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('userEmail moduleName modulePath visitedAt');

    return NextResponse.json(visits);
  } catch (error) {
    console.error('Error en GET ModuleTracker:', error);
    return NextResponse.json({ message: 'Error al obtener el historial' }, { status: 500 });
  }
}