import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import DiagAttempt from '@/app/models/DiagAttempt';
import { getUser } from '@/app/lib/diagAuth';
import { MAX_QUESTIONS, SUBJECT_IDS } from '@/app/lib/diagConfig';
import { advance, publicQuestion, toLite } from '@/app/lib/diagEngine';

/* eslint-disable @typescript-eslint/no-explicit-any */

// GET: mis intentos (los más nuevos primero)
export async function GET() {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const attempts = await DiagAttempt.find({ student: user.id })
      .sort({ startedAt: -1 })
      .limit(50)
      .lean();
    return NextResponse.json({ success: true, attempts: (attempts as any[]).map(toLite) });
  } catch (error) {
    console.error('Error al listar intentos:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

// POST: empieza un intento o retoma el que está en curso de esa materia
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { subject, startLevel } = await req.json();
    if (!SUBJECT_IDS.includes(subject)) {
      return NextResponse.json({ error: 'Materia inválida' }, { status: 400 });
    }

    const pool = (await DiagQuestion.find({ subject, active: true }).lean()) as any[];
    if (!pool.length) {
      return NextResponse.json({ error: 'Todavía no hay preguntas cargadas para esta materia.' }, { status: 400 });
    }

    let attempt: any = await DiagAttempt.findOne({ student: user.id, subject, status: 'en_curso' });
    if (!attempt) {
      const level = [1, 2, 3].includes(Number(startLevel)) ? Number(startLevel) : 1;
      attempt = new DiagAttempt({
        student: user.id,
        subject,
        startLevel: level,
        currentLevel: level,
        maxQuestions: Math.min(MAX_QUESTIONS, pool.length),
        answers: [],
      });
    }

    // Si ya tenía una pregunta abierta, se la devolvemos igual (no se re-sortea al recargar).
    let current = attempt.pending ? pool.find((q) => String(q._id) === String(attempt.pending)) : null;
    if (!current) current = advance(attempt, pool);
    await attempt.save();

    return NextResponse.json(
      { success: true, attempt: toLite(attempt), question: current ? publicQuestion(current) : null },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error al iniciar intento:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
