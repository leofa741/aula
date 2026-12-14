import { norm } from './text';
import type { ClassKind, Issue, PClass, PDiagram, PLink, PLinkKind, Report, Role } from './types';

export const DEFAULT_NAMES: Record<ClassKind, string> = { class: 'Clase', interface: 'Interfaz', abstract: 'ClaseAbstracta' };
const isAbs = (c: PClass) => c.kind === 'interface' || c.kind === 'abstract';
const OK_NAME = /^[A-Z][A-Za-z0-9]*$/;
export const mname = (m: string) => norm(m).replace(/\s+/g, '');

export function canLink(d: PDiagram, kind: PLinkKind, fromId: string, toId: string): { ok: true } | { ok: false; why: string } {
  const a = d.classes.find((c) => c.id === fromId), b = d.classes.find((c) => c.id === toId);
  if (!a || !b) return { ok: false, why: 'Elegí dos clases del lienzo.' };
  if (a.id === b.id) return { ok: false, why: 'Una clase no se conecta consigo misma en este ejercicio.' };
  if (kind === 'implement') {
    if (b.kind !== 'interface') return { ok: false, why: '"Implementa" siempre apunta a una INTERFAZ. Si querés extender otra clase, usá "Hereda".' };
    if (a.kind === 'interface') return { ok: false, why: 'Una interfaz no implementa a otra: en ese caso se usa "Hereda" (una interfaz extiende a otra interfaz).' };
  }
  if (kind === 'inherit') {
    if (b.kind === 'interface' && a.kind !== 'interface') return { ok: false, why: 'Una clase no "hereda" de una interfaz: la implementa. Usá "Implementa".' };
    if (a.kind === 'interface' && b.kind !== 'interface') return { ok: false, why: 'Una interfaz solo puede extender a otra interfaz.' };
  }
  if (kind === 'assoc' && a.kind === 'interface') return { ok: false, why: 'Una interfaz solo define métodos: no guarda campos, así que no puede "tener" otra clase. Lo que sí puede es "usarla" (dependencia) cuando sus métodos reciben o devuelven ese tipo.' };
  if (d.links.some((l) => l.kind === kind && l.from === fromId && l.to === toId)) return { ok: false, why: 'Esa conexión ya existe.' };
  if ((kind === 'implement' || kind === 'inherit') && d.links.some((l) => (l.kind === 'implement' || l.kind === 'inherit') && l.from === toId && l.to === fromId)) return { ok: false, why: 'Eso crearía un círculo: A y B se heredarían mutuamente.' };
  return { ok: true };
}

const lbl = (c: PClass) => `"${c.name}"`;

