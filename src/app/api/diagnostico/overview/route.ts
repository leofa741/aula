import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagAttempt from '@/app/models/DiagAttempt';
import { getUser, isStaff, studentName } from '@/app/lib/diagAuth';
import { SUBJECT_IDS } from '@/app/lib/diagConfig';

/* eslint-disable @typescript-eslint/no-explicit-any */

// GET ?subject=poo → último resultado de cada alumno + temas más flojos del grupo
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    if (!isStaff(user)) return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });

    const subject = req.nextUrl.searchParams.get('subject') ?? '';
    if (!SUBJECT_IDS.includes(subject)) {
      return NextResponse.json({ error: 'Materia inválida' }, { status: 400 });
    }

    const attempts = (await DiagAttempt.find({ subject, status: 'finalizado' })
      .sort({ finishedAt: -1 })
      .populate('student', 'name lastName email')
      .lean()) as any[];

    // Quedamos con el intento más reciente de cada alumno y contamos cuántos hizo.
    const latest = new Map<string, any>();
    const counts = new Map<string, number>();
    for (const a of attempts) {
      if (!a.student) continue;
      const sid = String(a.student._id);
      counts.set(sid, (counts.get(sid) ?? 0) + 1);
      if (!latest.has(sid)) latest.set(sid, a);
    }

    const students = [...latest.entries()].map(([sid, a]) => ({
      studentId: sid,
      name: studentName(a.student),
      email: a.student.email ?? '',
      attemptId: String(a._id),
      percent: a.result?.percent ?? 0,
      nivel: a.result?.nivel ?? '',
      finishedAt: a.finishedAt,
      attempts: counts.get(sid) ?? 1,
    }));

    // Agregado por tema sobre los últimos intentos
    const agg = new Map<string, { sum: number; n: number; dominado: number; enCamino: number; reforzar: number }>();
    for (const a of latest.values()) {
      for (const t of a.result?.topics ?? []) {
        const x = agg.get(t.topic) ?? { sum: 0, n: 0, dominado: 0, enCamino: 0, reforzar: 0 };
        x.sum += t.score;
        x.n += 1;
        if (t.status === 'dominado') x.dominado++;
        else if (t.status === 'en_camino') x.enCamino++;
        else x.reforzar++;
        agg.set(t.topic, x);
      }
    }
    const topics = [...agg.entries()]
      .map(([topic, x]) => ({
        topic,
        students: x.n,
        avg: Math.round(x.sum / x.n),
        dominado: x.dominado,
        enCamino: x.enCamino,
        reforzar: x.reforzar,
      }))
      .sort((a, b) => a.avg - b.avg);

    const totals = {
      students: students.length,
      avg: students.length ? Math.round(students.reduce((s, x) => s + x.percent, 0) / students.length) : 0,
      byNivel: {
        Inicial: students.filter((s) => s.nivel === 'Inicial').length,
        Intermedio: students.filter((s) => s.nivel === 'Intermedio').length,
        Avanzado: students.filter((s) => s.nivel === 'Avanzado').length,
      },
    };

    return NextResponse.json({ success: true, students, topics, totals });
  } catch (error) {
    console.error('Error en overview:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
