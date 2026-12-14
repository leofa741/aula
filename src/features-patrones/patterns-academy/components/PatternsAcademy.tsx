'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LINK_INFO, PATTERN_CHALLENGES, getPatternChallenge } from '../challenges';
import { toTypeScript } from '../codegen';
import { buildSequence } from '../sequence';
import SequenceView from './SequenceView';
import type { Issue, PDiagram, PLinkKind, Severity } from '../types';
import { DEFAULT_NAMES, canLink, validatePattern } from '../validate';
import PatternCanvas, { WORLD, sizeOf, type Sel } from './PatternCanvas';
import s from './academy.module.css';
import x from './pa.module.css';

const empty = (): PDiagram => ({ classes: [], links: [] });
const uid = () => Math.random().toString(36).slice(2, 9);
const KEY = (id: string) => `patterns-academy:v1:${id}`;
const ICON: Record<Severity, string> = { error: '❌', warning: '⚠️', tip: '💡' };
const ORDER: Record<Severity, number> = { error: 0, warning: 1, tip: 2 };
const KIND_LABEL = { class: 'Clase', interface: 'Interfaz', abstract: 'Clase abstracta' } as const;

function load(id: string): PDiagram {
  try {
    const d = JSON.parse(localStorage.getItem(KEY(id)) ?? 'null');
    return Array.isArray(d?.classes) && Array.isArray(d?.links) ? d : empty();
  } catch { return empty(); }
}

