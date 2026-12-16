'use client';

import { useEffect, useMemo, useState } from 'react';
import { CS_CHALLENGES, getCsChallenge } from '../challenges';
import { explainCode } from '../explain';
import { parseCSharp } from '../parser';
import { validateCode } from '../rules';
import type { Report, Severity } from '../types';
import CodeEditor from './CodeEditor';
import { highlight } from '../highlight';
import s from './csa.module.css';
import Swal from 'sweetalert2';

const KEY = (id: string) => `csharp-academy:v1:code:${id}`;
const TRIES = (id: string) => `csharp-academy:v1:tries:${id}`;
const ICON: Record<Severity, string> = { error: '❌', warning: '⚠️', tip: '💡' };
const LABEL: Record<Severity, string> = { error: 'Error', warning: 'Aviso', tip: 'Sugerencia' };
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
};

function Code({ code }: { code: string }) {
  const pieces = useMemo(() => highlight(code), [code]);
  return <pre className={s.pre}>{pieces.map((p, i) => <span key={i} className={p.cls ? s[p.cls] : undefined}>{p.text}</span>)}</pre>;
}

export default function CSharpAcademy() {
  const [id, setId] = useState(CS_CHALLENGES[0].id);
  const ch = getCsChallenge(id)!;
  const [code, setCode] = useState(ch.starter);
  const [report, setReport] = useState<Report | null>(null);
  const [dirty, setDirty] = useState(false);
  const [tries, setTries] = useState(0);
  const [hints, setHints] = useState(0);
  const [showSol, setShowSol] = useState(false);
  const [showExp, setShowExp] = useState(false);
  const [goto, setGoto] = useState<{ line: number; tick: number } | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    const c = getCsChallenge(id)!;
    setCode(store.get(KEY(id)) ?? c.starter);
    setTries(Number(store.get(TRIES(id)) ?? 0) || 0);
    setReport(null); setDirty(false); setHints(0); setShowSol(false); setShowExp(false); setGoto(null); setLoaded(id);
  }, [id]);
  // se guarda en el momento (no diferido) y solo cuando el código ya corresponde al enunciado elegido
  useEffect(() => { if (loaded === id) store.set(KEY(id), code); }, [code, id, loaded]);

  const syntax = useMemo(() => parseCSharp(code).syntax, [code]);
  const lineCount = useMemo(() => code.split('\n').length, [code]);
  const marks = useMemo(() => {
    const m = new Map<number, Severity>();
    const rank = { error: 0, warning: 1, tip: 2 } as const;
    if (report && !dirty) for (const i of report.issues) if (i.line) { const c = m.get(i.line); if (!c || rank[i.severity] < rank[c]) m.set(i.line, i.severity); }
    return m;
  }, [report, dirty]);
  const explanations = useMemo(() => (showExp ? explainCode(code) : []), [showExp, code]);

  const onChange = (v: string) => { setCode(v); setDirty(true); };
  const revisar = () => {
    const r = validateCode(code, id);
    setReport(r); setDirty(false);
    const n = tries + 1; setTries(n); store.set(TRIES(id), String(n));
  };

