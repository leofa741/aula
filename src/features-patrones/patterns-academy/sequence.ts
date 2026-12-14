import type { PClass, PDiagram } from './types';

/** Un participante del diagrama de secuencia (una "columna" con su línea de vida). */
export interface SeqParticipant { id: string; name: string; subtitle?: string; kind: 'actor' | 'object' | 'new' }
/**
 * call: llamada a un método · create: construcción de un objeto · return: respuesta.
 * "why" es la explicación didáctica que se muestra al avanzar paso a paso.
 */
export interface SeqMessage { from: string; to: string; label: string; kind: 'call' | 'create' | 'return'; why: string }
export interface SeqScenario { id: string; title: string; intro: string; participants: SeqParticipant[]; messages: SeqMessage[] }

const camel = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const clean = (m: string | undefined, fallback: string) => (m ?? '').trim().replace(/[^A-Za-z0-9_$]/g, '') || fallback;
const first = (c: PClass, fallback: string, re?: RegExp) => {
  const ms = c.methods.map((m) => m.trim()).filter(Boolean);
  return clean((re ? ms.find((m) => re.test(m)) : undefined) ?? ms[0], fallback);
};

class B {
  participants: SeqParticipant[] = [];
  messages: SeqMessage[] = [];
  who(id: string, name: string, kind: SeqParticipant['kind'], subtitle?: string) {
    if (!this.participants.some((p) => p.id === id)) this.participants.push({ id, name, kind, subtitle });
    return id;
  }
  call(from: string, to: string, label: string, why: string) { this.messages.push({ from, to, label, kind: 'call', why }); }
  create(from: string, to: string, label: string, why: string) { this.messages.push({ from, to, label, kind: 'create', why }); }
  ret(from: string, to: string, label: string, why: string) { this.messages.push({ from, to, label, kind: 'return', why }); }
}

/**
 * Genera, a partir del diagrama de clases del alumno, los diagramas de secuencia que muestran
 * cómo colaboran los objetos en tiempo de ejecución. Usa los nombres reales de sus clases y métodos.
 * Devuelve null si todavía falta alguna pieza del patrón.
 */
