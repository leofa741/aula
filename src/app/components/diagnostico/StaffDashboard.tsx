'use client';

import { useEffect, useState } from 'react';
import { SUBJECTS, subjectLabel } from '@/app/lib/diagConfig';
import { api, fmtDate } from './api';
import QuestionBank from './QuestionBank';
import ResultView from './ResultView';
import { btnGhost, card, input } from './ui';

type Overview = {
  students: {
    studentId: string;
    name: string;
    email: string;
    attemptId: string;
    percent: number;
    nivel: string;
    finishedAt: string;
    attempts: number;
  }[];
  topics: { topic: string; students: number; avg: number; dominado: number; enCamino: number; reforzar: number }[];
  totals: { students: number; avg: number; byNivel: { Inicial: number; Intermedio: number; Avanzado: number } };
};

type Tab = 'resultados' | 'banco';

export default function StaffDashboard() {
  const [tab, setTab] = useState<Tab>('resultados');
  const [subject, setSubject] = useState<string>(SUBJECTS[2].id); // arranca en POO
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [openAttempt, setOpenAttempt] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (tab !== 'resultados') return;
    let alive = true;
    setData(null);
    setError('');
    api<Overview>(`/api/diagnostico/overview?subject=${subject}`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [subject, tab]);

  function exportCsv() {
    if (!data) return;
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      ['Alumno', 'Email', 'Resultado %', 'Nivel', 'Fecha', 'Intentos'],
      ...data.students.map((s) => [s.name, s.email, s.percent, s.nivel, fmtDate(s.finishedAt), s.attempts]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(';')).join('\n'); // BOM: Excel respeta los acentos
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `diagnostico-${subject}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (openAttempt)
    return <ResultView attemptId={openAttempt} onBack={() => setOpenAttempt(null)} backLabel="Volver a los resultados" />;

  const students = data?.students.filter((s) => `${s.name} ${s.email}`.toLowerCase().includes(query.toLowerCase())) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Sección" className="flex gap-1 rounded-xl bg-slate-800/60 p-1">
          {(['resultados', 'banco'] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${tab === t ? 'bg-slate-950 font-semibold text-white' : 'text-slate-400 hover:text-white'
                }`}
            >
              {t === 'resultados' ? 'Resultados' : 'Banco de preguntas'}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-400">
          Materia
          <select className={`${input} w-auto`} value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        </label>
      </div>

      {tab === 'banco' && <QuestionBank subject={subject} />}

      {tab === 'resultados' && (
        <>
          {error && <p role="alert" className="text-rose-300">{error}</p>}
          {!data && !error && <p className="text-slate-400">Cargando…</p>}

          {data && data.totals.students === 0 && (
            <div className={`${card} p-8 text-center text-slate-300`}>
              Todavía nadie terminó el diagnóstico de {subjectLabel(subject)}.
            </div>
          )}

          {data && data.totals.students > 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className={`${card} p-5`}>
                  <p className="text-3xl font-bold text-white">{data.totals.students}</p>
                  <p className="text-sm text-slate-400">alumnos que lo rindieron</p>
                </div>
                <div className={`${card} p-5`}>
                  <p className="text-3xl font-bold text-white">{data.totals.avg}%</p>
                  <p className="text-sm text-slate-400">promedio del grupo</p>
                </div>
                <div className={`${card} p-5`}>
                  <p className="text-sm text-slate-300">
                    Inicial <strong className="text-white">{data.totals.byNivel.Inicial}</strong> · Intermedio{' '}
                    <strong className="text-white">{data.totals.byNivel.Intermedio}</strong> · Avanzado{' '}
                    <strong className="text-white">{data.totals.byNivel.Avanzado}</strong>
                  </p>
                  <p className="mt-1 text-sm text-slate-400">distribución por nivel</p>
                </div>
              </div>

              <section className={`${card} p-6`}>
                <h3 className="text-lg font-semibold text-white">Temas más flojos del grupo</h3>
                <p className="mb-5 text-xs text-slate-500">Ordenados del más bajo al más alto. Sirve para decidir qué reforzar en clase.</p>
                <ul className="space-y-4">
                  {data.topics.map((t) => (
                    <li key={t.topic}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="font-medium text-white">{t.topic}</span>
                        <span className="text-xs text-slate-400">
                          {t.avg}% promedio · {t.reforzar} de {t.students} por reforzar
                        </span>
                      </div>
                      <div
                        className="flex h-2 overflow-hidden rounded-full bg-slate-800"
                        role="img"
                        aria-label={`${t.topic}: ${t.dominado} dominado, ${t.enCamino} en camino, ${t.reforzar} por reforzar`}
                      >
                        <div className="bg-emerald-500" style={{ width: `${(t.dominado / t.students) * 100}%` }} />
                        <div className="bg-amber-500" style={{ width: `${(t.enCamino / t.students) * 100}%` }} />
                        <div className="bg-rose-500" style={{ width: `${(t.reforzar / t.students) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-slate-500">Verde: dominado · Ámbar: en camino · Rojo: por reforzar</p>
              </section>

              <section className={`${card} p-6`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-white">Alumnos</h3>
                  <div className="flex gap-2">
                    <input
                      className={`${input} w-56`}
                      placeholder="Buscar por nombre o email"
                      aria-label="Buscar alumno"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    <button type="button" className={btnGhost} onClick={exportCsv}>Exportar CSV</button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Alumno</th>
                        <th className="py-2 pr-4 font-medium">Resultado</th>
                        <th className="py-2 pr-4 font-medium">Nivel</th>
                        <th className="py-2 pr-4 font-medium">Fecha</th>
                        <th className="py-2 pr-4 font-medium">Intentos</th>
                        <th className="py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {students.map((s) => (
                        <tr key={s.studentId} className="text-slate-200">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-white">{s.name}</p>
                            <p className="text-xs text-slate-500">{s.email}</p>
                          </td>
                          <td className="py-3 pr-4">{s.percent}%</td>
                          <td className="py-3 pr-4 text-violet-300">{s.nivel}</td>
                          <td className="py-3 pr-4 text-slate-400">{fmtDate(s.finishedAt)}</td>
                          <td className="py-3 pr-4 text-slate-400">{s.attempts}</td>
                          <td className="py-3 text-right">
                            <button type="button" className={btnGhost} onClick={() => setOpenAttempt(s.attemptId)}>
                              Ver mapa
                            </button>
                          </td>
                        </tr>
                      ))}
                      {students.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500">Sin coincidencias.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
