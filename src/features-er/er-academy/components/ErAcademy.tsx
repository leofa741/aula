'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createErAttribute, createErEntity, createErRelationship, emptyEr } from '../utils';
import { ER_CARDINALITIES, ER_TYPES, type ErCardinality, type ErDiagram } from '../../../features/case-studio/er/types';
import { ER_CHALLENGES, getErChallenge } from '../challenges';
import { cardText, validateEr } from '../validate';
import type { Issue, Severity } from '../types';
import ErCanvas, { WORLD, type Sel } from './ErCanvas';
import SqlResult from './SqlResult';
import s from '../../../featuresuml/uml-academy/components/academy.module.css';
import x from './er.module.css';

const KEY = (id: string) => `er-academy:v1:${id}`;
const FREE = 'libre';
const STORY_KEY = 'er-academy:v1:libre:story';
const ICON: Record<Severity, string> = { error: '❌', warning: '⚠️', tip: '💡' };
const ORDER: Record<Severity, number> = { error: 0, warning: 1, tip: 2 };

function load(id: string): ErDiagram {
  try {
    const d = JSON.parse(localStorage.getItem(KEY(id)) ?? 'null');
    return Array.isArray(d?.entities) && Array.isArray(d?.relationships) ? d : emptyEr();
  } catch { return emptyEr(); }
}

