import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import Notebook from '@/app/models/Notebook';
import { fail, getUser, readJson } from '@/features/case-studio/ai/http';
import { ClaudeError, callText, fastModel, type ClaudeMessage } from '@/features/case-studio/ai/claude';
import { createMeter, getAllowance, guard } from '@/features/case-studio/ai/access';
import { QA_SYSTEM, sourcesBlock } from '@/features/case-studio/ai/prompts';
import type { NotebookSource } from '@/features/case-studio/ai/types';

export const runtime = 'nodejs';
export const maxDuration = 120;

const RUNS_PER_HOUR = 40;

// ✅ POST { id, question, history? } - Pregunta sobre las fuentes del cuaderno (estilo NotebookLM)
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const { body, error } = await readJson(req, 60_000);
    if (error) return error;
    const question = String(body?.question ?? '').trim().slice(0, 1500);
    if (!question) return fail('Escribe una pregunta', 400);
    if (!mongoose.isValidObjectId(body?.id)) return fail('ID de cuaderno requerido', 400);

    const nb: any = await Notebook.findOne({ _id: body.id, owner: user.id });
    if (!nb) return fail('Cuaderno no encontrado', 404);
    const sources: NotebookSource[] = Array.isArray(nb.sources) ? nb.sources : [];
    if (!sources.length) return fail('Agrega fuentes al cuaderno para poder preguntar.', 400);

    const blocked = guard(await getAllowance(req, user), 'ask');
    if (blocked) return blocked;

    const hourAgo = Date.now() - 3_600_000;
    const recent = (nb.runs ?? []).filter((d: Date) => new Date(d).getTime() > hourAgo);
    if (recent.length >= RUNS_PER_HOUR) return fail('Alcanzaste el límite de consultas por hora. Reintenta más tarde.', 429);
    await Notebook.updateOne({ _id: nb._id }, { $set: { runs: [...recent, new Date()].slice(-60) } });

    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-6).map((m: any) => ({ role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, 4000) }));
    // La conversación debe alternar roles y empezar por el usuario
    const merged: { role: 'user' | 'assistant'; content: string }[] = [];
    for (const t of [...history, { role: 'user' as const, content: question }]) {
      const last = merged[merged.length - 1];
      if (last && last.role === t.role) last.content += `\n\n${t.content}`;
      else merged.push({ ...t });
    }
    while (merged[0].role !== 'user') merged.shift();
    merged[0].content = `${sourcesBlock(sources)}\n\nPregunta: ${merged[0].content}`;
    const messages: ClaudeMessage[] = merged;
    const meter = createMeter(user.id, String(nb._id), 'ask');
    let answer: string;
    try {
      answer = await callText({ system: QA_SYSTEM, messages, maxTokens: 2000, timeoutMs: 100_000, model: fastModel(), onUsage: meter.onUsage });
    } finally {
      await meter.flush();
    }
    return NextResponse.json({ answer });
  } catch (error) {
    if (error instanceof ClaudeError) return fail(error.message, error.status);
    console.error('Error al preguntar al cuaderno:', error);
    return fail('Error al consultar el cuaderno', 500);
  }
}
