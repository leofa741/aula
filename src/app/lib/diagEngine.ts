import {
  nivelFromPercent,
  statusFromScore,
  type AttemptLite,
  type AttemptResult,
  type PublicQuestion,
  type QuestionType,
} from './diagConfig';

/* eslint-disable @typescript-eslint/no-explicit-any */

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Lo que ve el alumno: nunca incluye la respuesta correcta ni la explicación. */
export function publicQuestion(q: any): PublicQuestion {
  return {
    id: String(q._id),
    topic: q.topic,
    type: q.type as QuestionType,
    prompt: q.prompt,
    code: q.code || '',
    options: shuffle((q.options as any[]).map((o) => ({ id: o.id, text: o.text }))),
  };
}

export const nextLevel = (level: number, correct: boolean) =>
  Math.min(3, Math.max(1, level + (correct ? 1 : -1)));

/**
 * Elige la próxima pregunta:
 * 1) del nivel objetivo (o el más cercano si no quedan),
 * 2) del tema menos preguntado hasta ahora (para cubrir todo el temario),
 * 3) al azar entre los empates.
 */
export function pickNext(pool: any[], answers: any[], level: number): any | null {
  const asked = new Set(answers.map((a) => String(a.question)));
  const left = pool.filter((q) => !asked.has(String(q._id)));
  if (!left.length) return null;

  const topicCount = new Map<string, number>();
  answers.forEach((a) => topicCount.set(a.topic, (topicCount.get(a.topic) ?? 0) + 1));

  const minDist = Math.min(...left.map((q) => Math.abs(q.level - level)));
  const near = left.filter((q) => Math.abs(q.level - level) === minDist);
  const minTopic = Math.min(...near.map((q) => topicCount.get(q.topic) ?? 0));
  const best = near.filter((q) => (topicCount.get(q.topic) ?? 0) === minTopic);
  return best[Math.floor(Math.random() * best.length)];
}

/** Puntaje por tema ponderado por dificultad: acertar una pregunta difícil vale más. */
export function computeResult(answers: any[]): AttemptResult {
  const byTopic = new Map<string, { total: number; correct: number; w: number; wOk: number }>();
  let w = 0;
  let wOk = 0;

  for (const a of answers) {
    const t = byTopic.get(a.topic) ?? { total: 0, correct: 0, w: 0, wOk: 0 };
    t.total++;
    t.w += a.level;
    w += a.level;
    if (a.correct) {
      t.correct++;
      t.wOk += a.level;
      wOk += a.level;
    }
    byTopic.set(a.topic, t);
  }

  const topics = [...byTopic.entries()]
    .map(([topic, t]) => {
      const score = Math.round((t.wOk / t.w) * 100);
      return { topic, total: t.total, correct: t.correct, score, status: statusFromScore(score) };
    })
    .sort((a, b) => a.score - b.score);

  const percent = w ? Math.round((wOk / w) * 100) : 0;
  const weak = topics.filter((t) => t.status === 'reforzar').map((t) => t.topic);
  const mid = topics.filter((t) => t.status === 'en_camino').map((t) => t.topic);

  return { percent, nivel: nivelFromPercent(percent), topics, recommended: weak.length ? weak : mid };
}

export function finish(attempt: any) {
  attempt.status = 'finalizado';
  attempt.pending = null;
  attempt.finishedAt = new Date();
  attempt.result = computeResult(attempt.answers);
}

/** Deja lista la siguiente pregunta, o cierra el intento si ya no hay más. */
export function advance(attempt: any, pool: any[]): any | null {
  if (attempt.answers.length >= attempt.maxQuestions) {
    finish(attempt);
    return null;
  }
  const next = pickNext(pool, attempt.answers, attempt.currentLevel);
  if (!next) {
    finish(attempt);
    return null;
  }
  attempt.pending = next._id;
  return next;
}

export function toLite(a: any): AttemptLite {
  const o = typeof a.toObject === 'function' ? a.toObject() : a;
  return {
    id: String(o._id),
    subject: o.subject,
    status: o.status,
    startLevel: o.startLevel,
    answered: o.answers?.length ?? 0,
    maxQuestions: o.maxQuestions,
    startedAt: o.startedAt,
    finishedAt: o.finishedAt,
    result: o.result?.nivel ? o.result : undefined,
  };
}