export function validatePattern(d: PDiagram, challengeId: string | null, variants = 2): Report {
  const issues: Issue[] = [];
  const add = (i: Issue) => issues.push(i);
  const byId = new Map(d.classes.map((c) => [c.id, c]));
  const of = (id: string) => byId.get(id)!;
  const outs = (id: string, ...kinds: PLinkKind[]) => d.links.filter((l) => l.from === id && kinds.includes(l.kind));
  const implementers = (id: string) => d.links.filter((l) => (l.kind === 'implement' || l.kind === 'inherit') && l.to === id).map((l) => of(l.from)).filter(Boolean);
  const concreteImpl = (id: string) => implementers(id).filter((c) => c.kind === 'class');
  const usesOf = (id: string) => outs(id, 'assoc', 'depend').map((l) => of(l.to)).filter(Boolean);

  // ── reglas generales
  const names = new Map<string, PClass>();
  for (const c of d.classes) {
    const n = c.name.trim();
    if (!n || norm(n) === norm(DEFAULT_NAMES[c.kind])) add({ id: `name-${c.id}`, severity: 'warning', refs: [c.id], title: 'Falta ponerle nombre a una clase', why: 'Los nombres explican el rol de cada clase en el diseño. Sin ellos nadie entiende qué es cada pieza.', fix: 'Usá nombres descriptivos como "MedioDePago" o "Tarjeta".' });
    else {
      if (!OK_NAME.test(n)) add({ id: `fmt-${c.id}`, severity: 'warning', refs: [c.id], title: `${lbl(c)} no sigue el formato de nombres de clases`, why: 'Las clases se escriben en PascalCase: sin espacios, sin tildes y con mayúscula en cada palabra.', fix: 'Por ejemplo "MedioDePago".' });
      const prev = names.get(norm(n));
      if (prev) add({ id: `dup-${c.id}`, severity: 'error', refs: [prev.id, c.id], title: `${lbl(c)} está repetida`, why: 'Dos clases con el mismo nombre chocan en el código.', fix: 'Cambiale el nombre a una.' });
      else names.set(norm(n), c);
    }
    if (c.kind === 'interface' && !c.methods.some((m) => m.trim())) add({ id: `nomethod-${c.id}`, severity: 'error', refs: [c.id], title: `La interfaz ${lbl(c)} no tiene métodos`, why: 'Una interfaz es un contrato: dice QUÉ se puede hacer. Sin métodos no hay contrato y las clases que la implementan no tienen nada en común.', fix: 'Agregale al menos un método, por ejemplo "pagar".' });
    if (d.classes.length > 1 && !d.links.some((l) => l.from === c.id || l.to === c.id)) add({ id: `alone-${c.id}`, severity: 'warning', refs: [c.id], title: `${lbl(c)} no está conectada`, why: 'Una clase aislada no participa del diseño.', fix: 'Conectala con las clases con las que colabora.' });
  }
  // implementar = tener todos los métodos de la interfaz
  for (const l of d.links.filter((x) => x.kind === 'implement')) {
    const cls = of(l.from), itf = of(l.to);
    if (!cls || !itf) continue;
    const have = new Set(cls.methods.map(mname));
    const missing = itf.methods.filter((m) => m.trim() && !have.has(mname(m)));
    if (missing.length) add({ id: `notimpl-${l.id}`, severity: 'error', refs: [cls.id, itf.id], title: `${lbl(cls)} no implementa ${missing.map((m) => `"${m}"`).join(', ')} de ${lbl(itf)}`, why: 'Quien implementa una interfaz se compromete a tener TODOS sus métodos. Si falta alguno, el código no compila.', fix: `Agregá a ${lbl(cls)} ${missing.length > 1 ? 'los métodos' : 'el método'} ${missing.map((m) => `"${m}"`).join(', ')}.` });
  }

  // ── reglas del patrón
  const roles: Role[] = [];
  const missingHints: string[] = [];
  const need = (id: string, label: string, done: boolean, hint: string) => { roles.push({ id, label, done }); if (!done) missingHints.push(hint); return done; };
  const best = (pred: (c: PClass) => boolean) => d.classes.filter(pred).sort((a, b) => implementers(b.id).length - implementers(a.id).length)[0] ?? null;

  if (challengeId === 'strategy') {
    const I = best(isAbs);
    need('abs', 'Una interfaz para las formas de pago', !!I, 'Falta una interfaz (o clase abstracta) que represente "una forma de pago".');
    const vars = I ? concreteImpl(I.id) : [];
    need('vars', `Al menos 2 formas de pago que la implementen`, vars.length >= 2, 'La interfaz necesita al menos dos implementaciones (por ejemplo tarjeta y efectivo).');
    if (I && vars.length >= 2 && vars.length < variants) add({ id: 'fewvars', severity: 'tip', refs: vars.map((v) => v.id), title: `La historia menciona ${variants} formas de pago y tenés ${vars.length}`, why: 'Cada forma de pago de la historia debería ser una clase.', fix: 'Agregá las que falten.' });
    const ctx = I ? d.classes.filter((c) => c.kind === 'class' && !vars.includes(c) && outs(c.id, 'assoc').some((l) => l.to === I.id)) : [];
    need('ctx', 'Una clase (la compra) que guarda la interfaz', ctx.length > 0, 'Falta la clase Compra con una asociación hacia la interfaz: ella "tiene" una forma de pago.');
    let clean = ctx.length > 0;
    if (I) for (const c of d.classes) {
      if (vars.includes(c) || c.id === I.id) continue;
      for (const t of usesOf(c.id).filter((u) => vars.includes(u))) {
        clean = false;
        add({ id: `concrete-${c.id}-${t.id}`, severity: 'error', refs: [c.id, t.id], title: `${lbl(c)} conoce directamente a ${lbl(t)}`, why: `Si ${lbl(c)} depende de una forma de pago concreta, cada forma nueva obliga a modificarla: justo lo que Strategy quiere evitar. Tiene que depender solo de ${lbl(I)}.`, fix: `Borrá esa conexión y conectá ${lbl(c)} con ${lbl(I)}.` });
      }
    }
    need('clean', 'La compra no conoce ninguna forma de pago concreta', clean && ctx.length > 0, 'La compra debe depender solo de la interfaz, no de las formas de pago concretas.');
    if (I && I.methods.filter((m) => m.trim()).length === 0 && implementers(I.id).length) { /* ya lo marca nomethod */ }
  }

  if (challengeId === 'factory') {
    const I = best(isAbs);
    need('abs', 'Una interfaz común para las notificaciones', !!I, 'Falta una interfaz que represente "una notificación".');
    const prods = I ? concreteImpl(I.id) : [];
    need('prods', 'Al menos 2 canales que la implementen', prods.length >= 2, 'La interfaz necesita al menos dos implementaciones (por ejemplo email y SMS).');
    const fact = d.classes.filter((c) => c.kind === 'class' && !prods.includes(c) && prods.filter((p) => outs(c.id, 'depend', 'assoc').some((l) => l.to === p.id)).length >= 2);
    need('fact', 'Una fábrica que crea los canales concretos', fact.length > 0, 'Falta la fábrica: una clase que "usa o crea" (dependencia) a cada canal concreto.');
    const F = fact[0] ?? null;
    if (F && !F.methods.some((m) => m.trim())) add({ id: `fnomethod-${F.id}`, severity: 'error', refs: [F.id], title: `La fábrica ${lbl(F)} no tiene ningún método`, why: 'La fábrica existe para tener un método que crea y devuelve el objeto correcto (por ejemplo "crear").', fix: 'Agregale un método "crear".' });
    need('fmethod', 'La fábrica tiene un método para crear', !!F && F.methods.some((m) => m.trim()), 'La fábrica necesita un método (por ejemplo "crear").');
    const clients = I && F ? d.classes.filter((c) => c.kind === 'class' && c.id !== F.id && !prods.includes(c) && outs(c.id, 'assoc', 'depend').some((l) => l.to === F.id)) : [];
    need('client', 'Un cliente que usa la fábrica', clients.length > 0, 'Falta un cliente (la clase que quiere notificar) conectado con la fábrica.');
    need('clientabs', 'El cliente también conoce la interfaz', !!I && clients.some((c) => usesOf(c.id).some((u) => u.id === I.id)), 'El cliente debe usar la interfaz de la notificación que le devuelve la fábrica.');
    let clean = clients.length > 0;
    for (const c of clients) for (const t of usesOf(c.id).filter((u) => prods.includes(u))) {
      clean = false;
      add({ id: `cconcrete-${c.id}-${t.id}`, severity: 'error', refs: [c.id, t.id], title: `El cliente ${lbl(c)} conoce directamente a ${lbl(t)}`, why: `El sentido de la fábrica es que SOLO ella conozca las clases concretas. Si ${lbl(c)} también las conoce, la fábrica no sirve de nada.`, fix: `Que ${lbl(c)} use únicamente la fábrica y la interfaz.` });
    }
    need('cleanclient', 'El cliente no conoce los canales concretos', clean, 'El cliente no debe conectarse con ningún canal concreto.');
  }

  if (challengeId === 'observer') {
    const O = best(isAbs);
    need('abs', 'Una interfaz Observador', !!O, 'Falta una interfaz que represente a "alguien interesado en el cambio".');
    const obs = O ? concreteImpl(O.id) : [];
    need('obs', 'Al menos 2 observadores concretos', obs.length >= 2, 'La interfaz necesita al menos dos implementaciones (por ejemplo pantalla web y app).');
    const subj = O ? d.classes.filter((c) => c.kind === 'class' && !obs.includes(c) && outs(c.id, 'assoc').some((l) => l.to === O.id)) : [];
    need('subj', 'Un sujeto (la cotización) que guarda la interfaz', subj.length > 0, 'Falta el sujeto: una clase con una asociación hacia la interfaz Observador.');
    // si hay varios candidatos, nos quedamos con el que ya tiene la lista marcada
    const S = (O ? subj.find((c) => outs(c.id, 'assoc').some((l) => l.to === O.id && l.many)) : null) ?? subj[0] ?? null;
    need('many', 'El sujeto guarda varios observadores (lista)', !!S && !!O && outs(S.id, 'assoc').some((l) => l.to === O.id && l.many), 'En la asociación del sujeto marcá "guarda varios": un sujeto avisa a muchos observadores.');
    need('methods', 'El sujeto tiene métodos para suscribir y notificar', !!S && S.methods.filter((m) => m.trim()).length >= 2, 'El sujeto necesita al menos dos métodos (por ejemplo "suscribir" y "notificar").');
    let clean = !!S;
    if (S) for (const t of usesOf(S.id).filter((u) => obs.includes(u))) {
      clean = false;
      add({ id: `sconcrete-${t.id}`, severity: 'error', refs: [S.id, t.id], title: `El sujeto ${lbl(S)} conoce directamente a ${lbl(t)}`, why: 'En Observer el sujeto solo conoce la interfaz. Si conoce a los observadores concretos, cada interesado nuevo obliga a modificarlo.', fix: `Borrá esa conexión: ${lbl(t)} se suscribe solo, desde afuera.` });
    }
    need('clean', 'El sujeto no conoce observadores concretos', clean, 'El sujeto no debe conectarse con ningún observador concreto.');
  }

  if (challengeId === 'repository') {
    const R = best((c) => c.kind === 'interface');
    need('abs', 'Una interfaz del repositorio', !!R, 'Falta una INTERFAZ que defina las operaciones de acceso a datos.');
    const impls = R ? concreteImpl(R.id) : [];
    need('impls', 'Dos implementaciones (base real y memoria)', impls.length >= 2, 'Necesitás al menos dos implementaciones: una para la base real y otra en memoria para pruebas.');
    const serv = R ? d.classes.filter((c) => c.kind === 'class' && !impls.includes(c) && outs(c.id, 'assoc').some((l) => l.to === R.id)) : [];
    need('serv', 'Un servicio que guarda la interfaz', serv.length > 0, 'Falta el servicio: una clase con una asociación hacia la interfaz del repositorio.');
    need('entity', 'El repositorio maneja una entidad', !!R && outs(R.id, 'depend', 'assoc').length === 0 ? false : !!R && usesOf(R.id).some((e) => e.kind === 'class' && !impls.includes(e) && !serv.includes(e)), 'La interfaz debe estar conectada (dependencia) con la entidad que maneja, por ejemplo Usuario.');
    let clean = serv.length > 0;
    for (const sv of serv) for (const t of usesOf(sv.id).filter((u) => impls.includes(u))) {
      clean = false;
      add({ id: `rconcrete-${sv.id}-${t.id}`, severity: 'error', refs: [sv.id, t.id], title: `El servicio ${lbl(sv)} conoce directamente a ${lbl(t)}`, why: `Si el servicio conoce una implementación concreta, queda atado a ella: no se puede probar con datos en memoria ni cambiar de base sin modificarlo. Tiene que depender solo de la interfaz.`, fix: `Conectá el servicio únicamente con ${lbl(R!)}.` });
    }
    need('clean', 'El servicio no conoce ninguna implementación concreta', clean, 'El servicio debe depender solo de la interfaz.');
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const passed = errors === 0 && d.classes.length > 0 && (challengeId ? roles.length > 0 && roles.every((r) => r.done) : true);
  return { issues, roles, missingHints, passed };
}