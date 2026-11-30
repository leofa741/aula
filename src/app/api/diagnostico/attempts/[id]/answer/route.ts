import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import DiagAttempt from '@/app/models/DiagAttempt';
import { getUser, isValidId } from '@/app/lib/diagAuth';
import { advance, nextLevel, publicQuestion } from '@/app/lib/diagEngine';

/* eslint-disable @typescript-eslint/no-explicit-any */

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isValidId(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { questionId, chosen } = await req.json();

    // Solo el dueño puede responder, y solo mientras el intento está en curso.
    const attempt: any = await DiagAttempt.findOne({ _id: id, student: user.id });
    if (!attempt) return NextResponse.json({ error: 'Intento no encontrado' }, { status: 404 });
    if (attempt.status !== 'en_curso') {
      return NextResponse.json({ error: 'Este diagnóstico ya terminó' }, { status: 409 });
    }
    // Evita responder dos veces la misma pregunta o una que no es la actual.
    if (String(attempt.pending) !== String(questionId)) {
      return NextResponse.json({ error: 'Esa no es la pregunta actual' }, { status: 409 });
    }

    const q: any = await DiagQuestion.findById(questionId).lean();
    if (!q) return NextResponse.json({ error: 'La pregunta ya no existe' }, { status: 404 });
    if (!q.options.some((o: any) => o.id === chosen)) {
      return NextResponse.json({ error: 'Opción inválida' }, { status: 400 });
    }

    const correct = chosen === q.correctId;
    attempt.answers.push({ question: q._id, topic: q.topic, level: q.level, chosen, correct });
    attempt.currentLevel = nextLevel(attempt.currentLevel, correct);

    const pool = (await DiagQuestion.find({ subject: attempt.subject, active: true }).lean()) as any[];
    const next = advance(attempt, pool);
    await attempt.save();

    return NextResponse.json({
      success: true,
      correct,
      correctId: q.correctId,
      explanation: q.explanation || '',
      answered: attempt.answers.length,
      finished: attempt.status === 'finalizado',
      next: next ? publicQuestion(next) : null,
    });
  } catch (error) {
    console.error('Error al responder:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