export function buildSequence(d: PDiagram, challengeId: string | null): SeqScenario[] | null {
  if (!challengeId) return null;
  const byId = new Map(d.classes.map((c) => [c.id, c]));
  const of = (id: string) => byId.get(id);
  const implementers = (id: string) => d.links.filter((l) => (l.kind === 'implement' || l.kind === 'inherit') && l.to === id).map((l) => of(l.from)).filter((c): c is PClass => !!c);
  const concrete = (id: string) => implementers(id).filter((c) => c.kind === 'class');
  const outs = (id: string, ...k: string[]) => d.links.filter((l) => l.from === id && k.includes(l.kind));
  const usesOf = (id: string) => outs(id, 'assoc', 'depend').map((l) => of(l.to)).filter((c): c is PClass => !!c);
  const best = (pred: (c: PClass) => boolean) => d.classes.filter(pred).sort((a, b) => implementers(b.id).length - implementers(a.id).length)[0] ?? null;
  const isAbs = (c: PClass) => c.kind === 'interface' || c.kind === 'abstract';
  const out: SeqScenario[] = [];

  if (challengeId === 'strategy') {
    const I = best(isAbs); if (!I) return null;
    const vars = concrete(I.id);
    const ctx = d.classes.find((c) => c.kind === 'class' && !vars.includes(c) && outs(c.id, 'assoc').some((l) => l.to === I.id));
    if (!ctx || vars.length < 1) return null;
    const pm = first(I, 'pagar'), cm = first(ctx, 'ejecutar');
    vars.slice(0, 2).forEach((v, i) => {
      const b = new B();
      const u = b.who('u', 'Usuario', 'actor');
      const c = b.who('c', ctx.name, 'object', `:${ctx.name}`);
      const p = b.who('p', v.name, 'object', `:${v.name}`);
      b.call(u, c, `${cm}()`, `El usuario le pide a ${ctx.name} que haga su trabajo. Fijate que no menciona ninguna forma concreta: no le hace falta.`);
      b.call(c, p, `${pm}()`, `${ctx.name} llama a ${pm}() sobre su campo de tipo ${I.name}. En este momento ese objeto es un "${v.name}", pero ${ctx.name} no lo sabe ni le importa: solo conoce el contrato.`);
      b.ret(p, c, 'resultado', `${v.name} hace su parte a su manera y devuelve el resultado.`);
      b.ret(c, u, 'listo', `${ctx.name} termina sin haber tenido ni un "if" para elegir la forma. Esa decisión se tomó antes, al elegir QUÉ objeto se le entregó.`);
      out.push({ id: `s${i}`, title: `Con ${v.name}`, intro: `Mismo flujo, objeto ${i === 0 ? 'concreto' : 'distinto'}: ${ctx.name} siempre hace lo mismo y el comportamiento cambia según el objeto que tenga.`, participants: b.participants, messages: b.messages });
    });
    const b = new B();
    const c = b.who('c', ctx.name, 'object', `:${ctx.name}`);
    const n = b.who('n', `Nueva${I.name}`, 'new', 'clase nueva');
    b.call(c, n, `${pm}()`, `La llamada es EXACTAMENTE la misma de antes. ${ctx.name} no sabe que ahora hay un objeto distinto.`);
    b.ret(n, c, 'resultado', `Solo hubo que escribir una clase nueva que implemente ${I.name}. ${ctx.name} quedó intacta: así se cumple "abierto para extender, cerrado para modificar".`);
    out.push({ id: 'new', title: '➕ Agregar una forma nueva', intro: `Qué pasa cuando aparece una forma nueva: se agrega una clase y ${ctx.name} no cambia.`, participants: b.participants, messages: b.messages });
    return out;
  }

  if (challengeId === 'factory') {
    const I = best(isAbs); if (!I) return null;
    const prods = concrete(I.id);
    const F = d.classes.find((c) => c.kind === 'class' && !prods.includes(c) && prods.filter((p) => outs(c.id, 'depend', 'assoc').some((l) => l.to === p.id)).length >= 2);
    if (!F || prods.length < 2) return null;
    const client = d.classes.find((c) => c.kind === 'class' && c.id !== F.id && !prods.includes(c) && outs(c.id, 'assoc', 'depend').some((l) => l.to === F.id));
    if (!client) return null;
    const cm = first(client, 'avisar'), fm = first(F, 'crear'), im = first(I, 'enviar');
    prods.slice(0, 2).forEach((pr, i) => {
      const b = new B();
      const u = b.who('u', 'Usuario', 'actor');
      const c = b.who('c', client.name, 'object', `:${client.name}`);
      const f = b.who('f', F.name, 'object', `:${F.name}`);
      const p = b.who('p', pr.name, 'new', `:${pr.name}`);
      b.call(u, c, `${cm}()`, `El usuario pide ${cm}() y ${client.name} necesita un objeto ${I.name}, pero no sabe cuál clase concreta usar.`);
      b.call(c, f, `${fm}("${camel(pr.name)}")`, `${client.name} le pide el objeto a la fábrica indicando cuál quiere. Es la ÚNICA conexión que tiene: no conoce a ${pr.name}.`);
      b.create(f, p, `new ${pr.name}()`, `Solo ${F.name} conoce las clases concretas. Decide cuál construir según lo que le pidieron.`);
      b.ret(f, c, I.name, `La fábrica devuelve el objeto, pero ${client.name} lo recibe tipado como "${I.name}" (la interfaz), sin saber que adentro hay un "${pr.name}".`);
      b.call(c, p, `${im}()`, `${client.name} usa el objeto a través del contrato. Funciona igual con cualquier canal.`);
      b.ret(p, c, 'resultado', `${pr.name} hace su trabajo.`);
      b.ret(c, u, 'listo', `Si mañana aparece un canal nuevo, solo cambia ${F.name}. ${client.name} no se toca.`);
      out.push({ id: `f${i}`, title: `Pidiendo ${pr.name}`, intro: `La fábrica decide qué objeto crear; el cliente solo usa el resultado.`, participants: b.participants, messages: b.messages });
    });
    return out;
  }

  if (challengeId === 'observer') {
    const O = best(isAbs); if (!O) return null;
    const obs = concrete(O.id);
    const subjects = d.classes.filter((c) => c.kind === 'class' && !obs.includes(c) && outs(c.id, 'assoc').some((l) => l.to === O.id));
    const S = subjects.find((c) => outs(c.id, 'assoc').some((l) => l.to === O.id && l.many)) ?? subjects[0];
    if (!S || obs.length < 2) return null;
    const sm = S.methods.map((m) => m.trim()).filter(Boolean);
    const sub = clean(sm.find((m) => /suscrib|agreg|regist|attach|add/i.test(m)) ?? sm[0], 'suscribir');
    const not = clean(sm.find((m) => /notific|avis|emit|cambi/i.test(m) && clean(m, '') !== sub) ?? sm.find((m) => clean(m, '') !== sub), 'notificar');
    const um = first(O, 'actualizar');
    const [o1, o2] = obs;
    {
      const b = new B();
      const a = b.who('a', o1.name, 'object', `:${o1.name}`);
      const z = b.who('z', o2.name, 'object', `:${o2.name}`);
      const s = b.who('s', S.name, 'object', `:${S.name}`);
      b.call(a, s, `${sub}(this)`, `${o1.name} se anota por su cuenta. El sujeto lo guarda en su lista como un "${O.name}" cualquiera, sin saber que es ${o1.name}.`);
      b.call(z, s, `${sub}(this)`, `${o2.name} hace lo mismo. Por eso la asociación del sujeto es "guarda varios": la lista crece con cada interesado.`);
      out.push({ id: 'sub', title: '1 · Suscripción', intro: 'Primero, los interesados se anotan. Esto pasa una sola vez, antes de que haya cambios.', participants: b.participants, messages: b.messages });
    }
    {
      const b = new B();
      const x = b.who('x', 'Fuente', 'actor');
      const s = b.who('s', S.name, 'object', `:${S.name}`);
      const a = b.who('a', o1.name, 'object', `:${o1.name}`);
      const z = b.who('z', o2.name, 'object', `:${o2.name}`);
      b.call(x, s, `${not}()`, `Algo cambia (por ejemplo, llega un valor nuevo) y se le avisa al sujeto.`);
      b.call(s, a, `${um}()`, `El sujeto recorre su lista y llama a ${um}() en cada elemento. Usa el método del contrato ${O.name}, por eso no necesita conocer clases concretas.`);
      b.call(s, z, `${um}()`, `Mismo mensaje al siguiente de la lista. Cada observador reacciona a su manera (pantalla, app, alerta…).`);
      b.ret(s, x, 'listo', 'Un solo cambio llegó a todos los interesados, sin que el sujeto sepa quiénes son.');
      out.push({ id: 'chg', title: '2 · Hay un cambio', intro: 'Cuando algo cambia, el sujeto avisa a toda su lista.', participants: b.participants, messages: b.messages });
    }
    {
      const b = new B();
      const x = b.who('x', 'Fuente', 'actor');
      const n = b.who('n', `Nuevo${O.name}`, 'new', 'clase nueva');
      const s = b.who('s', S.name, 'object', `:${S.name}`);
      b.call(n, s, `${sub}(this)`, `Aparece un interesado nuevo y se anota. ${S.name} no necesita ningún cambio de código.`);
      b.call(x, s, `${not}()`, 'Llega el siguiente cambio.');
      b.call(s, n, `${um}()`, `El nuevo observador recibe el aviso como todos. Agregar interesados no modifica al sujeto.`);
      out.push({ id: 'new', title: '➕ Un observador nuevo', intro: `Se suma otro interesado: solo hay que crear una clase que implemente ${O.name}.`, participants: b.participants, messages: b.messages });
    }
    return out;
  }

  if (challengeId === 'repository') {
    const R = best((c) => c.kind === 'interface'); if (!R) return null;
    const impls = concrete(R.id);
    const serv = d.classes.find((c) => c.kind === 'class' && !impls.includes(c) && outs(c.id, 'assoc').some((l) => l.to === R.id));
    if (!serv || impls.length < 2) return null;
    const E = usesOf(R.id).find((e) => e.kind === 'class' && !impls.includes(e) && e.id !== serv.id);
    const rm = first(R, 'guardar'), sm = first(serv, 'registrar');
    const arg = E ? camel(E.name) : 'dato';
    impls.slice(0, 2).forEach((im, i) => {
      const memory = /memor|fake|mock|test|prueba/i.test(im.name) || (i === 1 && !/memor|fake|mock|test|prueba/i.test(impls[0].name));
      const b = new B();
      const u = b.who('u', 'Usuario', 'actor');
      const s = b.who('s', serv.name, 'object', `:${serv.name}`);
      const r = b.who('r', im.name, 'object', `:${im.name}`);
      b.call(u, s, `${sm}()`, `El usuario usa el servicio. Toda la lógica de negocio vive en ${serv.name}.`);
      b.call(s, r, `${rm}(${arg})`, `${serv.name} le pide a "${R.name}" que guarde. Quien responde ahora es ${im.name}${memory ? ', que trabaja en memoria: ideal para pruebas rápidas' : ', la implementación real'}. El servicio no lo sabe.`);
      b.ret(r, s, 'resultado', `${im.name} resuelve el acceso a datos a su manera.`);
      b.ret(s, u, 'listo', `${serv.name} nunca escribió SQL ni tocó la base: ${memory ? 'por eso se puede probar sin base de datos' : 'por eso se puede cambiar de base sin tocar la lógica'}.`);
      out.push({ id: `r${i}`, title: `Con ${im.name}`, intro: memory ? 'Mismo servicio, pero ahora con datos en memoria (como en las pruebas).' : 'El servicio trabajando con la implementación real.', participants: b.participants, messages: b.messages });
    });
    return out;
  }
  return null;
}
