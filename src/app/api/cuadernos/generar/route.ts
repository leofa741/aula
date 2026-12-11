import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/app/lib/mongoose';
import Notebook from '@/app/models/Notebook';
import UseCaseProject from '@/app/models/UseCaseProject';
import { fail, getUser, readJson } from '@/features/case-studio/ai/http';
import { ClaudeError, callTool } from '@/features/case-studio/ai/claude';
import { ANALYSIS_TOOL, ER_TOOL } from '@/features/case-studio/ai/schemas';
import { ANALYSIS_SYSTEM, ER_SYSTEM, analysisPrompt, erPrompt } from '@/features/case-studio/ai/prompts';
import { applyEr, buildProject } from '@/features/case-studio/ai/build';
import { cleanSettings } from '@/features/case-studio/ai/validate';
import { createMeter, getAllowance, guard } from '@/features/case-studio/ai/access';
import { normalizeProject, serializeProject } from '@/features/case-studio/model/normalize';
import type { Analysis, NotebookSource } from '@/features/case-studio/ai/types';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_PROJECTS = 30;
const RUNS_PER_HOUR = 12;

const summarize = (d: any) => ({
  useCases: d.useCases.nodes.filter((n: any) => n?.type === 'useCase').length,
  requirements: d.requirements.length,
  classes: d.classes.classes.length,
  sequences: d.sequences.length,
  entities: d.er.entities.length,
});

/**
 * POST { id, stage: 'analysis' }            → crea un proyecto nuevo con casos de uso, requisitos, clases y secuencias
 * POST { id, stage: 'er', projectId }       → añade al proyecto el modelo entidad-relación y las clases derivadas
 */
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const user = await getUser(req);
    if (!user) return fail('No autorizado', 401);
    const { body, error } = await readJson(req, 20_000);
    if (error) return error;
    const { id, stage } = body ?? {};
    if (!mongoose.isValidObjectId(id)) return fail('ID de cuaderno requerido', 400);
    if (stage !== 'analysis' && stage !== 'er') return fail('Etapa inválida', 400);

    const nb: any = await Notebook.findOne({ _id: id, owner: user.id });
    if (!nb) return fail('Cuaderno no encontrado', 404);
    const sources: NotebookSource[] = Array.isArray(nb.sources) ? nb.sources : [];
    const settings = cleanSettings(nb.settings);
    if (sources.reduce((n, s) => n + (s.text?.length ?? 0), 0) < 200) return fail('Agrega al menos un documento con el enunciado del proyecto (mínimo unas pocas oraciones).', 400);

    const blocked = guard(await getAllowance(req, user), stage);
    if (blocked) return blocked;

    // Límite de uso para controlar el costo de la IA
    const hourAgo = Date.now() - 3_600_000;
    const recent = (nb.runs ?? []).filter((d: Date) => new Date(d).getTime() > hourAgo);
    if (recent.length >= RUNS_PER_HOUR) return fail('Alcanzaste el límite de generaciones por hora para este cuaderno. Reintenta más tarde.', 429);
    await Notebook.updateOne({ _id: id }, { $set: { runs: [...recent, new Date()].slice(-30) } });

    const meter = createMeter(user.id, String(nb._id), stage);
    try {
    if (stage === 'analysis') {
      if ((await UseCaseProject.countDocuments({ owner: user.id })) >= MAX_PROJECTS) return fail(`Llegaste al máximo de ${MAX_PROJECTS} proyectos. Borra alguno para generar otro.`, 400);
      const raw = await callTool({ system: ANALYSIS_SYSTEM, tool: ANALYSIS_TOOL, maxTokens: 16000, messages: [{ role: 'user', content: analysisPrompt(sources, settings) }], onUsage: meter.onUsage });
      const { project, analysis, stats } = buildProject(raw, settings, nb.name);
      const data = serializeProject(project);
      const created = await UseCaseProject.create({ owner: user.id, name: project.meta.name.slice(0, 120), data, summary: summarize(data) });
      await Notebook.updateOne({ _id: id }, { $set: { analysis }, $push: { projectIds: { $each: [created._id], $slice: -30 } } });
      return NextResponse.json({ projectId: created._id, stats });
    }

    // stage === 'er'
    const projectId = body.projectId;
    if (!mongoose.isValidObjectId(projectId) || !(nb.projectIds ?? []).some((p: any) => String(p) === String(projectId))) return fail('Proyecto inválido para este cuaderno', 400);
    const analysis: Analysis | null = nb.analysis ?? null;
    if (!analysis) return fail('Primero genera el análisis del proyecto.', 400);
    const doc: any = await UseCaseProject.findOne({ _id: projectId, owner: user.id });
    if (!doc) return fail('Proyecto no encontrado', 404);

    const raw = await callTool({ system: ER_SYSTEM, tool: ER_TOOL, maxTokens: 12000, messages: [{ role: 'user', content: erPrompt(sources, analysis, settings) }], onUsage: meter.onUsage });
    const next = applyEr(normalizeProject(doc.data), raw);
    const data = serializeProject(next.project);
    await UseCaseProject.updateOne({ _id: projectId, owner: user.id }, { $set: { data, summary: summarize(data) } });
    return NextResponse.json({ projectId, entities: next.entities, relationships: next.relationships, classes: data.classes.classes.length });
    } finally {
      await meter.flush();
    }
  } catch (error) {
    if (error instanceof ClaudeError) return fail(error.message, error.status);
    if (error instanceof Error && /^(La IA|No se)/.test(error.message)) return fail(error.message, 422);
    console.error('Error al generar con IA:', error);
    return fail('Error al generar el proyecto', 500);
  }
}
