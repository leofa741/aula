import type { Challenge, Diagram, Issue, Link, LinkKind, Report, Shape } from './types';
import { matchScore, norm, startsWithVerb } from './text';

export const DEFAULT_NAMES = { actor: 'Actor', usecase: 'Caso de uso', system: 'Sistema' } as const;
export const UC_RX = 70;
export const UC_RY = 28;

const byId = (d: Diagram) => new Map(d.shapes.map((s) => [s.id, s]));
export const inside = (sys: Shape, p: { x: number; y: number }) =>
  p.x >= sys.x && p.x <= sys.x + (sys.w ?? 0) && p.y >= sys.y && p.y <= sys.y + (sys.h ?? 0);

/** ¿Se puede unir A con B con este tipo de vínculo? Si no, explica por qué (para enseñar). */
export function canLink(d: Diagram, kind: LinkKind, fromId: string, toId: string): { ok: true } | { ok: false; why: string } {
  const m = byId(d);
  const a = m.get(fromId), b = m.get(toId);
  if (!a || !b) return { ok: false, why: 'Elegí dos figuras del lienzo.' };
  if (a.id === b.id) return { ok: false, why: 'Una figura no se conecta con sí misma.' };
  if (a.kind === 'system' || b.kind === 'system') return { ok: false, why: 'El límite del sistema es solo un rectángulo que agrupa casos de uso: no se conecta con líneas.' };
  if (kind === 'association') {
    if (a.kind === b.kind) return { ok: false, why: 'La asociación une a un ACTOR con un CASO DE USO. Dos actores no se conectan entre sí: un actor interactúa con el sistema, no con otros actores (si uno es un tipo del otro, usá generalización).' };
  }
  if (kind === 'include' || kind === 'extend') {
    if (a.kind !== 'usecase' || b.kind !== 'usecase') return { ok: false, why: `«${kind}» une casos de uso entre sí. Un actor no puede "incluir" ni "extender" nada.` };
  }
  if (kind === 'generalization' && a.kind !== b.kind) return { ok: false, why: 'La generalización une dos figuras del mismo tipo: actor con actor, o caso de uso con caso de uso.' };
  const dup = d.links.find((l) => l.kind === kind && ((l.from === fromId && l.to === toId) || (kind === 'association' && l.from === toId && l.to === fromId)));
  if (dup) return { ok: false, why: 'Esa conexión ya existe.' };
  if ((kind === 'include' || kind === 'extend') && d.links.some((l) => l.kind === kind && l.from === toId && l.to === fromId)) {
    return { ok: false, why: `Ya existe un «${kind}» en sentido contrario. Dos casos de uso no pueden incluirse (o extenderse) mutuamente: sería un círculo sin fin.` };
  }
  return { ok: true };
}

/** Normaliza la dirección: la asociación siempre se guarda actor → caso de uso. */
export function normalizeLink(d: Diagram, kind: LinkKind, fromId: string, toId: string): { from: string; to: string } {
  if (kind !== 'association') return { from: fromId, to: toId };
  const a = d.shapes.find((s) => s.id === fromId);
  return a?.kind === 'actor' ? { from: fromId, to: toId } : { from: toId, to: fromId };
}

/** Empareja lo que dibujó el alumno con los elementos esperados del reto (sin exigir el mismo texto). */
export function matchShapes(d: Diagram, ch: Challenge): Map<string, string> {
  const pairs: { shape: string; exp: string; score: number }[] = [];
  for (const s of d.shapes) {
    if (s.kind === 'system') continue;
    const list = s.kind === 'actor' ? ch.actors : ch.usecases;
    for (const e of list) pairs.push({ shape: s.id, exp: e.id, score: matchScore(s.label, [e.label, ...e.aliases]) });
  }
  pairs.sort((x, y) => y.score - x.score);
  const out = new Map<string, string>();
  const usedExp = new Set<string>();
  for (const p of pairs) {
    if (p.score < 0.6 || out.has(p.shape) || usedExp.has(p.exp)) continue;
    out.set(p.shape, p.exp);
    usedExp.add(p.exp);
  }
  return out;
}