const restaurar = async () => {
  // Si está vacío o es igual al starter, no pide confirmación
  if (!code.trim() || code === ch.starter) {
    setCode(ch.starter);
    setReport(null);
    setDirty(false);
    return;
  }

  // Si hay cambios, pide confirmación con SweetAlert2
  const result = await Swal.fire({
    title: '¿Restaurar plantilla?',
    text: 'Se va a borrar lo que escribiste y volver a la plantilla inicial.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#3085d6',
    confirmButtonText: 'Sí, restaurar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  });

  if (!result.isConfirmed) return;

  setCode(ch.starter);
  setReport(null);
  setDirty(false);

  // Opcional: toast de confirmación
  Swal.fire({
    title: 'Restaurado',
    text: 'Se volvió a la plantilla inicial.',
    icon: 'success',
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 1500,
  });
};
  const counts = report ? (['error', 'warning', 'tip'] as Severity[]).map((k) => [k, report.issues.filter((i) => i.severity === k).length] as const) : [];
  const idx = CS_CHALLENGES.findIndex((c) => c.id === id);
  const next = CS_CHALLENGES[idx + 1];
  const canSeeSolution = !!ch.solution && tries >= 1;

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div>
          <h1 className={s.title}>Aprendé C# y POO escribiendo código</h1>
          <p className={s.muted}>Resolvé el enunciado en el editor. La plataforma revisa tu código, te dice qué está mal y, sobre todo, por qué.</p>
        </div>
        <select className={s.select} value={id} onChange={(e: any) => setId(e.target.value)} aria-label="Elegir enunciado">
          {CS_CHALLENGES.map((c) => <option key={c.id} value={c.id}>Nivel {c.level} · {c.topic} — {c.title}</option>)}
        </select>
      </header>

      <div className={s.grid}>
        <aside className={s.col}>
          <div className={s.panel}>
            <h3 className={s.h3}>🎯 {ch.title}</h3>
            <p className={s.story}>{ch.story}</p>
            <h4 className={s.h4}>El enunciado pide</h4>
            <ul className={s.must}>{ch.mustHave.map((m) => <li key={m}>{m}</li>)}</ul>
            <div className={s.learn}><b>Vas a aprender:</b><ul>{ch.learn.map((l) => <li key={l}>{l}</li>)}</ul></div>
          </div>

          {ch.theory.length ? (
            <div className={s.panel}>
              <h3 className={s.h3}>📚 Teoría</h3>
              {ch.theory.map((t) => (
                <details key={t.title} className={s.details}>
                  <summary>{t.title}</summary>
                  <p>{t.text}</p>
                  <Code code={t.example} />
                </details>
              ))}
            </div>
          ) : null}

          <div className={s.panel}>
            <h3 className={s.h3}>✅ Checklist</h3>
            {report ? (
              <ul className={s.roles}>
                {report.roles.map((r) => <li key={r.id} className={r.done ? s.roleOk : s.rolePending}>{r.done ? '✅' : '⬜'} {r.label}</li>)}
              </ul>
            ) : <p className={s.muted}>Aparece cuando revises tu código por primera vez.</p>}
            <div className={s.row}>
              <button className={s.btn} onClick={() => setHints((h) => Math.min(ch.hints.length, h + 1))} disabled={hints >= ch.hints.length}>💡 Pista ({hints}/{ch.hints.length})</button>
            </div>
            {hints > 0 ? <ol className={s.notes}>{ch.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ol> : null}
          </div>
        </aside>

        <section className={s.col}>
          <div className={s.panel}>
            <div className={s.row}>
              <button className={`${s.btn} ${s.primary}`} onClick={revisar}>▶ Revisar mi código</button>
              <button className={s.btn} onClick={() => setShowExp((v) => !v)}>{showExp ? 'Ocultar explicación' : '🔍 Explicame mi código'}</button>
              <button className={s.btn} onClick={() => setShowSol((v) => !v)} disabled={!canSeeSolution} title={canSeeSolution ? '' : 'Primero intentá resolverlo y revisalo al menos una vez'}>{showSol ? 'Ocultar solución' : '🔓 Ver solución'}</button>
              <button className={s.btn} onClick={restaurar}>↺ Plantilla inicial</button>
            </div>
            <CodeEditor value={code} onChange={onChange} marks={marks} goto={goto} rows={Math.min(30, Math.max(18, lineCount + 2))} />
            <div className={s.status} aria-live="polite">
              <span>{lineCount} líneas</span>
              {syntax.length ? <span className={s.statusBad}>⚠️ {syntax[0].msg}</span> : <span className={s.statusOk}>✓ Llaves y paréntesis balanceados</span>}
              <span>Tab = sangría · Esc y luego Tab para salir del editor</span>
            </div>
          </div>

          {report ? (
            <div className={s.panel} aria-live="polite">
              {dirty ? <p className={s.muted}>Cambiaste el código desde la última revisión: volvé a revisar.</p> : null}
              {report.passed && !dirty ? (
                <div className={s.win}><b>🎉 ¡Muy bien! Tu código cumple el enunciado</b><p>{ch.lesson}</p>
                  <div className={s.row} style={{ marginTop: 8 }}>
                    {!showExp ? <button className={s.btn} onClick={() => setShowExp(true)}>🔍 Ver qué significa cada parte</button> : null}
                    {next ? <button className={`${s.btn} ${s.primary}`} onClick={() => setId(next.id)}>Siguiente: {next.title} →</button> : null}
                  </div>
                </div>
              ) : (
                <div className={s.summary}>{counts.map(([k, n]) => <span key={k}>{ICON[k]} {n} {k === 'error' ? 'errores' : k === 'warning' ? 'avisos' : 'sugerencias'}</span>)}</div>
              )}
              {report.issues.length === 0 && !report.passed ? <p className={s.muted}>No hay errores, pero todavía faltan piezas: mirá la checklist de la izquierda.</p> : null}
              {report.issues.map((i) => (
                <div key={i.id} className={`${s.issue} ${s['issue_' + i.severity]}`}>
                  <div className={s.issueHead}>
                    <span className={s.issueTitle}>{ICON[i.severity]} {LABEL[i.severity]}: {i.title}</span>
                    {i.line ? <button className={s.lineBtn} onClick={() => setGoto({ line: i.line!, tick: Date.now() })}>línea {i.line}</button> : null}
                  </div>
                  <p className={s.why}><b>¿Por qué?</b> {i.why}</p>
                  <p className={s.fix}><b>Cómo arreglarlo:</b> {i.fix}</p>
                </div>
              ))}
            </div>
          ) : null}

          {showExp ? (
            <div className={s.panel}>
              <h3 className={s.h3}>🔍 Qué significa tu código</h3>
              {explanations.length ? <div className={s.exp}>{explanations.map((e, k) => (
                <div key={k} className={s.expItem}><b>{e.title} <button className={s.lineBtn} onClick={() => setGoto({ line: e.line, tick: Date.now() })}>línea {e.line}</button></b>{e.text}</div>
              ))}</div> : <p className={s.muted}>Escribí al menos una clase para que pueda explicarla.</p>}
            </div>
          ) : null}

          {showSol && canSeeSolution ? (
            <div className={s.panel}>
              <h3 className={s.h3}>🔓 Una solución posible</h3>
              <p className={s.muted}>No es la única válida: comparala con la tuya y fijate en el porqué de cada decisión.</p>
              <Code code={ch.solution} />
              <ul className={s.notes}>{ch.solutionNotes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
