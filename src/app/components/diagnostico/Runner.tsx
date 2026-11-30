'use client';

import { useState } from 'react';
import { subjectLabel, type AnswerResponse, type AttemptLite, type PublicQuestion } from '@/app/lib/diagConfig';
import { api } from './api';
import QuestionCard from './QuestionCard';
import { btnGhost, btnPrimary } from './ui';

type Props = {
  attempt: AttemptLite;
  firstQuestion: PublicQuestion;
  onFinished: (attemptId: string) => void;
  onExit: () => void;
};

export default function Runner({ attempt, firstQuestion, onFinished, onExit }: Props) {
  const [q, setQ] = useState<PublicQuestion>(firstQuestion);
  const [answered, setAnswered] = useState(attempt.answered);
  const [chosen, setChosen] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const progress = Math.round((answered / attempt.maxQuestions) * 100);

  async function submit() {
    if (!chosen) return;
    setBusy(true);
    setError('');
    try {
      const res = await api<AnswerResponse>(`/api/diagnostico/attempts/${attempt.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ questionId: q.id, chosen }),
      });
      setFeedback(res);
      setAnswered(res.answered);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la respuesta');
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (!feedback) return;
    if (feedback.finished || !feedback.next) return onFinished(attempt.id);
    setQ(feedback.next);
    setChosen(null);
    setFeedback(null);
  }

  const isLast = feedback && (feedback.finished || !feedback.next);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{subjectLabel(attempt.subject)}</p>
          <p className="mt-1 text-sm text-slate-300">
            Pregunta {Math.min(answered + (feedback ? 0 : 1), attempt.maxQuestions)} de {attempt.maxQuestions}
          </p>
        </div>
        <button type="button" onClick={onExit} className={btnGhost}>
          Pausar y salir
        </button>
      </div>

      <div
        className="mb-6 h-1.5 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progreso del diagnóstico"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <QuestionCard q={q} chosen={chosen} feedback={feedback} disabled={busy} onChoose={setChosen} />

      {error && (
        <p role="alert" className="mt-4 text-sm text-rose-300">
          {error}
        </p>
      )}

      <div className="mt-6 flex justify-end">
        {!feedback ? (
          <button type="button" onClick={submit} disabled={!chosen || busy} className={btnPrimary}>
            {busy ? 'Guardando…' : 'Responder'}
          </button>
        ) : (
          <button type="button" onClick={next} className={btnPrimary}>
            {isLast ? 'Ver mi mapa de conocimientos' : 'Siguiente'}
          </button>
        )}
      </div>
    </div>
  );
}