export function validate(d: Diagram, ch: Challenge | null): Report {
  const issues: Issue[] = [];
  const add = (i: Issue) => issues.push(i);
  const shapes = d.shapes;
  const systems = shapes.filter((s) => s.kind === 'system');
  const actors = shapes.filter((s) => s.kind === 'actor');
  const ucs = shapes.filter((s) => s.kind === 'usecase');
  const linksOf = (id: string) => d.links.filter((l) => l.from === id || l.to === id);

  if (!shapes.length) {
    add({ id: 'empty', severity: 'tip', shapeIds: [], title: 'Lienzo vacío', why: 'Todo diagrama de casos de uso cuenta quién usa el sistema y qué puede hacer con él.', fix: 'Empezá arrastrando el rectángulo del sistema y luego un actor.' });
  }

  if (ucs.length && !systems.length) {
    add({ id: 'no-system', severity: 'warning', shapeIds: [], title: 'Falta el límite del sistema', why: 'El rectángulo dice qué está adentro del sistema (los casos de uso) y qué está afuera (los actores). Sin él no se ve dónde termina lo que vas a programar.', fix: 'Arrastrá el rectángulo "Sistema" y poné adentro los casos de uso.' });
  }
  if (systems.length > 1) {
    add({ id: 'many-systems', severity: 'tip', shapeIds: systems.map((s) => s.id), title: 'Hay más de un sistema', why: 'Normalmente un diagrama describe un solo sistema. Varios rectángulos suelen indicar que se mezclaron dos proyectos.', fix: 'Dejá un solo rectángulo, salvo que de verdad estés modelando dos sistemas.' });
  }

  for (const uc of ucs) {
    if (systems.length && !systems.some((s) => inside(s, uc))) {
      add({ id: `uc-out-${uc.id}`, severity: 'error', shapeIds: [uc.id], title: `"${uc.label}" está fuera del sistema`, why: 'Un caso de uso es algo que HACE el sistema, así que tiene que estar dentro del rectángulo.', fix: 'Arrastralo adentro del rectángulo del sistema.' });
    }
  }
  for (const a of actors) {
    if (systems.some((s) => inside(s, a))) {
      add({ id: `actor-in-${a.id}`, severity: 'error', shapeIds: [a.id], title: `"${a.label}" está dentro del sistema`, why: 'Un actor es quien USA el sistema, así que está afuera. Lo que está adentro es lo que el sistema hace.', fix: 'Sacalo del rectángulo.' });
    }
  }

  // Nombres
  for (const s of [...actors, ...ucs]) {
    const isDefault = norm(s.label) === norm(DEFAULT_NAMES[s.kind as 'actor' | 'usecase']);
    if (!s.label.trim() || isDefault) {
      add({ id: `name-${s.id}`, severity: 'warning', shapeIds: [s.id], title: 'Falta ponerle nombre', why: 'Un nombre claro es la mitad del diagrama: quien lo lea tiene que entender qué es sin preguntarte.', fix: s.kind === 'actor' ? 'Poné un rol, por ejemplo "Bibliotecario" o "Cliente".' : 'Poné un verbo y un objeto, por ejemplo "Prestar libro".' });
      continue;
    }
    if (s.kind === 'usecase') {
      if (!startsWithVerb(s.label)) {
        add({ id: `verb-${s.id}`, severity: 'warning', shapeIds: [s.id], title: `"${s.label}" no empieza con un verbo`, why: 'Un caso de uso es una acción que un actor quiere lograr, así que se nombra con un verbo en infinitivo y un objeto. Más adelante, el verbo se convierte en el método de una clase.', fix: 'Probá algo como "Registrar ' + s.label.toLowerCase() + '".' });
      }
      const n = norm(s.label);
      if (n.split(' ').length > 6 || / (y|e) /.test(` ${n} `) || /[/,]/.test(s.label)) {
        add({ id: `big-${s.id}`, severity: 'warning', shapeIds: [s.id], title: `"${s.label}" parece hacer varias cosas`, why: 'Cada caso de uso debe lograr UNA sola cosa con valor para el actor. Si lleva "y" o una lista, en realidad son varios casos de uso.', fix: 'Separalo en un caso de uso por cada cosa.' });
      }
    }
    if (s.kind === 'actor' && startsWithVerb(s.label)) {
      add({ id: `actor-verb-${s.id}`, severity: 'warning', shapeIds: [s.id], title: `"${s.label}" parece una acción, no un rol`, why: 'Un actor representa QUIÉN usa el sistema (un rol), no lo que hace. Las acciones van en los casos de uso.', fix: 'Cambialo por un rol, por ejemplo "Cliente" o "Administrador".' });
    }
  }
  const seen = new Map<string, Shape>();
  for (const s of [...actors, ...ucs]) {
    const k = `${s.kind}:${norm(s.label)}`;
    if (!s.label.trim()) continue;
    const prev = seen.get(k);
    if (prev) add({ id: `dup-${s.id}`, severity: 'warning', shapeIds: [prev.id, s.id], title: `"${s.label}" está repetido`, why: 'Dos figuras con el mismo nombre confunden: parecen lo mismo o una está de más.', fix: 'Borrá una o diferenciá los nombres.' });
    else seen.set(k, s);
  }

  // Conexiones
  for (const a of actors) {
    if (!linksOf(a.id).length) add({ id: `actor-alone-${a.id}`, severity: 'warning', shapeIds: [a.id], title: `"${a.label}" no participa en nada`, why: 'Un actor que no se conecta con ningún caso de uso no usa el sistema para nada. Sobra, o falta una conexión.', fix: 'Conectalo (asociación) con los casos de uso que realiza.' });
  }
  for (const uc of ucs) {
    if (!linksOf(uc.id).length) add({ id: `uc-alone-${uc.id}`, severity: 'error', shapeIds: [uc.id], title: `"${uc.label}" está suelto`, why: 'Todo caso de uso lo inicia alguien (un actor) o lo usa otro caso de uso. Si nadie lo usa, no hay razón para que exista.', fix: 'Conectalo con un actor o con otro caso de uso.' });
  }
  // ¿Quién inicia cada caso de uso? Se propaga desde los actores por include/extend.
  const reach = new Set<string>();
  for (const l of d.links) if (l.kind === 'association') reach.add(l.to);
  let changed = true;
  while (changed) {
    changed = false;
    for (const l of d.links) {
      const target = l.kind === 'include' && reach.has(l.from) ? l.to : l.kind === 'extend' && reach.has(l.to) ? l.from : null;
      if (target && !reach.has(target)) { reach.add(target); changed = true; }
    }
  }
  for (const uc of ucs) {
    if (linksOf(uc.id).length && !reach.has(uc.id)) {
      add({ id: `uc-nobody-${uc.id}`, severity: 'warning', shapeIds: [uc.id], title: `Nadie inicia "${uc.label}"`, why: 'Está conectado, pero ningún actor llega hasta él, ni directamente ni a través de otro caso de uso.', fix: 'Conectalo a un actor, o revisá la dirección de las flechas de «include» y «extend».' });
    }
  }

  // Comparación con el reto
  let progress: Report['progress'] = null;
  const missingHints: string[] = [];
  let allDone = true;
  if (ch) {
    const mapping = matchShapes(d, ch);
    const found = new Set(mapping.values());
    const shapeFor = (expId: string) => [...mapping.entries()].find(([, e]) => e === expId)?.[0] ?? null;
    let aDone = 0, uDone = 0, lDone = 0;
    for (const e of ch.actors) { if (found.has(e.id)) aDone++; else missingHints.push(e.hint); }
    for (const e of ch.usecases) { if (found.has(e.id)) uDone++; else missingHints.push(e.hint); }
    for (const el of ch.links) {
      const sa = shapeFor(el.from), sb = shapeFor(el.to);
      if (!sa || !sb) { missingHints.push(el.hint); continue; }
      const between = d.links.filter((l) => (l.from === sa && l.to === sb) || (l.from === sb && l.to === sa));
      const exact = between.find((l) => l.kind === el.kind && (el.kind === 'association' || (l.from === sa && l.to === sb)));
      if (exact) { lDone++; continue; }
      const sameKind = between.find((l) => l.kind === el.kind);
      const other = between.find((l) => l.kind !== el.kind);
      const A = d.shapes.find((s) => s.id === sa)!.label, B = d.shapes.find((s) => s.id === sb)!.label;
      if (sameKind) {
        add({ id: `rev-${sameKind.id}`, severity: 'error', shapeIds: [sa, sb], title: `La flecha de «${el.kind}» entre "${A}" y "${B}" está al revés`,
          why: el.kind === 'include' ? `«include» sale del caso de uso que NECESITA al otro y apunta al que se incluye. Acá "${A}" necesita a "${B}", no al revés.`
            : el.kind === 'extend' ? `«extend» sale del paso opcional y apunta al caso de uso base. Acá "${A}" es el que extiende a "${B}".`
              : 'La generalización sale del caso particular (hijo) y apunta al general (padre).',
          fix: 'Borrá la flecha y volvé a dibujarla en el otro sentido.' });
      } else if (other) {
        const why = el.kind === 'include'
          ? `Entre "${A}" y "${B}", ¿el paso ocurre SIEMPRE o solo A VECES? Acá ocurre siempre, así que es «include», no «${other.kind}».`
          : el.kind === 'extend'
            ? `Entre "${A}" y "${B}", ¿el paso ocurre siempre o solo bajo una condición? Acá es opcional, así que es «extend», no «${other.kind}».`
            : `Entre "${A}" y "${B}" la relación correcta es ${el.kind === 'association' ? 'una asociación' : '«' + el.kind + '»'}, no «${other.kind}».`;
        add({ id: `kind-${other.id}`, severity: 'error', shapeIds: [sa, sb], title: `"${A}" y "${B}": tipo de conexión equivocado`, why, fix: `Cambiá esa conexión por ${el.kind === 'association' ? 'una asociación' : '«' + el.kind + '»'}.` });
      } else missingHints.push(el.hint);
    }
    progress = { actors: [aDone, ch.actors.length], usecases: [uDone, ch.usecases.length], links: [lDone, ch.links.length] };
    allDone = aDone === ch.actors.length && uDone === ch.usecases.length && lDone === ch.links.length;

    // Figuras que el reto no esperaba (solo una nota, no un error)
    const extras = [...actors, ...ucs].filter((s) => !mapping.has(s.id) && s.label.trim() && !issues.some((i) => i.id === `name-${s.id}`));
    if (extras.length) {
      const names = extras.map((s) => `"${s.label}"`).join(', ');
      add({ id: 'extras', severity: 'tip', shapeIds: extras.map((s) => s.id), title: `${names} no aparece${extras.length > 1 ? 'n' : ''} en la historia`, why: 'Cada actor y cada caso de uso tiene que salir del enunciado. Puede pasar que sobre, o que lo hayas nombrado con palabras muy distintas a las de la historia y por eso no lo reconozco.', fix: 'Releé la historia. Si la figura corresponde a algo que ahí aparece, renombrala con palabras parecidas (por ejemplo, el mismo verbo y el mismo objeto). Si no aparece en la historia, borrala. Tocá este aviso para ver cuál es.' });
    }
  } else {
    // Modo libre: una sugerencia general sobre «include»
    const incCount = new Map<string, number>();
    for (const l of d.links) if (l.kind === 'include') incCount.set(l.to, (incCount.get(l.to) ?? 0) + 1);
    for (const [id, n] of incCount) if (n === 1) {
      const s = shapes.find((x) => x.id === id);
      if (s) add({ id: `inc-one-${id}`, severity: 'tip', shapeIds: [id], title: `"${s.label}" solo lo incluye un caso de uso`, why: '«include» sirve sobre todo para no repetir un paso que varios casos de uso comparten. Si lo usa uno solo, quizás no hace falta separarlo.', fix: 'Dejalo así si el paso es grande o importante; si no, integralo al caso de uso que lo usa.' });
    }
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const hasContent = ucs.length > 0 && actors.length > 0;
  return { issues, progress, missingHints, passed: ch ? errors === 0 && allDone && !!systems.length && !issues.some((i) => i.id === 'no-system') : errors === 0 && hasContent && systems.length > 0 };
}