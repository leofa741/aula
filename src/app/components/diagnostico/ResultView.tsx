'use client';

import { useEffect, useState } from 'react';
import { subjectLabel, type AttemptLite, type ReviewItem } from '@/app/lib/diagConfig';
import { api, fmtDate } from './api';
import ResultMap from './ResultMap';
import { btnGhost, card } from './ui';

type Detail = { attempt: AttemptLite & { student: { name: string; email: string } | null }; review: ReviewItem[] };

type Props = { attemptId: string; onBack: () => void; backLabel?: string };

export default function ResultView({ attemptId, onBack, backLabel = 'Volver' }: Props) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setData(null);
    api<Detail>(`/api/diagnostico/attempts/${attemptId}`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [attemptId]);

  if (error) return <p role="alert" className="text-rose-300">{error}</p>;
  if (!data) return <p className="text-slate-400">Cargando resultado…</p>;

  const { attempt, review } = data;
  const r = attempt.result;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button type="button" onClick={onBack} className={btnGhost}>
        ← {backLabel}
      </button>

      <header className={`${card} p-6 sm:p-8`}>
        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Tu mapa de conocimientos</p>
        <h2 className="mt-1 text-2xl font-bold text-white">{subjectLabel(attempt.subject)}</h2>
        <p className="mt-1 text-sm text-slate-400">
          {attempt.student ? `${attempt.student.name} · ` : ''}
          {fmtDate(attempt.finishedAt)}
        </p>

        {r ? (
          <div className="mt-5 flex flex-wrap items-center gap-6">
            <div>
              <p className="text-4xl font-bold text-white">{r.percent}%</p>
              <p className="text-xs text-slate-500">resultado ponderado</p>
            </div>
            <div>
              <p className="text-lg font-semibold text-violet-300">Nivel {r.nivel}</p>
              <p className="text-xs text-slate-500">
                {attempt.answered} preguntas · empezó en nivel {attempt.startLevel}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-amber-300">Este diagnóstico todavía no terminó.</p>
        )}
      </header>

      {r && (
        <>
          <section className={`${card} p-6 sm:p-8`}>
            <h3 className="mb-5 text-lg font-semibold text-white">Por tema</h3>
            <ResultMap result={r} />
          </section>

          {r.recommended.length > 0 && (
            <section className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
              <h3 className="text-lg font-semibold text-white">Por dónde empezar</h3>
              <p className="mt-1 text-sm text-slate-300">
                Te conviene arrancar repasando: <strong className="text-white">{r.recommended.join(', ')}</strong>.
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Es un diagnóstico orientativo, con pocas preguntas por tema. Sirve para ubicarte, no para calificarte.
              </p>
            </section>
          )}

          {review.length > 0 && (
            <section className={`${card} p-6 sm:p-8`}>
              <h3 className="mb-4 text-lg font-semibold text-white">Repaso de tus respuestas</h3>
              <div className="space-y-2">
                {review.map((it, i) => (
                  <details key={i} className="group rounded-xl border border-slate-800 bg-slate-950/40">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${it.correct ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                          }`}
                      >
                        {it.correct ? 'Correcta' : 'Incorrecta'}
                      </span>
                      <span className="flex-1 truncate">{it.prompt}</span>
                      <span className="text-xs text-slate-500">{it.topic}</span>
                    </summary>
                    <div className="space-y-2 border-t border-slate-800 px-4 py-3 text-sm">
                      {it.code && (
                        <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-200">
                          <code>{it.code}</code>
                        </pre>
                      )}
                      <p className="text-slate-400">
                        Tu respuesta: <span className="text-slate-200">{it.chosenText}</span>
                      </p>
                      {!it.correct && (
                        <p className="text-slate-400">
                          Correcta: <span className="text-emerald-300">{it.correctText}</span>
                        </p>
                      )}
                      {it.explanation && <p className="text-slate-300">{it.explanation}</p>}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
