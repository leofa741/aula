'use client';

import { useState } from 'react';
import type { ClassBox, ClassLink, ClassModel } from '../types';
import { classToTs } from '../convert';
import { boxEdge } from './geometry';
import s from './academy.module.css';

const W = 250;
const heightOf = (c: ClassBox) => 54 + Math.max(1, c.attributes.length + c.methods.length) * 18 + 8;
const fmtAttr = (a: { name: string; type: string }) => `- ${a.name}: ${a.type}`;
const fmtMethod = (m: { name: string; params: string; returns: string }) => `+ ${m.name}(${m.params}): ${m.returns}`;

export default function ClassResult({ model, onBack }: { model: ClassModel; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const visibleClassIds = new Set(model.steps.slice(0, step + 1).flatMap((st) => st.classIds));
  const visibleLinkIds = new Set(model.steps.slice(0, step + 1).flatMap((st) => st.linkIds));
  const classes = model.classes.filter((c) => visibleClassIds.has(c.id));
  const boxes = new Map(classes.map((c) => [c.id, { x: c.x, y: c.y, w: W, h: heightOf(c) }]));
  const links = model.links.filter((l) => visibleLinkIds.has(l.id) && boxes.has(l.from) && boxes.has(l.to));
  const newIds = new Set(model.steps[step].classIds);
  const newLinkIds = new Set(model.steps[step].linkIds);
  const sel = model.classes.find((c) => c.id === selected) ?? null;
  const height = Math.max(420, ...model.classes.map((c) => c.y + heightOf(c) + 30));
  const selLinks = sel ? model.links.filter((l) => l.from === sel.id || l.to === sel.id) : [];
  const nameOf = (id: string) => model.classes.find((c) => c.id === id)?.name ?? id;

  return (
    <div className={s.resultGrid}>
      <section className={s.panel}>
        <div className={s.row}>
          <button className={s.btn} onClick={onBack}>← Volver al caso de uso</button>
          <span className={s.muted}>Paso {step + 1} de {model.steps.length}</span>
        </div>
        <h3 className={s.stepTitle}>{model.steps[step].title}</h3>
        <p>{model.steps[step].text}</p>
        <div className={s.row}>
          <button className={s.btn} disabled={step === 0} onClick={() => setStep(step - 1)}>Anterior</button>
          <button className={`${s.btn} ${s.primary}`} disabled={step === model.steps.length - 1} onClick={() => setStep(step + 1)}>Siguiente paso</button>
        </div>
        {model.notes.map((n, i) => <p key={i} className={s.note}>💡 {n}</p>)}

        <div className={s.explain}>
          {sel ? (
            <>
              <h4><span className={`${s.tag} ${s['tag_' + sel.stereotype]}`}>«{sel.stereotype}»</span> {sel.name}</h4>
              <p>{sel.why}</p>
              {selLinks.length > 0 && (
                <ul className={s.list}>
                  {selLinks.filter((l) => visibleLinkIds.has(l.id)).map((l) => <li key={l.id}><b>{nameOf(l.from)} → {nameOf(l.to)}</b> ({l.label}): {l.why}</li>)}
                </ul>
              )}
              <details><summary>Así se vería en código (TypeScript)</summary><pre className={s.code}>{classToTs(sel)}</pre></details>
            </>
          ) : <p className={s.muted}>Tocá una clase para ver por qué existe.</p>}
        </div>
      </section>

      <section className={s.panel}>
        <svg viewBox={`0 0 920 ${height}`} className={s.canvas} onPointerDown={() => setSelected(null)}>
          <defs>
            <marker id="cl-open" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto"><path d="M1 1 L11 5 L1 9" fill="none" stroke="currentColor" strokeWidth="1.6" /></marker>
            <marker id="cl-tri" markerWidth="14" markerHeight="12" refX="13" refY="6" orient="auto"><path d="M1 1 L13 6 L1 11 Z" fill="var(--bg)" stroke="currentColor" strokeWidth="1.6" /></marker>
          </defs>
          {[['Pantallas', 30], ['Controladores', 330], ['Entidades', 650]].map(([t, x]) => <text key={t as string} x={(x as number)} y={16} className={s.colTitle}>{t}</text>)}
          {links.map((l: ClassLink) => {
            const a = boxes.get(l.from)!, b = boxes.get(l.to)!;
            const p1 = boxEdge(a, { x: b.x + b.w / 2, y: b.y + b.h / 2 }), p2 = boxEdge(b, { x: a.x + a.w / 2, y: a.y + a.h / 2 });
            const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
            const hot = newLinkIds.has(l.id) || (sel && (l.from === sel.id || l.to === sel.id));
            return (
              <g key={l.id} className={`${s.clink} ${hot ? s.hot : ''}`}>
                <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className={s.line} strokeDasharray={l.kind === 'dependency' ? '7 5' : undefined}
                  markerEnd={l.kind === 'inheritance' ? 'url(#cl-tri)' : l.kind === 'dependency' ? 'url(#cl-open)' : undefined} />
                <text x={mx} y={my - 6} textAnchor="middle" className={s.linkText}>{l.label}</text>
                {l.fromMult && <text x={p1.x + (p2.x - p1.x) * 0.12} y={p1.y + (p2.y - p1.y) * 0.12 - 4} textAnchor="middle" className={s.mult}>{l.fromMult}</text>}
                {l.toMult && <text x={p1.x + (p2.x - p1.x) * 0.88} y={p1.y + (p2.y - p1.y) * 0.88 - 4} textAnchor="middle" className={s.mult}>{l.toMult}</text>}
              </g>
            );
          })}
          {classes.map((c) => {
            const h = heightOf(c);
            return (
              <g key={c.id} className={`${s.cbox} ${s['cbox_' + c.stereotype]} ${newIds.has(c.id) ? s.fresh : ''} ${selected === c.id ? s.sel : ''}`}
                onPointerDown={(e: any) => { e.stopPropagation(); setSelected(c.id); }}>
                <rect x={c.x} y={c.y} width={W} height={h} rx={8} className={s.cbody} />
                <rect x={c.x} y={c.y} width={W} height={44} rx={8} className={s.chead} />
                <text x={c.x + W / 2} y={c.y + 17} textAnchor="middle" className={s.cstereo}>«{c.stereotype}»</text>
                <text x={c.x + W / 2} y={c.y + 36} textAnchor="middle" className={s.cname}>{c.name}</text>
                {[...c.attributes.map(fmtAttr), ...c.methods.map(fmtMethod)].map((t, i) => <text key={i} x={c.x + 12} y={c.y + 66 + i * 18} className={s.cmember}>{t}</text>)}
                {!c.attributes.length && !c.methods.length && <text x={c.x + 12} y={c.y + 66} className={s.cmember}>—</text>}
              </g>
            );
          })}
        </svg>
      </section>
    </div>
  );
}
