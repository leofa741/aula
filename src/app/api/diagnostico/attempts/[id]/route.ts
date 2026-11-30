import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import DiagAttempt from '@/app/models/DiagAttempt';
import { getUser, isStaff, isValidId, studentName } from '@/app/lib/diagAuth';
import { toLite } from '@/app/lib/diagEngine';

/* eslint-disable @typescript-eslint/no-explicit-any */

// GET: el dueño del intento o el personal docente pueden verlo
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isValidId(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const attempt = (await DiagAttempt.findById(id)
      .populate('student', 'name lastName email')
      .lean()) as any;
    if (!attempt) return NextResponse.json({ error: 'Intento no encontrado' }, { status: 404 });

    const ownerId = String(attempt.student?._id ?? attempt.student);
    if (ownerId !== user.id && !isStaff(user)) {
      return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });
    }

    // Repaso pregunta por pregunta (solo si ya terminó)
    let review: unknown[] = [];
    if (attempt.status === 'finalizado') {
      const qs = (await DiagQuestion.find({ _id: { $in: attempt.answers.map((a: any) => a.question) } }).lean()) as any[];
      const byId = new Map(qs.map((q) => [String(q._id), q]));
      review = attempt.answers
        .map((a: any) => {
          const q = byId.get(String(a.question));
          if (!q) return null; // la pregunta fue borrada del banco
          const text = (oid: string) => q.options.find((o: any) => o.id === oid)?.text ?? '';
          return {
            topic: a.topic,
            prompt: q.prompt,
            code: q.code || '',
            chosenText: text(a.chosen),
            correctText: text(q.correctId),
            correct: a.correct,
            explanation: q.explanation || '',
          };
        })
        .filter(Boolean);
    }

    const student = attempt.student && typeof attempt.student === 'object'
      ? { name: studentName(attempt.student), email: attempt.student.email ?? '' }
      : null;

    return NextResponse.json({ success: true, attempt: { ...toLite(attempt), student }, review });
  } catch (error) {
    console.error('Error al obtener intento:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