export default function ErAcademy() {
  const [challengeId, setChallengeId] = useState(ER_CHALLENGES[0].id);
  const challenge = getErChallenge(challengeId);
  const [er, setEr] = useState<ErDiagram>(emptyEr());
  const [past, setPast] = useState<ErDiagram[]>([]);
  const [future, setFuture] = useState<ErDiagram[]>([]);
  const [selected, setSelected] = useState<Sel>(null);
  const [tool, setTool] = useState<'select' | 'rel'>('select');
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [checked, setChecked] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [phase, setPhase] = useState<'draw' | 'sql'>('draw');
  const [ready, setReady] = useState(false);
  const [story, setStory] = useState('');
  const nameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEr(load(challengeId)); setPast([]); setFuture([]); setSelected(null); setTool('select'); setPendingFrom(null);
    setChecked(false); setHintsShown(0); setPhase('draw'); setReady(true);
  }, [challengeId]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { try { localStorage.setItem(KEY(challengeId), JSON.stringify(er)); } catch { /* sin almacenamiento */ } }, 400);
    return () => clearTimeout(t);
  }, [er, challengeId, ready]);
  useEffect(() => { try { setStory(localStorage.getItem(STORY_KEY) ?? ''); } catch { /* */ } }, []);
  useEffect(() => { try { localStorage.setItem(STORY_KEY, story); } catch { /* */ } }, [story]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const report = useMemo(() => validateEr(er, challenge), [er, challenge]);
  const issues = useMemo(() => [...report.issues].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]), [report]);
  const marks = useMemo(() => {
    const m = new Map<string, Severity>();
    if (checked) for (const i of issues) for (const id of i.refs) { const c = m.get(id); if (!c || ORDER[i.severity] < ORDER[c]) m.set(id, i.severity); }
    return m;
  }, [issues, checked]);

  const commit = (next: ErDiagram) => { setPast((p) => [...p.slice(-60), er]); setFuture([]); setEr(next); };
  const undo = () => { const p = past[past.length - 1]; if (!p) return; setFuture((f) => [er, ...f]); setPast(past.slice(0, -1)); setEr(p); setSelected(null); };
  const redo = () => { const n = future[0]; if (!n) return; setPast((p) => [...p, er]); setFuture(future.slice(1)); setEr(n); setSelected(null); };

  const addEntity = (at?: { x: number; y: number }) => {
    const n = er.entities.length;
    const pos = at ? { x: Math.max(0, at.x - 90), y: Math.max(0, at.y - 30) } : { x: 30 + (n % 3) * 290, y: 30 + Math.floor(n / 3) * 200 };
    const e = createErEntity('Entidad', pos);
    e.attributes = [createErAttribute({ name: 'id', type: 'int', pk: true })];
    commit({ ...er, entities: [...er.entities, e] });
    setSelected({ type: 'entity', id: e.id });
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  const pick = (id: string) => {
    if (!pendingFrom) { setPendingFrom(id); return; }
    if (pendingFrom === id) { setPendingFrom(null); return; }
    commit({ ...er, relationships: [...er.relationships, createErRelationship(pendingFrom, id, { fromCard: '1', toCard: '0..*' })] });
    setPendingFrom(null); setTool('select');
    setToast('Relación creada. Seleccionala (tocá la línea) para poner el verbo y elegir cuántos hay de cada lado.');
  };

  const selEntity = selected?.type === 'entity' ? er.entities.find((e) => e.id === selected.id) ?? null : null;
  const selRel = selected?.type === 'rel' ? er.relationships.find((r) => r.id === selected.id) ?? null : null;
  const patchEntity = (id: string, patch: any) => setEr({ ...er, entities: er.entities.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const patchAttr = (eid: string, aid: string, patch: any) => setEr({ ...er, entities: er.entities.map((e) => (e.id === eid ? { ...e, attributes: e.attributes.map((a) => (a.id === aid ? { ...a, ...patch } : a)) } : e)) });
  const patchRel = (id: string, patch: any) => setEr({ ...er, relationships: er.relationships.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const remove = () => {
    if (!selected) return;
    if (selected.type === 'entity') commit({ entities: er.entities.filter((e) => e.id !== selected.id), relationships: er.relationships.filter((r) => r.from !== selected.id && r.to !== selected.id) });
    else commit({ ...er, relationships: er.relationships.filter((r) => r.id !== selected.id) });
    setSelected(null);
  };
  const reset = () => { if (confirm('¿Borrar todo el lienzo y empezar de nuevo?')) { commit(emptyEr()); setSelected(null); setChecked(false); } };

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
  const nextHint = challenge ? [...challenge.hints, ...report.missingHints] : [];
  const nameOf = (id: string) => er.entities.find((e) => e.id === id)?.name ?? '';
  const CARD_OPTS: Record<ErCardinality, string> = { '1': 'exactamente uno', '0..1': 'cero o uno', '1..*': 'uno o más', '0..*': 'cero o más' };

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div>
          <h1 className={s.title}>Aprendé bases de datos armando el modelo ER</h1>
          <p className={s.muted}>Dibujá las tablas y sus relaciones. La plataforma te corrige explicando el porqué y al final ves el SQL real.</p>
        </div>
        <select className={s.select} value={challengeId} onChange={(e: any) => setChallengeId(e.target.value)} aria-label="Elegir reto">
          {ER_CHALLENGES.map((c) => <option key={c.id} value={c.id}>Nivel {c.level} · {c.title}</option>)}
          <option value={FREE}>✍️ Mi propio enunciado</option>
        </select>
      </header>

      {phase === 'sql' ? <SqlResult er={er} onBack={() => setPhase('draw')} /> : (
        <div className={s.grid}>
          <aside className={s.panel}>
            {challenge ? (
              <>
                <h3 className={s.h3}>🎯 {challenge.title}</h3>
                <p className={s.story}>{challenge.story}</p>
                <div className={s.learn}><b>Vas a aprender:</b><ul>{challenge.learn.map((l) => <li key={l}>{l}</li>)}</ul></div>
              </>
            ) : (
              <>
                <h3 className={s.h3}>✍️ Tu propio enunciado</h3>
                <textarea className={s.input} rows={6} maxLength={3000} value={story} placeholder="Pegá acá el enunciado de tu proyecto como guía." onChange={(e: any) => setStory(e.target.value)} />
                <p className={s.helpBox}>Acá reviso la <b>forma</b> del modelo (claves, nombres, relaciones, datos copiados), pero <b>no sé si cubre todo tu enunciado</b>. Preguntate:
                  <br />• ¿Qué cosas guarda el sistema? → entidades
                  <br />• ¿Qué datos tiene cada una? → atributos
                  <br />• ¿Cuántas de una se relacionan con cuántas de otra? → relaciones</p>
              </>
            )}

            <h4 className={s.h4}>Herramientas</h4>
            <div className={s.palette}>
              <button className={s.chip} draggable title="Una tabla de la base de datos" onDragStart={(e: any) => e.dataTransfer.setData('text/er-kind', 'entity')} onClick={() => addEntity()}>▦ Entidad</button>
              <button className={`${s.chip} ${tool === 'rel' ? s.active : ''}`} onClick={() => { setTool(tool === 'rel' ? 'select' : 'rel'); setPendingFrom(null); }}>🔗 Relación</button>
              <button className={`${s.chip} ${tool === 'select' ? s.active : ''}`} onClick={() => { setTool('select'); setPendingFrom(null); }}>👆 Mover</button>
            </div>
            {tool === 'rel' && <p className={s.helpBox}><b>Relación:</b> une dos entidades. {pendingFrom ? 'Ahora tocá la segunda entidad.' : 'Tocá la primera entidad y después la segunda. Esc para cancelar.'}</p>}
            <div className={s.row}>
              <button className={s.btn} onClick={undo} disabled={!past.length}>↶ Deshacer</button>
              <button className={s.btn} onClick={redo} disabled={!future.length}>↷ Rehacer</button>
              <button className={s.btn} onClick={() => setZoom(Math.max(0.6, zoom - 0.2))}>−</button>
              <button className={s.btn} onClick={() => setZoom(Math.min(2, zoom + 0.2))}>＋</button>
              <button className={s.btn} onClick={reset}>🗑 Empezar de nuevo</button>
            </div>
          </aside>

          <main className={s.center}>
            {toast && <div className={s.toast} role="alert" onClick={() => setToast(null)} style={{ background: '#0c4a6e' }}>ℹ️ {toast}</div>}
            <ErCanvas er={er} selected={selected} tool={tool} pendingFrom={pendingFrom} marks={marks} zoom={zoom}
              onSelect={setSelected} onPick={pick} onDragStart={() => { setPast((p) => [...p.slice(-60), er]); setFuture([]); }} onChange={setEr} onDropEntity={(px, py) => addEntity({ x: px, y: py })} />

            {selEntity && (
              <div className={s.props} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <label className={s.field}>Nombre de la entidad (un sustantivo en singular)
                  <input ref={nameRef} className={s.input} value={selEntity.name} maxLength={40} onChange={(e: any) => patchEntity(selEntity.id, { name: e.target.value })} />
                </label>
                <div className={x.attrs}>
                  <div className={`${x.attrRow} ${x.attrHead}`}><span>Atributo</span><span>Tipo</span><span title="Clave primaria: identifica cada fila">PK</span><span title="Puede quedar vacío">Vacío</span><span title="No se puede repetir">Único</span><span /></div>
                  {selEntity.attributes.map((a) => (
                    <div key={a.id} className={x.attrRow}>
                      <input className={`${s.input} ${x.sm}`} value={a.name} maxLength={40} onChange={(e: any) => patchAttr(selEntity.id, a.id, { name: e.target.value })} />
                      <select className={`${s.input} ${x.sm}`} value={a.type} onChange={(e: any) => patchAttr(selEntity.id, a.id, { type: e.target.value })}>{ER_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                      <input type="checkbox" checked={a.pk} aria-label="Clave primaria" onChange={(e: any) => patchAttr(selEntity.id, a.id, { pk: e.target.checked, nullable: e.target.checked ? false : a.nullable })} />
                      <input type="checkbox" checked={a.nullable} disabled={a.pk} aria-label="Puede quedar vacío" onChange={(e: any) => patchAttr(selEntity.id, a.id, { nullable: e.target.checked })} />
                      <input type="checkbox" checked={a.unique} aria-label="Único" onChange={(e: any) => patchAttr(selEntity.id, a.id, { unique: e.target.checked })} />
                      <button className={s.btn} title="Quitar atributo" onClick={() => commit({ ...er, entities: er.entities.map((q) => (q.id === selEntity.id ? { ...q, attributes: q.attributes.filter((z) => z.id !== a.id) } : q)) })}>✕</button>
                    </div>
                  ))}
                </div>
                <div className={s.row}>
                  <button className={s.btn} onClick={() => commit({ ...er, entities: er.entities.map((q) => (q.id === selEntity.id ? { ...q, attributes: [...q.attributes, createErAttribute({ name: 'campo', type: 'string' })] } : q)) })}>＋ Agregar atributo</button>
                  <button className={s.btn} onClick={remove}>Borrar entidad</button>
                </div>
              </div>
            )}

            {selRel && (
              <div className={s.props} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <label className={s.field}>Verbo de la relación (por ejemplo "realiza", "contiene")
                  <input className={s.input} value={selRel.label} maxLength={30} onChange={(e: any) => patchRel(selRel.id, { label: e.target.value })} />
                </label>
                <label className={s.field}>Cada <b>{nameOf(selRel.to) || '…'}</b> tiene…
                  <select className={s.input} value={selRel.fromCard} onChange={(e: any) => patchRel(selRel.id, { fromCard: e.target.value })}>
                    {ER_CARDINALITIES.map((c) => <option key={c} value={c}>{CARD_OPTS[c]} {nameOf(selRel.from)}</option>)}
                  </select>
                </label>
                <label className={s.field}>Cada <b>{nameOf(selRel.from) || '…'}</b> tiene…
                  <select className={s.input} value={selRel.toCard} onChange={(e: any) => patchRel(selRel.id, { toCard: e.target.value })}>
                    {ER_CARDINALITIES.map((c) => <option key={c} value={c}>{CARD_OPTS[c]} {nameOf(selRel.to)}</option>)}
                  </select>
                </label>
                <p className={x.sentence}>Se lee: cada {nameOf(selRel.to)} tiene {cardText(selRel.fromCard)} {nameOf(selRel.from)}, y cada {nameOf(selRel.from)} tiene {cardText(selRel.toCard)} {nameOf(selRel.to)}.</p>
                <div className={s.row}><button className={s.btn} onClick={remove}>Borrar relación</button></div>
              </div>
            )}
          </main>

          <aside className={s.panel}>
            <h3 className={s.h3}>Revisión</h3>
            {report.progress && (
              <div className={s.progress}>
                {([['Entidades', report.progress.entities], ['Atributos', report.progress.attributes], ['Relaciones', report.progress.relationships]] as [string, [number, number]][]).map(([n, [a, b]]) => (
                  <div key={n}><div className={s.bar}><span style={{ width: `${b ? (a / b) * 100 : 0}%` }} /></div><small>{n}: {a} de {b}</small></div>
                ))}
              </div>
            )}
            <div className={s.row}>
              <button className={`${s.btn} ${s.primary}`} onClick={() => setChecked(true)}>✔ Revisar mi modelo</button>
              {challenge && <button className={s.btn} disabled={hintsShown >= nextHint.length} onClick={() => setHintsShown(hintsShown + 1)}>💡 Pista</button>}
            </div>
            {hintsShown > 0 && <ol className={s.hints}>{nextHint.slice(0, hintsShown).map((h, i) => <li key={i}>{h}</li>)}</ol>}
            {checked && (
              <>
                {report.passed ? (
                  <div className={s.win}><b>🎉 {challenge ? '¡Reto superado!' : '¡Tu modelo no tiene errores!'}</b>{challenge && <p>{challenge.lesson}</p>}<p>Siguiente paso: ver cómo se convierte en tablas SQL.</p></div>
                ) : <p className={s.muted}>{errors ? `Hay ${errors} error${errors > 1 ? 'es' : ''} para corregir.` : challenge ? 'Sin errores, pero todavía falta completar el reto.' : 'Revisá los avisos.'}</p>}
                <ul className={s.issues}>
                  {issues.map((i: Issue) => (
                    <li key={i.id} className={`${s.issue} ${s['issue_' + i.severity]}`} onClick={() => i.refs[0] && setSelected({ type: 'entity', id: i.refs[0] })}>
                      <b>{ICON[i.severity]} {i.title}</b>
                      <p><u>Por qué:</u> {i.why}</p>
                      <p><u>Cómo arreglarlo:</u> {i.fix}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button className={`${s.btn} ${s.primary} ${s.wide}`} disabled={!report.passed} onClick={() => { setChecked(true); setPhase('sql'); }}>🗄️ Generar tablas y SQL</button>
            {!report.passed && <small className={s.muted}>Se habilita cuando tu modelo esté correcto.</small>}
          </aside>
        </div>
      )}
    </div>
  );
}
