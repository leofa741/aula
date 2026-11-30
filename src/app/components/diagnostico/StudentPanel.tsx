'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { START_LEVELS, subjectLabel, type AttemptLite, type PublicQuestion } from '@/app/lib/diagConfig';
import { api, fmtDate } from './api';
import Runner from './Runner';
import ResultView from './ResultView';
import { btnPrimary, card } from './ui';

type SubjectInfo = {
  id: string;
  label: string;
  description: string;
  questionCount: number;
  inProgress: boolean;
};

type View =
  | { name: 'home' }
  | { name: 'run'; attempt: AttemptLite; question: PublicQuestion }
  | { name: 'result'; attemptId: string };

function SubjectCard({
  s,
  last,
  busy,
  onStart,
}: {
  s: SubjectInfo;
  last?: AttemptLite;
  busy: boolean;
  onStart: (subject: string, level: number) => void;
}) {
  const [level, setLevel] = useState(1);
  const available = s.questionCount > 0;

  return (
    <article className={`${card} flex flex-col p-6 ${available ? '' : 'opacity-60'}`}>
      <h3 className="text-lg font-bold text-white">{s.label}</h3>
      <p className="mt-1 flex-grow text-sm text-slate-400">{s.description}</p>

      {last?.result && (
        <p className="mt-3 text-xs text-slate-400">
          Último resultado: <strong className="text-violet-300">{last.result.nivel}</strong> · {last.result.percent}% ·{' '}
          {fmtDate(last.finishedAt)}
        </p>
      )}

      {available && !s.inProgress && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-xs text-slate-500">¿Cómo te sentís con este tema?</legend>
          <div className="flex flex-wrap gap-2">
            {START_LEVELS.map((l) => (
              <label
                key={l.level}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs transition focus-within:ring-2 focus-within:ring-violet-400 ${level === l.level
                    ? 'border-violet-500 bg-violet-500/15 text-violet-200'
                    : 'border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
              >
                <input
                  type="radio"
                  name={`nivel-${s.id}`}
                  className="sr-only"
                  checked={level === l.level}
                  onChange={() => setLevel(l.level)}
                />
                {l.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <button
        type="button"
        disabled={!available || busy}
        onClick={() => onStart(s.id, level)}
        className={`${btnPrimary} mt-5`}
      >
        {!available ? 'Próximamente' : s.inProgress ? 'Continuar donde lo dejé' : last ? 'Repetir diagnóstico' : 'Empezar'}
      </button>
      {available && <p className="mt-2 text-center text-xs text-slate-600">Hasta 10 preguntas · sin nota</p>}
    </article>
  );
}

export default function StudentPanel() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [attempts, setAttempts] = useState<AttemptLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([
        api<{ subjects: SubjectInfo[] }>('/api/diagnostico/subjects'),
        api<{ attempts: AttemptLite[] }>('/api/diagnostico/attempts'),
      ]);
      setSubjects(s.subjects);
      setAttempts(a.attempts);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function start(subject: string, startLevel: number) {
    setBusy(true);
    setError('');
    try {
      const res = await api<{ attempt: AttemptLite; question: PublicQuestion | null }>('/api/diagnostico/attempts', {
        method: 'POST',
        body: JSON.stringify({ subject, startLevel }),
      });
      if (!res.question) setView({ name: 'result', attemptId: res.attempt.id });
      else setView({ name: 'run', attempt: res.attempt, question: res.question });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar');
    } finally {
      setBusy(false);
    }
  }

  const goHome = () => {
    setView({ name: 'home' });
    load();
  };

  const finished = useMemo(() => attempts.filter((a) => a.status === 'finalizado'), [attempts]);
  const lastBySubject = useMemo(() => {
    const m = new Map<string, AttemptLite>();
    finished.forEach((a) => !m.has(a.subject) && m.set(a.subject, a)); // vienen del más nuevo al más viejo
    return m;
  }, [finished]);

  // Diferencia contra el intento anterior de la misma materia
  const deltaOf = (a: AttemptLite) => {
    const older = finished.filter((x) => x.subject === a.subject && x.startedAt < a.startedAt)[0];
    return older?.result && a.result ? a.result.percent - older.result.percent : null;
  };

  if (view.name === 'run')
    return (
      <Runner
        attempt={view.attempt}
        firstQuestion={view.question}
        onFinished={(id) => setView({ name: 'result', attemptId: id })}
        onExit={goHome}
      />
    );

  if (view.name === 'result') return <ResultView attemptId={view.attemptId} onBack={goHome} backLabel="Volver al diagnóstico" />;

  if (loading) return <p className="text-slate-400">Cargando…</p>;

  return (
    <div className="space-y-10">
      <section className={`${card} p-6 sm:p-8`}>
        <h2 className="text-xl font-bold text-white">¿Cómo funciona?</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          Elegí una materia y respondé algunas preguntas cortas. Las preguntas se adaptan a tus respuestas: si acertás,
          suben de dificultad, y si fallás, bajan. <strong className="text-white">No tiene nota</strong>: al final ves un mapa
          de lo que ya dominás y de lo que conviene reforzar, para arrancar desde donde realmente estás.
        </p>
      </section>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      )}

      <section>
        <h2 className="mb-4 text-lg font-bold text-white">Elegí una materia</h2>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <SubjectCard key={s.id} s={s} last={lastBySubject.get(s.id)} busy={busy} onStart={start} />
          ))}
        </div>
      </section>

      {finished.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-bold text-white">Mi historial</h2>
          <ul className={`${card} divide-y divide-slate-800`}>
            {finished.map((a) => {
              const d = deltaOf(a);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setView({ name: 'result', attemptId: a.id })}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{subjectLabel(a.subject)}</p>
                      <p className="text-xs text-slate-500">{fmtDate(a.finishedAt)}</p>
                    </div>
                    {d !== null && (
                      <span className={`text-xs ${d >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {d >= 0 ? '+' : ''}
                        {d} pts vs. el anterior
                      </span>
                    )}
                    <span className="text-sm font-semibold text-violet-300">
                      {a.result?.nivel} · {a.result?.percent}%
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
