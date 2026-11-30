import { NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import DiagAttempt from '@/app/models/DiagAttempt';
import { getUser } from '@/app/lib/diagAuth';
import { SUBJECTS } from '@/app/lib/diagConfig';

export async function GET() {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const counts: { _id: string; n: number }[] = await DiagQuestion.aggregate([
      { $match: { active: true } },
      { $group: { _id: '$subject', n: { $sum: 1 } } },
    ]);
    const open = await DiagAttempt.find({ student: user.id, status: 'en_curso' }).select('subject').lean();
    const inProgress = new Set((open as unknown as { subject: string }[]).map((a) => a.subject));
    const subjects = SUBJECTS.map((s) => ({
      ...s,
      questionCount: counts.find((c) => c._id === s.id)?.n ?? 0,
      inProgress: inProgress.has(s.id),
    }));
    return NextResponse.json({ success: true, subjects });
  } catch (error) {
    console.error('Error en subjects:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
