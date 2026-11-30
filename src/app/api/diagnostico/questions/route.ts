import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import DiagQuestion from '@/app/models/DiagQuestion';
import { getUser, isStaff, isValidId, type DiagUser } from '@/app/lib/diagAuth';
import { SUBJECT_IDS } from '@/app/lib/diagConfig';

/* eslint-disable @typescript-eslint/no-explicit-any */

async function requireStaff(): Promise<DiagUser | NextResponse> {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  if (!isStaff(user)) return NextResponse.json({ error: 'Permisos insuficientes' }, { status: 403 });
  return user;
}

/** Valida y normaliza el cuerpo. Devuelve { data } o { error }. */
function parseBody(b: any): { data?: any; error?: string } {
  if (!SUBJECT_IDS.includes(b?.subject)) return { error: 'Materia inválida' };
  const topic = String(b.topic ?? '').trim();
  const prompt = String(b.prompt ?? '').trim();
  if (!topic) return { error: 'El tema es obligatorio' };
  if (!prompt) return { error: 'El enunciado es obligatorio' };
  if (![1, 2, 3].includes(Number(b.level))) return { error: 'El nivel debe ser 1, 2 o 3' };
  if (!['choice', 'predict', 'bug'].includes(b.type)) return { error: 'Tipo de pregunta inválido' };

  const options = (Array.isArray(b.options) ? b.options : [])
    .map((o: any) => ({ id: String(o.id ?? '').trim(), text: String(o.text ?? '').trim() }))
    .filter((o: any) => o.id && o.text);
  if (options.length < 2 || options.length > 5) return { error: 'Cargá entre 2 y 5 opciones con texto' };
  if (new Set(options.map((o: any) => o.id)).size !== options.length) return { error: 'Las opciones no pueden repetir su id' };
  if (!options.some((o: any) => o.id === b.correctId)) return { error: 'Marcá cuál es la opción correcta' };

  return {
    data: {
      subject: b.subject,
      topic,
      level: Number(b.level),
      type: b.type,
      prompt,
      code: String(b.code ?? ''),
      options,
      correctId: b.correctId,
      explanation: String(b.explanation ?? '').trim(),
      active: b.active !== false,
    },
  };
}

// GET ?subject=poo → incluye la respuesta correcta, por eso es solo para docentes
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const user = await requireStaff();
    if (user instanceof NextResponse) return user;

    const subject = req.nextUrl.searchParams.get('subject');
    const query: any = subject ? { subject } : {};
    const questions = await DiagQuestion.find(query).sort({ subject: 1, level: 1, createdAt: 1 }).lean();
    return NextResponse.json({ success: true, questions });
  } catch (error) {
    console.error('Error al listar preguntas:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await requireStaff();
    if (user instanceof NextResponse) return user;

    const { data, error } = parseBody(await req.json());
    if (error) return NextResponse.json({ error }, { status: 400 });

    const question = await DiagQuestion.create({ ...data, createdBy: user.id });
    return NextResponse.json({ success: true, question }, { status: 201 });
  } catch (error) {
    console.error('Error al crear pregunta:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectDB();
    const user = await requireStaff();
    if (user instanceof NextResponse) return user;

    const id = req.nextUrl.searchParams.get('id');
    if (!isValidId(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

    const { data, error } = parseBody(await req.json());
    if (error) return NextResponse.json({ error }, { status: 400 });

    const question = await DiagQuestion.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!question) return NextResponse.json({ error: 'Pregunta no encontrada' }, { status: 404 });
    return NextResponse.json({ success: true, question });
  } catch (error) {
    console.error('Error al editar pregunta:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await connectDB();
    const user = await requireStaff();
    if (user instanceof NextResponse) return user;

    const id = req.nextUrl.searchParams.get('id');
    if (!isValidId(id)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 });

    const deleted = await DiagQuestion.findByIdAndDelete(id);
    if (!deleted) return NextResponse.json({ error: 'Pregunta no encontrada' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al eliminar pregunta:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
