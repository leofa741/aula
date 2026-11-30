'use client';

import { useCallback, useEffect, useState } from 'react';
import { QUESTION_TYPES, SUBJECTS, typeLabel, type QuestionType } from '@/app/lib/diagConfig';
import { api } from './api';
import { btnGhost, btnPrimary, card, input } from './ui';

type AdminQuestion = {
  _id: string;
  subject: string;
  topic: string;
  level: number;
  type: QuestionType;
  prompt: string;
  code: string;
  options: { id: string; text: string }[];
  correctId: string;
  explanation: string;
  active: boolean;
};

const IDS = ['a', 'b', 'c', 'd'];

const emptyForm = (subject: string) => ({
  subject,
  topic: '',
  level: 1,
  type: 'choice' as QuestionType,
  prompt: '',
  code: '',
  options: IDS.map((id) => ({ id, text: '' })),
  correctId: 'a',
  explanation: '',
  active: true,
});

export default function QuestionBank({ subject }: { subject: string }) {
  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm(subject));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<{ questions: AdminQuestion[] }>(`/api/diagnostico/questions?subject=${subject}`);
      setQuestions(d.questions);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar');
    } finally {
      setLoading(false);
    }
  }, [subject]);

  useEffect(() => {
    load();
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm(subject));
  }, [load, subject]);

  const set = <K extends keyof ReturnType<typeof emptyForm>>(k: K, v: ReturnType<typeof emptyForm>[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  function edit(q: AdminQuestion) {
    const options = IDS.map((id) => ({ id, text: q.options.find((o) => o.id === id)?.text ?? '' }));
    setForm({ ...q, options, code: q.code ?? '', explanation: q.explanation ?? '' });
    setEditingId(q._id);
    setShowForm(true);
    setMsg('');
    setError('');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const url = editingId ? `/api/diagnostico/questions?id=${editingId}` : '/api/diagnostico/questions';
      await api(url, { method: editingId ? 'PUT' : 'POST', body: JSON.stringify({ ...form, subject }) });
      setMsg(editingId ? 'Pregunta actualizada.' : 'Pregunta creada.');
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm(subject));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  }

  async function remove(q: AdminQuestion) {
    if (!confirm('¿Eliminar esta pregunta? Los intentos ya hechos conservan su resultado.')) return;
    try {
      await api(`/api/diagnostico/questions?id=${q._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  }

  async function seed() {
    setBusy(true);
    try {
      const r = await api<{ inserted: number }>('/api/diagnostico/seed', { method: 'POST' });
      setMsg(r.inserted ? `Se cargaron ${r.inserted} preguntas de ejemplo.` : 'No había materias vacías con ejemplos disponibles.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar');
    } finally {
      setBusy(false);
    }
  }

  const perLevel = [1, 2, 3].map((l) => questions.filter((q) => q.level === l && q.active).length);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {questions.length} preguntas · activas por nivel: {perLevel[0]} / {perLevel[1]} / {perLevel[2]}
          {perLevel.some((n) => n < 3) && questions.length > 0 && (
            <span className="ml-2 text-amber-300">Conviene tener al menos 3 por nivel.</span>
          )}
        </p>
        <button
          type="button"
          className={btnPrimary}
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm(subject));
            setShowForm(true);
          }}
        >
          Nueva pregunta
        </button>
      </div>

      {msg && <p role="status" className="text-sm text-emerald-300">{msg}</p>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}

      {showForm && (
        <form onSubmit={save} className={`${card} space-y-4 p-6`}>
          <h3 className="text-lg font-semibold text-white">{editingId ? 'Editar pregunta' : 'Nueva pregunta'}</h3>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-400">
              Tema
              <input className={`${input} mt-1`} value={form.topic} onChange={(e) => set('topic', e.target.value)} placeholder="Ej: Herencia" required />
            </label>
            <label className="block text-xs text-slate-400">
              Dificultad
              <select className={`${input} mt-1`} value={form.level} onChange={(e) => set('level', Number(e.target.value))}>
                <option value={1}>1 · Básica</option>
                <option value={2}>2 · Intermedia</option>
                <option value={3}>3 · Avanzada</option>
              </select>
            </label>
            <label className="block text-xs text-slate-400">
              Tipo
              <select className={`${input} mt-1`} value={form.type} onChange={(e) => set('type', e.target.value as QuestionType)}>
                {QUESTION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs text-slate-400">
            Enunciado
            <textarea className={`${input} mt-1`} rows={2} value={form.prompt} onChange={(e) => set('prompt', e.target.value)} required />
          </label>

          {form.type !== 'choice' && (
            <label className="block text-xs text-slate-400">
              Código (se muestra en un bloque)
              <textarea className={`${input} mt-1 font-mono`} rows={6} value={form.code} onChange={(e) => set('code', e.target.value)} />
            </label>
          )}

          <fieldset>
            <legend className="mb-2 text-xs text-slate-400">Opciones (marcá la correcta)</legend>
            <div className="space-y-2">
              {form.options.map((o, i) => (
                <div key={o.id} className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="correct"
                    aria-label={`Opción ${o.id.toUpperCase()} es la correcta`}
                    checked={form.correctId === o.id}
                    onChange={() => set('correctId', o.id)}
                    className="h-4 w-4 accent-violet-500"
                  />
                  <input
                    className={input}
                    value={o.text}
                    placeholder={`Opción ${o.id.toUpperCase()}${i > 1 ? ' (opcional)' : ''}`}
                    onChange={(e) => set('options', form.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)))}
                  />
                </div>
              ))}
            </div>
          </fieldset>

          <label className="block text-xs text-slate-400">
            Explicación (se muestra después de responder)
            <textarea className={`${input} mt-1`} rows={2} value={form.explanation} onChange={(e) => set('explanation', e.target.value)} />
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} className="accent-violet-500" />
            Pregunta activa (entra en los diagnósticos)
          </label>

          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className={btnGhost} onClick={() => setShowForm(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-slate-400">Cargando…</p>
      ) : questions.length === 0 ? (
        <div className={`${card} p-8 text-center`}>
          <p className="text-slate-300">Todavía no hay preguntas para {SUBJECTS.find((s) => s.id === subject)?.label}.</p>
          <button type="button" onClick={seed} disabled={busy} className={`${btnGhost} mt-4`}>
            Cargar preguntas de ejemplo (POO y algoritmos)
          </button>
        </div>
      ) : (
        <ul className={`${card} divide-y divide-slate-800`}>
          {questions.map((q) => (
            <li key={q._id} className="flex items-start gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white">{q.prompt}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {q.topic} · Nivel {q.level} · {typeLabel(q.type)}
                  {!q.active && <span className="ml-2 text-amber-300">Inactiva</span>}
                </p>
              </div>
              <button type="button" className={btnGhost} onClick={() => edit(q)}>Editar</button>
              <button type="button" className={`${btnGhost} hover:text-rose-300`} onClick={() => remove(q)}>Eliminar</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
