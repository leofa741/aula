'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CHALLENGES, LINK_HELP, getChallenge } from '../challenges';
import { convertToClasses } from '../convert';
import type { Diagram, Issue, LinkKind, Severity, ShapeKind } from '../types';
import { DEFAULT_NAMES, UC_RX, canLink, normalizeLink, validate } from '../validate';
import Canvas from './Canvas';
import ClassResult from './ClassResult';
import { WORLD } from './geometry';
import s from './academy.module.css';
import Swal from 'sweetalert2';

const empty = (): Diagram => ({ shapes: [], links: [] });
const uid = () => Math.random().toString(36).slice(2, 9);
const KEY = (id: string) => `uml-academy:v1:${id}`;
const FREE = 'libre';
const STORY_KEY = 'uml-academy:v1:libre:story';
const ICON: Record<Severity, string> = { error: '❌', warning: '⚠️', tip: '💡' };
const ORDER: Record<Severity, number> = { error: 0, warning: 1, tip: 2 };

function load(id: string): Diagram {
  try {
    const raw = localStorage.getItem(KEY(id));
    if (!raw) return empty();
    const d = JSON.parse(raw);
    return Array.isArray(d?.shapes) && Array.isArray(d?.links) ? d : empty();
  } catch { return empty(); }
}

export default function UmlAcademy() {
  const [challengeId, setChallengeId] = useState<string>(CHALLENGES[0].id);
  const challenge = getChallenge(challengeId);
  const [diagram, setDiagram] = useState<Diagram>(empty());
  const [past, setPast] = useState<Diagram[]>([]);
  const [future, setFuture] = useState<Diagram[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<'select' | LinkKind>('select');
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [checked, setChecked] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [phase, setPhase] = useState<'draw' | 'classes'>('draw');
  const [ready, setReady] = useState(false);
  const [story, setStory] = useState('');
  const nameRef = useRef<HTMLInputElement | null>(null);

  // Cargar el trabajo guardado de este reto
  useEffect(() => {
    setDiagram(load(challengeId)); setPast([]); setFuture([]); setSelectedId(null); setTool('select'); setPendingFrom(null);
    setChecked(false); setHintsShown(0); setPhase('draw'); setReady(true);
  }, [challengeId]);
  // Guardar (solo en este navegador)
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { try { localStorage.setItem(KEY(challengeId), JSON.stringify(diagram)); } catch { /* sin almacenamiento */ } }, 400);
    return () => clearTimeout(t);
  }, [diagram, challengeId, ready]);
  useEffect(() => { try { setStory(localStorage.getItem(STORY_KEY) ?? ''); } catch { /* sin almacenamiento */ } }, []);
  useEffect(() => { try { localStorage.setItem(STORY_KEY, story); } catch { /* sin almacenamiento */ } }, [story]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);

  const report = useMemo(() => validate(diagram, challenge), [diagram, challenge]);
  const issues = useMemo(() => [...report.issues].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]), [report]);
  const marks = useMemo(() => {
    const m = new Map<string, Severity>();
    if (checked) for (const i of issues) for (const id of i.shapeIds) { const cur = m.get(id); if (!cur || ORDER[i.severity] < ORDER[cur]) m.set(id, i.severity); }
    return m;
  }, [issues, checked]);

  const commit = (next: Diagram) => { setPast((p) => [...p.slice(-60), diagram]); setFuture([]); setDiagram(next); };
  const undo = () => { const p = past[past.length - 1]; if (!p) return; setFuture((f) => [diagram, ...f]); setPast(past.slice(0, -1)); setDiagram(p); setSelectedId(null); };
  const redo = () => { const n = future[0]; if (!n) return; setPast((p) => [...p, diagram]); setFuture(future.slice(1)); setDiagram(n); setSelectedId(null); };

  const freeSpot = (kind: ShapeKind, near?: { x: number; y: number }) => {
    const sys = diagram.shapes.find((x) => x.kind === 'system');
    const others = diagram.shapes.filter((x) => x.kind !== 'system');
    const area = kind === 'usecase' && sys ? { x0: sys.x + 100, y0: sys.y + 60, x1: sys.x + (sys.w ?? 400) - 90, y1: sys.y + (sys.h ?? 300) - 40 } : kind === 'actor' ? { x0: 60, y0: 70, x1: 130, y1: WORLD.h - 80 } : { x0: 220, y0: 80, x1: WORLD.w - 200, y1: WORLD.h - 100 };
    if (near) return near;
    for (let y = area.y0; y <= area.y1; y += 80) for (let x = area.x0; x <= area.x1; x += 175) {
      if (!others.some((o) => Math.abs(o.x - x) < 150 && Math.abs(o.y - y) < 60)) return { x, y };
    }
    return { x: area.x0, y: area.y0 };
  };
  const addShape = (kind: ShapeKind, at?: { x: number; y: number }) => {
    if (kind === 'system' && diagram.shapes.some((x) => x.kind === 'system')) { setToast('Ya hay un sistema. Un diagrama describe un solo sistema: movelo o cambiale el tamaño con la esquina.'); return; }
    const p = kind === 'system' ? { x: 200, y: 30 } : freeSpot(kind, at);
    const sh = { id: uid(), kind, label: kind === 'system' ? 'Sistema' : '', x: p.x, y: p.y, ...(kind === 'system' ? { w: 620, h: 560 } : {}) };
    commit({ ...diagram, shapes: kind === 'system' ? [sh, ...diagram.shapes] : [...diagram.shapes, sh] });
    setSelectedId(sh.id);
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  const pickForLink = (id: string) => {
    if (tool === 'select') return;
    if (!pendingFrom) { setPendingFrom(id); setSelectedId(id); return; }
    if (pendingFrom === id) { setPendingFrom(null); return; }
    const check = canLink(diagram, tool, pendingFrom, id);
    if (!check.ok) { setToast(check.why); setPendingFrom(null); return; }
    const { from, to } = normalizeLink(diagram, tool, pendingFrom, id);
    commit({ ...diagram, links: [...diagram.links, { id: uid(), kind: tool, from, to }] });
    setPendingFrom(null);
  };

  const selShape = diagram.shapes.find((x) => x.id === selectedId) ?? null;
  const selLink = diagram.links.find((x) => x.id === selectedId) ?? null;
  const rename = (label: string) => setDiagram({ ...diagram, shapes: diagram.shapes.map((x) => (x.id === selectedId ? { ...x, label } : x)) });
  const remove = () => {
    if (!selectedId) return;
    commit({ shapes: diagram.shapes.filter((x) => x.id !== selectedId), links: diagram.links.filter((l) => l.id !== selectedId && l.from !== selectedId && l.to !== selectedId) });
    setSelectedId(null);
  };
  const reset = async () => {
    const result = await Swal.fire({
      title: '¿Borrar todo el lienzo?',
      text: 'Vas a empezar de nuevo y se perderán los cambios actuales.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Sí, borrar todo',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: true,
      background: '#1f2937',
      color: '#f3f4f6',
      customClass: { popup: 'rounded-xl' }
    })

    if (result.isConfirmed) {
      commit(empty())
      setSelectedId(null)
      setChecked(false)

      // Feedback visual opcional
      Swal.fire({
        title: 'Lienzo borrado',
        text: 'Podés empezar de nuevo.',
        icon: 'success',
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 1800,
        timerProgressBar: true,
        background: '#1f2937',
        color: '#f3f4f6',
        customClass: { popup: 'rounded-xl' }
      })
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) { e.preventDefault(); remove(); }
      if (e.key === 'Escape') { setTool('select'); setPendingFrom(null); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const errors = issues.filter((i) => i.severity === 'error').length;
  const ucCount = diagram.shapes.filter((x) => x.kind === 'usecase' && x.label.trim()).length;
  const model = useMemo(() => (phase === 'classes' ? convertToClasses(diagram, challenge) : null), [phase, diagram, challenge]);
  const nextHint = challenge ? [...challenge.hints, ...report.missingHints] : [];

  return (
    <div className={s.root}>
      <header className={s.header}>
        <div>
          <h1 className={s.title}>Aprendé UML armando casos de uso</h1>
          <p className={s.muted}>Arrastrá las figuras, conectalas y la plataforma te dice qué está bien, qué no y por qué. Después ves cómo se convierte en clases.</p>
        </div>
        <select className={s.select} value={challengeId} onChange={(e: any) => setChallengeId(e.target.value)} aria-label="Elegir reto">
          {CHALLENGES.map((c) => <option key={c.id} value={c.id}>Nivel {c.level} · {c.title}</option>)}
          <option value={FREE}>✍️ Mi propio enunciado</option>
        </select>
      </header>

      {phase === 'classes' && model ? (
        <ClassResult model={model} onBack={() => setPhase('draw')} />
      ) : (
        <div className={s.grid}>
          {/* Izquierda: reto y paleta */}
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
                <textarea className={s.input} rows={6} maxLength={3000} value={story} placeholder="Pegá o escribí acá el enunciado de tu proyecto. Te sirve de guía mientras dibujás."
                  onChange={(e: any) => setStory(e.target.value)} />
                <p className={s.helpBox}>En este modo reviso la <b>forma</b> del diagrama (nombres, límites del sistema, conexiones, include/extend), pero <b>no puedo saber si cubre todo tu enunciado</b>. Para eso hacete estas preguntas:
                  <br />• ¿Quiénes usan el sistema? → actores
                  <br />• ¿Qué quiere lograr cada uno? → casos de uso
                  <br />• ¿Hay un paso que ocurre SIEMPRE en varios casos? → «include»
                  <br />• ¿Hay un paso que ocurre A VECES? → «extend»</p>
              </>
            )}

            <h4 className={s.h4}>Figuras <span className={s.muted}>(arrastralas o tocalas)</span></h4>
            <div className={s.palette}>
              {([['actor', '🧍 Actor', 'Una persona o sistema externo que usa tu sistema'], ['usecase', '⬭ Caso de uso', 'Algo que el sistema hace por un actor'], ['system', '▭ Sistema', 'El límite: lo de adentro lo programás vos']] as [ShapeKind, string, string][]).map(([k, name, tip]) => (
                <button key={k} className={s.chip} draggable title={tip}
                  onDragStart={(e: any) => e.dataTransfer.setData('text/uml-kind', k)} onClick={() => addShape(k)}>{name}</button>
              ))}
            </div>

            <h4 className={s.h4}>Conexiones</h4>
            <div className={s.palette}>
              <button className={`${s.chip} ${tool === 'select' ? s.active : ''}`} onClick={() => { setTool('select'); setPendingFrom(null); }}>👆 Mover</button>
              {(Object.keys(LINK_HELP) as LinkKind[]).map((k) => (
                <button key={k} className={`${s.chip} ${tool === k ? s.active : ''}`} title={LINK_HELP[k].text} onClick={() => { setTool(k); setPendingFrom(null); }}>{LINK_HELP[k].name}</button>
              ))}
            </div>
            {tool !== 'select' && <p className={s.helpBox}><b>{LINK_HELP[tool].name}:</b> {LINK_HELP[tool].text}<br /><span className={s.muted}>{pendingFrom ? 'Ahora tocá la figura de destino.' : 'Tocá la figura de origen y después la de destino. Esc para cancelar.'}</span></p>}

            <div className={s.row}>
              <button className={s.btn} onClick={undo} disabled={!past.length}>↶ Deshacer</button>
              <button className={s.btn} onClick={redo} disabled={!future.length}>↷ Rehacer</button>
              <button className={s.btn} onClick={() => setZoom(Math.max(0.6, zoom - 0.2))}>−</button>
              <button className={s.btn} onClick={() => setZoom(Math.min(2, zoom + 0.2))}>＋</button>
              <button className={s.btn} onClick={reset}>🗑 Empezar de nuevo</button>
            </div>
          </aside>

          {/* Centro: lienzo */}
          <main className={s.center}>
            {toast && <div className={s.toast} role="alert" onClick={() => setToast(null)}>🚫 {toast}</div>}
            <Canvas diagram={diagram} selectedId={selectedId} tool={tool} pendingFrom={pendingFrom} marks={marks} zoom={zoom}
              onSelect={setSelectedId} onLinkPick={pickForLink} onDragStart={() => { setPast((p) => [...p.slice(-60), diagram]); setFuture([]); }}
              onChange={setDiagram} onDropShape={(k, x, y) => addShape(k, k === 'system' ? undefined : { x, y })} />
            {(selShape || selLink) && (
              <div className={s.props}>
                {selShape && selShape.kind !== 'system' && (
                  <label className={s.field}>Nombre del {selShape.kind === 'actor' ? 'actor (un rol)' : 'caso de uso (verbo + objeto)'}
                    <input ref={nameRef} className={s.input} value={selShape.label} placeholder={DEFAULT_NAMES[selShape.kind]} maxLength={60}
                      onChange={(e: any) => rename(e.target.value)} />
                  </label>
                )}
                {selShape?.kind === 'system' && (
                  <label className={s.field}>Nombre del sistema
                    <input ref={nameRef} className={s.input} value={selShape.label} maxLength={60} onChange={(e: any) => rename(e.target.value)} />
                  </label>
                )}
                {selLink && <span>Conexión <b>{LINK_HELP[selLink.kind].name}</b> seleccionada.</span>}
                <button className={s.btn} onClick={remove}>Borrar</button>
              </div>
            )}
          </main>

          {/* Derecha: revisión */}
          <aside className={s.panel}>
            <h3 className={s.h3}>Revisión</h3>
            {report.progress && (
              <div className={s.progress}>
                {([['Actores', report.progress.actors], ['Casos de uso', report.progress.usecases], ['Conexiones', report.progress.links]] as [string, [number, number]][]).map(([n, [a, b]]) => (
                  <div key={n}><div className={s.bar}><span style={{ width: `${(a / b) * 100}%` }} /></div><small>{n}: {a} de {b}</small></div>
                ))}
              </div>
            )}
            <div className={s.row}>
              <button className={`${s.btn} ${s.primary}`} onClick={() => setChecked(true)}>✔ Revisar mi diagrama</button>
              {challenge && <button className={s.btn} disabled={hintsShown >= nextHint.length} onClick={() => setHintsShown(hintsShown + 1)}>💡 Pista</button>}
            </div>

            {hintsShown > 0 && (
              <ol className={s.hints}>{nextHint.slice(0, hintsShown).map((h, i) => <li key={i}>{h}</li>)}</ol>
            )}

            {checked && (
              <>
                {report.passed ? (
                  <div className={s.win}>
                    <b>🎉 {challenge ? '¡Reto superado!' : '¡Tu diagrama no tiene errores!'}</b>
                    {challenge && <p>{challenge.lesson}</p>}
                    <p>Siguiente paso: ver cómo se convierte en clases.</p>
                  </div>
                ) : (
                  <p className={s.muted}>{errors ? `Hay ${errors} error${errors > 1 ? 'es' : ''} para corregir.` : challenge ? 'Sin errores, pero todavía falta completar el reto.' : 'Revisá los avisos.'}</p>
                )}
                <ul className={s.issues}>
                  {issues.map((i: Issue) => (
                    <li key={i.id} className={`${s.issue} ${s['issue_' + i.severity]}`} onClick={() => i.shapeIds[0] && setSelectedId(i.shapeIds[0])}>
                      <b>{ICON[i.severity]} {i.title}</b>
                      <p><u>Por qué:</u> {i.why}</p>
                      <p><u>Cómo arreglarlo:</u> {i.fix}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button className={`${s.btn} ${s.primary} ${s.wide}`} disabled={!report.passed || ucCount === 0} onClick={() => { setChecked(true); setPhase('classes'); }}
              title={report.passed ? '' : 'Primero revisá y corregí tu diagrama'}>
              🧩 Convertir en clases
            </button>
            {!report.passed && <small className={s.muted}>Se habilita cuando tu diagrama esté correcto.</small>}
          </aside>
        </div>
      )}
    </div>
  );
}