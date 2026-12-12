import type { Challenge, ClassBox, ClassLink, ClassModel, Diagram, ExpectedEntity } from './types';
import { camel, norm, pascal, stem, tokens } from './text';
import { matchShapes } from './validate';

const GENERIC_NOUNS = new Set(['sistema', 'dato', 'informacion', 'dinero', 'pantalla', 'sesion', 'pin']);
const col = { boundary: 30, control: 330, entity: 650 };
const ROW = 190;

/** Entidad que sugiere un caso de uso cuando no hay reto: el sustantivo que sigue al verbo ("Prestar libro" → Libro). */
function guessEntity(label: string): string | null {
  const t = tokens(label).slice(1).filter((w) => !GENERIC_NOUNS.has(w));
  const noun = t[t.length - 1];
  return noun && noun.length > 2 ? pascal(noun) : null;
}

export function convertToClasses(d: Diagram, ch: Challenge | null): ClassModel {
  const mapping = ch ? matchShapes(d, ch) : new Map<string, string>();
  const ucs = d.shapes.filter((s) => s.kind === 'usecase' && s.label.trim());
  const actorsOf = (ucId: string) => d.links.filter((l) => l.kind === 'association' && l.to === ucId).map((l) => d.shapes.find((s) => s.id === l.from)?.label).filter(Boolean) as string[];

  const classes: ClassBox[] = [];
  const links: ClassLink[] = [];
  const notes: string[] = [];
  const idOf = (prefix: string, key: string) => `${prefix}-${key}`;
  const boundaryId = (ucId: string) => idOf('b', ucId);
  const controlId = (ucId: string) => idOf('c', ucId);

  // 1) Pantallas (boundary)
  ucs.forEach((uc, i) => {
    const actors = actorsOf(uc.id);
    const who = actors.length ? actors.join(' y ') : 'el usuario';
    classes.push({
      id: boundaryId(uc.id), name: `Vista${pascal(uc.label)}`, stereotype: 'boundary', attributes: [],
      methods: [{ name: 'mostrar', params: '', returns: 'void' }, { name: 'enviarSolicitud', params: '', returns: 'void' }],
      why: `${who} necesita una pantalla (o formulario) para "${uc.label}". Esta clase es la frontera entre la persona y el sistema: muestra información y recibe lo que la persona hace, pero no toma decisiones.`,
      from: [uc.id], x: col.boundary, y: 30 + i * ROW,
    });
  });
  // 2) Controladores (control)
  ucs.forEach((uc, i) => {
    classes.push({
      id: controlId(uc.id), name: `Control${pascal(uc.label)}`, stereotype: 'control', attributes: [],
      methods: [{ name: camel(uc.label), params: '', returns: 'void' }],
      why: `Alguien tiene que coordinar los pasos de "${uc.label}": validar, decidir, pedir datos a otras clases. Ese es el controlador. Su método lleva el nombre del caso de uso, por eso el nombre tiene que ser un verbo.`,
      from: [uc.id], x: col.control, y: 30 + i * ROW,
    });
    links.push({ id: idOf('l-bc', uc.id), from: boundaryId(uc.id), to: controlId(uc.id), kind: 'association', label: 'pide a',
      why: 'La pantalla no decide nada: le pasa lo que pidió la persona al controlador. Así podés cambiar la pantalla sin tocar la lógica.' });
  });

  // 3) Entidades
  const entityDefs = new Map<string, { def: ExpectedEntity | null; ucIds: Set<string>; name: string }>();
  for (const uc of ucs) {
    const exp = mapping.get(uc.id);
    const fromChallenge = ch && exp ? ch.entities.filter((e) => e.usecaseIds.includes(exp)) : [];
    const names = fromChallenge.length ? fromChallenge.map((e) => e.name) : (() => { const g = guessEntity(uc.label); return g ? [g] : []; })();
    for (const n of names) {
      const cur = entityDefs.get(n) ?? { def: ch?.entities.find((e) => e.name === n) ?? null, ucIds: new Set<string>(), name: n };
      cur.ucIds.add(uc.id);
      entityDefs.set(n, cur);
    }
  }
  [...entityDefs.values()].forEach((e, i) => {
    const used = [...e.ucIds].map((id) => ucs.find((u) => u.id === id)!.label);
    classes.push({
      id: idOf('e', e.name), name: e.name, stereotype: 'entity',
      attributes: e.def ? e.def.attrs : [{ name: 'id', type: 'number' }, { name: 'nombre', type: 'string' }],
      methods: [],
      why: e.def ? e.def.why : `"${used.join('", "')}" trabaja con ${e.name}: el sistema necesita recordarlo. Los datos que guarda quedan como atributos. (Estos atributos son un punto de partida: agregá los que necesite tu problema.)`,
      from: [...e.ucIds], x: col.entity, y: 30 + i * ROW,
    });
    for (const ucId of e.ucIds) {
      links.push({ id: idOf('l-ce', `${ucId}-${e.name}`), from: controlId(ucId), to: idOf('e', e.name), kind: 'association', label: 'usa',
        why: `El controlador lee o modifica ${e.name} para poder completar el caso de uso.` });
    }
  });
  if (ch) {
    for (const r of ch.entityRelations) {
      if (entityDefs.has(r.from) && entityDefs.has(r.to)) {
        links.push({ id: idOf('l-ee', `${r.from}-${r.to}`), from: idOf('e', r.from), to: idOf('e', r.to), kind: 'association', label: r.label, fromMult: r.fromMult, toMult: r.toMult, why: r.why });
      }
    }
  }

  // 4) include / extend / generalización → relaciones entre controladores
  const lab = (id: string) => ucs.find((u) => u.id === id)?.label ?? '';
  for (const l of d.links) {
    if (!ucs.some((u) => u.id === l.from) || !ucs.some((u) => u.id === l.to)) continue;
    if (l.kind === 'include') links.push({ id: idOf('l-inc', l.id), from: controlId(l.from), to: controlId(l.to), kind: 'dependency', label: 'usa siempre',
      why: `"${lab(l.from)}" incluye "${lab(l.to)}": su controlador llama al otro en cada ejecución. Esa lógica queda escrita una sola vez y se reutiliza.` });
    else if (l.kind === 'extend') links.push({ id: idOf('l-ext', l.id), from: controlId(l.to), to: controlId(l.from), kind: 'dependency', label: 'a veces usa',
      why: `"${lab(l.from)}" es opcional dentro de "${lab(l.to)}": el controlador base solo llama a la extensión cuando se cumple la condición (un "if" en el código).` });
    else if (l.kind === 'generalization') links.push({ id: idOf('l-gen', l.id), from: controlId(l.from), to: controlId(l.to), kind: 'inheritance', label: 'hereda de',
      why: `"${lab(l.from)}" es un caso particular de "${lab(l.to)}": su controlador hereda el comportamiento general.` });
  }
  if (d.links.some((l) => l.kind === 'generalization' && d.shapes.find((s) => s.id === l.from)?.kind === 'actor')) {
    notes.push('Los actores no se convierten en clases del dominio: son personas fuera del sistema. Si un actor también se guarda en el sistema (por ejemplo un Socio), aparece como entidad por otro motivo.');
  }
  if (!classes.length) notes.push('Agregá al menos un caso de uso con nombre para poder convertirlo en clases.');

  const ent = classes.filter((c) => c.stereotype === 'entity').map((c) => c.id);
  const bnd = classes.filter((c) => c.stereotype === 'boundary').map((c) => c.id);
  const ctl = classes.filter((c) => c.stereotype === 'control').map((c) => c.id);
  const steps = [
    { title: '1. Cada caso de uso necesita una pantalla', text: 'Las personas no hablan con el sistema directamente: lo hacen a través de una pantalla, un formulario o una API. A esas clases se las llama «boundary» (frontera).', classIds: bnd, linkIds: [] as string[] },
    { title: '2. Cada caso de uso necesita un cerebro', text: 'Alguien tiene que coordinar los pasos. Es la clase «control». Su método se llama como el caso de uso, por eso el nombre empieza con un verbo.', classIds: ctl, linkIds: links.filter((l) => l.id.startsWith('l-bc')).map((l) => l.id) },
    { title: '3. Lo que el sistema recuerda son las entidades', text: 'Los sustantivos de los casos de uso ("libro", "socio", "pedido") son cosas que hay que guardar. Cada una pasa a ser una clase «entity» con sus atributos.', classIds: ent, linkIds: links.filter((l) => l.id.startsWith('l-ce')).map((l) => l.id) },
    { title: '4. Todo se conecta', text: 'Los controladores usan entidades; «include», «extend» y generalización se convierten en relaciones entre controladores; y las entidades se relacionan entre sí con multiplicidades.', classIds: [], linkIds: links.filter((l) => !l.id.startsWith('l-bc') && !l.id.startsWith('l-ce')).map((l) => l.id) },
  ];
  return { classes, links, steps, notes };
}

/** Código TypeScript equivalente de una clase, para mostrar "así se ve en código". */
export function classToTs(c: ClassBox): string {
  const tag = `// «${c.stereotype}»`;
  const attrs = c.attributes.map((a) => `  ${a.name}: ${a.type};`).join('\n');
  const ms = c.methods.map((m) => `  ${m.name}(${m.params}): ${m.returns} {\n    // TODO\n  }`).join('\n\n');
  const body = [attrs, ms].filter(Boolean).join('\n\n');
  return `${tag}\nexport class ${c.name} {\n${body}\n}`;
}
export { stem, norm };
