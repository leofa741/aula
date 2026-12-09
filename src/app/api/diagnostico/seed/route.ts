import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import { getUser, isStaff } from '@/app/lib/diagAuth';
import { seedDocs } from '@/app/lib/diagSeed';



// POST: carga el banco de ejemplo (5 materias, 12 preguntas cada una).
// Solo inserta las preguntas que todavía no existen, así que se puede ejecutar
// varias veces sin duplicar nada y sin tocar las preguntas que cargaste vos.
export async function POST() {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    if (!isStaff(user)) return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });

    const docs = seedDocs(user.id);
    const subjects = [...new Set(docs.map((d) => d.subject))];
    let inserted = 0;
    let skipped = 0;

    for (const subject of subjects) {
      const existing = (await DiagQuestion.find({ subject }).select('prompt code').lean()) as unknown as {
        prompt: string;
        code?: string;
      }[];
      // Una pregunta es "la misma" si coinciden enunciado y código
      // (varias comparten enunciado, como "¿Qué imprime este código?").
      const key = (prompt: string, code?: string) => `${prompt.trim()}||${(code ?? '').trim()}`;
      const have = new Set(existing.map((e) => key(e.prompt, e.code)));

      const mine = docs.filter((d) => d.subject === subject);
      const missing = mine.filter((d) => !have.has(key(d.prompt, d.code)));
      skipped += mine.length - missing.length;

      if (missing.length) {
        const res = await DiagQuestion.insertMany(missing);
        inserted += res.length;
      }
    }

    return NextResponse.json({ success: true, inserted, skipped });
  } catch (error) {
    console.error('Error en seed:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}