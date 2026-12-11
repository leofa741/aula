import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/app/lib/mongoose';
import { fail, getUser } from '@/features/case-studio/ai/http';
import { LIMITS } from '@/features/case-studio/ai/types';
import { ClaudeError, transcribePdf } from '@/features/case-studio/ai/claude';
import { docxToText } from '@/features/case-studio/ai/docx';
import { createMeter, getAllowance, guard } from '@/features/case-studio/ai/access';

export const runtime = 'nodejs';
export const maxDuration = 300;

const TEXT_EXT = /\.(txt|md|markdown|csv|json|xml|html?|yml|yaml|puml|sql)$/i;

// ✅ POST (multipart: file) - Extrae el texto de un documento subido. No guarda nada: el cliente lo añade al cuaderno.
export async function POST(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);

    await connectDB();
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Falta el archivo', 400);
    if (file.size > LIMITS.maxUploadBytes) return fail(`El archivo supera ${LIMITS.maxUploadBytes / 1024 / 1024} MB`, 413);

    const name = file.name.slice(0, 120) || 'documento';
    const buf = Buffer.from(await file.arrayBuffer());
    let text: string;
    if (/\.pdf$/i.test(name) || file.type === 'application/pdf') {
      if (buf.subarray(0, 5).toString() !== '%PDF-') return fail('El archivo no es un PDF válido', 400);
      const blocked = guard(await getAllowance(req, user), 'pdf');
      if (blocked) return blocked;
      const meter = createMeter(user.id, null, 'pdf');
      try {
        text = await transcribePdf(buf.toString('base64'), meter.onUsage);
      } finally {
        await meter.flush();
      }
    } else if (/\.docx$/i.test(name)) {
      text = docxToText(buf);
    } else if (TEXT_EXT.test(name) || file.type.startsWith('text/')) {
      text = buf.toString('utf8');
    } else {
      return fail('Formato no admitido. Usa PDF, DOCX, TXT o Markdown, o pega el texto directamente.', 415);
    }

    text = text.replace(/\u0000/g, '').trim();
    if (text.length < 20) return fail('No se pudo extraer texto del documento (¿es una imagen escaneada?).', 422);
    const truncated = text.length > LIMITS.maxCharsPerSource;
    if (truncated) text = text.slice(0, LIMITS.maxCharsPerSource);
    return NextResponse.json({ name, text, chars: text.length, truncated });
  } catch (error) {
    if (error instanceof ClaudeError) return fail(error.message, error.status);
    console.error('Error al procesar la fuente:', error);
    return fail(error instanceof Error && /docx/i.test(error.message) ? error.message : 'No se pudo procesar el documento', 500);
  }
}
