import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import { getUser, isStaff } from '@/app/lib/diagAuth';
import { seedDocs } from '@/app/lib/diagSeed';

// POST: inserta las preguntas de ejemplo solo en las materias que todavía no tienen ninguna.
export async function POST() {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    if (!isStaff(user)) return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });

    const docs = seedDocs(user.id);
    const subjects = [...new Set(docs.map((d) => d.subject))];
    let inserted = 0;

    for (const subject of subjects) {
      if ((await DiagQuestion.countDocuments({ subject })) > 0) continue;
      const res = await DiagQuestion.insertMany(docs.filter((d) => d.subject === subject));
      inserted += res.length;
    }
    return NextResponse.json({ success: true, inserted });
  } catch (error) {
    console.error('Error en seed:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
