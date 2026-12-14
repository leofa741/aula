'use client';

import { useEffect, useState } from 'react';
import type { SeqScenario } from '../sequence';
import s from './academy.module.css';
import x from './pa.module.css';

const COL = 190, TOP = 14, BOX_H = 46, FIRST = 96, STEP = 62;

export default function SequenceView({ scenarios }: { scenarios: SeqScenario[] }) {
  const [idx, setIdx] = useState(0);
  const [step, setStep] = useState(0);
  const sc = scenarios[Math.min(idx, scenarios.length - 1)];
  const total = sc.messages.length;
  useEffect(() => { setStep(0); }, [idx, scenarios]);
  useEffect(() => { if (idx >= scenarios.length) setIdx(0); }, [scenarios.length, idx]);

  const n = sc.participants.length;
  const W = n * COL + 20, H = FIRST + total * STEP + 20;
  const cx = (id: string) => 10 + COL / 2 + COL * Math.max(0, sc.participants.findIndex((p) => p.id === id));
  const cur = step > 0 ? sc.messages[step - 1] : null;
  const name = (id: string) => sc.participants.find((p) => p.id === id)?.name ?? '';

  return (
    <div className={x.seqWrap}>
      <div className={x.seqTabs} role="tablist">
        {scenarios.map((c, i) => <button key={c.id} role="tab" aria-selected={i === idx} className={`${s.btn} ${i === idx ? x.seqTabOn : ''}`} onClick={() => setIdx(i)}>{c.title}</button>)}
      </div>
      <p className={s.muted}>{sc.intro}</p>
      <div className={x.seqGrid}>
        <div className={x.seqScroll}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Diagrama de secuencia: ${sc.title}`}>
            <defs>
              <marker id="sq-a" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke" /></marker>
              <marker id="sq-o" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 0L10 5L0 10" fill="none" stroke="context-stroke" strokeWidth="1.6" /></marker>
            </defs>
            {sc.participants.map((p) => (
              <g key={p.id}>
                <line x1={cx(p.id)} x2={cx(p.id)} y1={TOP + BOX_H} y2={H - 8} className={x.seqLife} />
                <rect x={cx(p.id) - 78} y={TOP} width={156} height={BOX_H} rx={p.kind === 'actor' ? 23 : 8} className={`${x.seqBox} ${p.kind === 'new' ? x.seqNew : ''} ${p.kind === 'actor' ? x.seqActor : ''}`} />
                <text x={cx(p.id)} y={TOP + (p.subtitle ? 20 : 28)} textAnchor="middle" className={x.seqName}>{p.name}</text>
                {p.subtitle ? <text x={cx(p.id)} y={TOP + 37} textAnchor="middle" className={x.seqSub}>{p.subtitle}</text> : null}
              </g>
            ))}
            {sc.messages.slice(0, step).map((m, i) => {
              const y = FIRST + i * STEP, a = cx(m.from), b = cx(m.to), isCur = i === step - 1;
              const dir = b >= a ? 1 : -1;
              const x1 = a + dir * 4, x2 = b - dir * 4;
              const cls = `${x.seqMsg} ${m.kind === 'return' ? x.seqRet : ''} ${m.kind === 'create' ? x.seqCreate : ''} ${isCur ? x.seqCur : ''}`;
              return (
                <g key={i} className={cls}>
                  <line x1={x1} x2={x2} y1={y} y2={y} markerEnd={m.kind === 'call' ? 'url(#sq-a)' : 'url(#sq-o)'} />
                  <text x={(a + b) / 2} y={y - 9} textAnchor="middle" className={x.seqLabel}>{m.kind === 'create' ? `«crea» ${m.label}` : m.label}</text>
                  <text x={Math.min(a, b) + 6} y={y + 17} className={x.seqNum}>{i + 1}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <aside className={x.seqSide} aria-live="polite">
          <div className={s.row}>
            <button className={s.btn} onClick={() => setStep(0)} disabled={step === 0}>⏮</button>
            <button className={s.btn} onClick={() => setStep((v) => Math.max(0, v - 1))} disabled={step === 0}>◀ Anterior</button>
            <button className={`${s.btn} ${s.primary ?? ''}`} onClick={() => setStep((v) => Math.min(total, v + 1))} disabled={step === total}>Siguiente ▶</button>
            <button className={s.btn} onClick={() => setStep(total)} disabled={step === total}>Ver todo</button>
          </div>
          <p className={s.muted}>Paso {step} de {total}</p>
          {cur ? (
            <div className={x.seqWhy}>
              <b>{cur.kind === 'return' ? '↩️ ' : cur.kind === 'create' ? '🆕 ' : '➡️ '}{name(cur.from)} → {name(cur.to)}: <code>{cur.label}</code></b>
              <p>{cur.why}</p>
            </div>
          ) : <div className={x.seqWhy}><p>Tocá <b>Siguiente</b> para ver cómo colaboran los objetos, mensaje por mensaje.</p></div>}
          <details className={x.seqHelp}>
            <summary>¿Cómo se lee?</summary>
            <ul>
              <li>Cada columna es un <b>objeto</b> (una instancia, por eso el <code>:</code>).</li>
              <li>La línea punteada vertical es el tiempo: lo de arriba pasa primero.</li>
              <li>Flecha llena = llamada a un método. Flecha punteada = respuesta.</li>
              <li>El diagrama de clases muestra la <b>estructura</b>; este muestra el <b>comportamiento</b>.</li>
            </ul>
          </details>
        </aside>
      </div>
    </div>
  );
}