export default function PatternsAcademy() {
  const [challengeId, setChallengeId] = useState(PATTERN_CHALLENGES[0].id);
  const challenge = getPatternChallenge(challengeId)!;
  const [d, setD] = useState<PDiagram>(empty());
  const [past, setPast] = useState<PDiagram[]>([]);
  const [future, setFuture] = useState<PDiagram[]>([]);
  const [selected, setSelected] = useState<Sel>(null);
  const [tool, setTool] = useState<'select' | PLinkKind>('select');
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [checked, setChecked] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [phase, setPhase] = useState<'draw' | 'code'>('draw');
  const [view, setView] = useState<'code' | 'seq'>('code');
  const [ready, setReady] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setD(load(challengeId)); setPast([]); setFuture([]); setSelected(null); setTool('select'); setPendingFrom(null); setChecked(false); setHintsShown(0); setPhase('draw'); setView('code'); setReady(true);
  }, [challengeId]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { try { localStorage.setItem(KEY(challengeId), JSON.stringify(d)); } catch { /* sin almacenamiento */ } }, 400);
    return () => clearTimeout(t);
  }, [d, challengeId, ready]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const report = useMemo(() => validatePattern(d, challengeId, challenge.variants), [d, challengeId, challenge.variants]);
  const seq = useMemo(() => buildSequence(d, challengeId), [d, challengeId]);
  const issues = useMemo(() => [...report.issues].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]), [report]);
  const marks = useMemo(() => {
    const m = new Map<string, Severity>();
    if (checked) for (const i of issues) for (const id of i.refs) { const c = m.get(id); if (!c || ORDER[i.severity] < ORDER[c]) m.set(id, i.severity); }
    return m;
  }, [issues, checked]);

  const commit = (next: PDiagram) => { setPast((p) => [...p.slice(-60), d]); setFuture([]); setD(next); };
  const undo = () => { const p = past[past.length - 1]; if (!p) return; setFuture((f) => [d, ...f]); setPast(past.slice(0, -1)); setD(p); setSelected(null); };
  const redo = () => { const n = future[0]; if (!n) return; setPast((p) => [...p, d]); setFuture(future.slice(1)); setD(n); setSelected(null); };

  const addClass = (kind: 'class' | 'interface' | 'abstract', at?: { x: number; y: number }) => {
    const n = d.classes.length;
    const pos = at ? { x: Math.max(0, at.x - 95), y: Math.max(0, at.y - 30) } : { x: 30 + (n % 4) * 240, y: 30 + Math.floor(n / 4) * 190 };
    const c = { id: uid(), kind, name: DEFAULT_NAMES[kind], x: Math.min(pos.x, WORLD.w - 200), y: Math.min(pos.y, WORLD.h - 120), methods: [] as string[], attrs: [] as string[] };
    commit({ ...d, classes: [...d.classes, c] });
    setSelected({ type: 'class', id: c.id });
    setTimeout(() => { nameRef.current?.focus(); nameRef.current?.select(); }, 50);
  };

  const pick = (id: string) => {
    if (tool === 'select') return;
    if (!pendingFrom) { setPendingFrom(id); return; }
    if (pendingFrom === id) { setPendingFrom(null); return; }
    const chk = canLink(d, tool, pendingFrom, id);
    if (!chk.ok) { setToast(chk.why); setPendingFrom(null); return; }
    const link = { id: uid(), kind: tool, from: pendingFrom, to: id, label: '', many: false };
    commit({ ...d, links: [...d.links, link] });
    setPendingFrom(null);
    if (tool === 'assoc') { setSelected({ type: 'link', id: link.id }); setTool('select'); }
  };

  const selClass = selected?.type === 'class' ? d.classes.find((c) => c.id === selected.id) ?? null : null;
  const selLink = selected?.type === 'link' ? d.links.find((l) => l.id === selected.id) ?? null : null;
  const patchClass = (id: string, patch: Partial<PDiagram['classes'][number]>) => setD({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const patchLink = (id: string, patch: Partial<PDiagram['links'][number]>) => setD({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const remove = () => {
    if (!selected) return;
    if (selected.type === 'class') commit({ classes: d.classes.filter((c) => c.id !== selected.id), links: d.links.filter((l) => l.from !== selected.id && l.to !== selected.id) });
    else commit({ ...d, links: d.links.filter((l) => l.id !== selected.id) });
    setSelected(null);
  };
  const reset = () => { if (confirm('¿Borrar todo el lienzo y empezar de nuevo?')) { commit(empty()); setSelected(null); setChecked(false); } };
  const nameOf = (id: string) => d.classes.find((c) => c.id === id)?.name ?? '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); remove(); }
      if (e.key === 'Escape') { setTool('select'); setPendingFrom(null); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const errors = issues.filter((i) => i.severity === 'error').length;
  const nextHint = [...challenge.hints, ...report.missingHints];
  const code = useMemo(() => (phase === 'code' ? toTypeScript(d) : ''), [phase, d]);
  const updateList = (field: 'methods' | 'attrs', i: number, v: string) => selClass && patchClass(selClass.id, { [field]: selClass[field].map((q, k) => (k === i ? v : q)) });

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div>
          <h1 className={s.title}>Aprendé patrones de diseño armándolos</h1>
          <p className={s.muted}>Resolvé un problema real dibujando las clases. La plataforma revisa la estructura del patrón y te muestra el código antes y después.</p>
        </div>
        <select className={s.select} value={challengeId} onChange={(e: any) => setChallengeId(e.target.value)} aria-label="Elegir patrón">
          {PATTERN_CHALLENGES.map((c) => <option key={c.id} value={c.id}>Nivel {c.level} · {c.title}</option>)}
        </select>
      </header>

      {phase === 'code' ? (
        <div style={{ display: 'grid', gap: 12 }}>
          <div className={s.panel}>
            <div className={s.row}><button className={s.btn} onClick={() => setPhase('draw')}>← Volver al diagrama</button></div>
            <div className={s.win}><b>🎉 Patrón {challenge.pattern} armado</b><p>{challenge.lesson}</p></div>
          </div>
          <div className={s.row} role="tablist">
            <button role="tab" aria-selected={view === 'code'} className={`${s.btn} ${view === 'code' ? x.seqTabOn : ''}`} onClick={() => setView('code')}>💻 Código</button>
            <button role="tab" aria-selected={view === 'seq'} className={`${s.btn} ${view === 'seq' ? x.seqTabOn : ''}`} onClick={() => setView('seq')}>🔁 Diagrama de secuencia</button>
          </div>
          {view === 'seq' ? (
            <div className={s.panel}>
              <h3 className={s.h3}>🔁 Cómo funciona tu diseño en ejecución</h3>
              <p className={s.muted}>Tu diagrama de clases muestra la <b>estructura</b>. Este diagrama de secuencia muestra el <b>comportamiento</b>: qué objetos se mandan mensajes y en qué orden. Se generó con los nombres de tus clases y métodos.</p>
              {seq ? <SequenceView scenarios={seq} /> : <p>Completá las piezas del patrón en el diagrama para poder generar la secuencia.</p>}
            </div>
          ) : (<>
          <div className={x.twoCols}>
            <div className={x.codeCard}><h4>❌ Antes: el problema</h4><pre className={x.pre}>{challenge.badCode}</pre></div>
            <div className={x.codeCard}><h4>✅ Después: tu diseño en TypeScript</h4><pre className={x.pre}>{code}</pre></div>
          </div>
          <div className={x.twoCols}>
            <div className={x.codeCard}><h4>➕ Agregar un caso nuevo</h4><p className={s.muted}>Con tu diseño, esto es todo lo que hay que escribir:</p><pre className={x.pre}>{challenge.extendDemo}</pre></div>
            <div className={x.codeCard}><h4>🤔 ¿Cuándo NO usarlo?</h4><p>{challenge.whenNot}</p></div>
          </div>
          </>)}
        </div>
      ) : (
        <div className={s.grid}>
          <aside className={s.panel}>
            <h3 className={s.h3}>🎯 {challenge.title}</h3>
            <p className={s.story}>{challenge.story}</p>
            <div className={s.learn}><b>Vas a aprender:</b><ul>{challenge.learn.map((l) => <li key={l}>{l}</li>)}</ul></div>
            <h4 className={s.h4}>Clases <span className={s.muted}>(arrastralas o tocalas)</span></h4>
            <div className={s.palette}>
              {(['class', 'interface', 'abstract'] as const).map((k) => (
                <button key={k} className={s.chip} draggable onDragStart={(e: any) => e.dataTransfer.setData('text/pa-kind', k)} onClick={() => addClass(k)}>{KIND_LABEL[k]}</button>
              ))}
            </div>
            <h4 className={s.h4}>Conexiones</h4>
            <div className={s.palette}>
              <button className={`${s.chip} ${tool === 'select' ? s.active : ''}`} onClick={() => { setTool('select'); setPendingFrom(null); }}>👆 Mover</button>
              {(Object.keys(LINK_INFO) as PLinkKind[]).map((k) => <button key={k} className={`${s.chip} ${tool === k ? s.active : ''}`} title={LINK_INFO[k].text} onClick={() => { setTool(k); setPendingFrom(null); }}>{LINK_INFO[k].name}</button>)}
            </div>
            {tool !== 'select' && <p className={s.helpBox}><b>{LINK_INFO[tool].name}:</b> {LINK_INFO[tool].text}<br /><span className={s.muted}>{pendingFrom ? 'Ahora tocá la clase de destino.' : 'Tocá la clase de origen y después la de destino. Esc para cancelar.'}</span></p>}
            <div className={s.row}>
              <button className={s.btn} onClick={undo} disabled={!past.length}>↶ Deshacer</button>
              <button className={s.btn} onClick={redo} disabled={!future.length}>↷ Rehacer</button>
              <button className={s.btn} onClick={() => setZoom(Math.max(0.6, zoom - 0.2))}>−</button>
              <button className={s.btn} onClick={() => setZoom(Math.min(2, zoom + 0.2))}>＋</button>
              <button className={s.btn} onClick={reset}>🗑 Empezar de nuevo</button>
            </div>
          </aside>

          <main className={s.center}>
            {toast && <div className={s.toast} role="alert" onClick={() => setToast(null)}>🚫 {toast}</div>}
            <PatternCanvas d={d} selected={selected} tool={tool} pendingFrom={pendingFrom} marks={marks} zoom={zoom} onSelect={setSelected} onPick={pick}
              onDragStart={() => { setPast((p) => [...p.slice(-60), d]); setFuture([]); }} onChange={setD} onDropClass={(k, px, py) => addClass(k, { x: px, y: py })} />

            {selClass && (
              <div className={s.props} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div className={s.row} style={{ alignItems: 'flex-end' }}>
                  <label className={s.field}>Nombre
                    <input ref={nameRef} className={s.input} value={selClass.name} maxLength={40} onChange={(e: any) => patchClass(selClass.id, { name: e.target.value })} />
                  </label>
                  <label className={s.field} style={{ maxWidth: 200 }}>Tipo
                    <select className={s.input} value={selClass.kind} onChange={(e: any) => patchClass(selClass.id, { kind: e.target.value })}>
                      {(['class', 'interface', 'abstract'] as const).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                    </select>
                  </label>
                </div>
                <div className={x.twoCols}>
                  <div className={x.list}>
                    <small className={s.muted}>Métodos (solo el nombre, por ejemplo "pagar")</small>
                    {selClass.methods.map((m, i) => (
                      <div key={i} className={x.listRow}>
                        <input className={s.input} value={m} maxLength={30} onChange={(e: any) => updateList('methods', i, e.target.value)} />
                        <button className={s.btn} onClick={() => patchClass(selClass.id, { methods: selClass.methods.filter((_, k) => k !== i) })}>✕</button>
                      </div>
                    ))}
                    <button className={s.btn} onClick={() => patchClass(selClass.id, { methods: [...selClass.methods, ''] })}>＋ Método</button>
                  </div>
                  <div className={x.list}>
                    <small className={s.muted}>Atributos (datos que guarda)</small>
                    {selClass.attrs.map((a, i) => (
                      <div key={i} className={x.listRow}>
                        <input className={s.input} value={a} maxLength={30} onChange={(e: any) => updateList('attrs', i, e.target.value)} />
                        <button className={s.btn} onClick={() => patchClass(selClass.id, { attrs: selClass.attrs.filter((_, k) => k !== i) })}>✕</button>
                      </div>
                    ))}
                    <button className={s.btn} disabled={selClass.kind === 'interface'} title={selClass.kind === 'interface' ? 'Una interfaz no guarda datos' : ''} onClick={() => patchClass(selClass.id, { attrs: [...selClass.attrs, ''] })}>＋ Atributo</button>
                  </div>
                </div>
                <div className={s.row}><button className={s.btn} onClick={remove}>Borrar clase</button></div>
              </div>
            )}
            {selLink && (
              <div className={s.props} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <p className={x.sentence}><b>{LINK_INFO[selLink.kind].name}:</b> {nameOf(selLink.from)} → {nameOf(selLink.to)}. {LINK_INFO[selLink.kind].text}</p>
                <label className={s.field}>Texto sobre la línea (opcional, por ejemplo "crea")
                  <input className={s.input} value={selLink.label} maxLength={20} onChange={(e: any) => patchLink(selLink.id, { label: e.target.value })} />
                </label>
                {selLink.kind === 'assoc' && (
                  <label className={s.row} style={{ gap: 8 }}>
                    <input type="checkbox" checked={selLink.many} onChange={(e: any) => patchLink(selLink.id, { many: e.target.checked })} />
                    <span>{nameOf(selLink.from)} guarda <b>varios</b> {nameOf(selLink.to)} (una lista)</span>
                  </label>
                )}
                <div className={s.row}><button className={s.btn} onClick={remove}>Borrar conexión</button></div>
              </div>
            )}
          </main>

          <aside className={s.panel}>
            <h3 className={s.h3}>Revisión del patrón {challenge.pattern}</h3>
            <ul className={x.roles}>{report.roles.map((r) => <li key={r.id}>{r.done ? '✅' : '⬜'} {r.label}</li>)}</ul>
            <div className={s.row}>
              <button className={`${s.btn} ${s.primary}`} onClick={() => setChecked(true)}>✔ Revisar mi diseño</button>
              <button className={s.btn} disabled={hintsShown >= nextHint.length} onClick={() => setHintsShown(hintsShown + 1)}>💡 Pista</button>
            </div>
            {hintsShown > 0 && <ol className={s.hints}>{nextHint.slice(0, hintsShown).map((h, i) => <li key={i}>{h}</li>)}</ol>}
            {checked && (
              <>
                {report.passed ? <div className={s.win}><b>🎉 ¡Patrón armado!</b><p>Tu diseño cumple la estructura de {challenge.pattern}. Ahora mirá el código.</p></div>
                  : <p className={s.muted}>{errors ? `Hay ${errors} error${errors > 1 ? 'es' : ''} para corregir.` : 'Sin errores, pero todavía falta completar el diseño.'}</p>}
                <ul className={s.issues}>
                  {issues.map((i: Issue) => (
                    <li key={i.id} className={`${s.issue} ${s['issue_' + i.severity]}`} onClick={() => i.refs[0] && setSelected({ type: 'class', id: i.refs[0] })}>
                      <b>{ICON[i.severity]} {i.title}</b>
                      <p><u>Por qué:</u> {i.why}</p>
                      <p><u>Cómo arreglarlo:</u> {i.fix}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button className={`${s.btn} ${s.primary} ${s.wide}`} disabled={!report.passed} onClick={() => { setChecked(true); setPhase('code'); }}>💻 Ver el código antes y después</button>
            {!report.passed && <small className={s.muted}>Se habilita cuando el patrón esté bien armado.</small>}
          </aside>
        </div>
      )}
    </div>
  );
}
void sizeOf;
