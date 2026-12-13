import { isMany, isMandatory, snake } from '../../features/case-studio/er/model';
import type { ErCardinality, ErDiagram, ErEntity } from '../../features/case-studio/er/types';
import { matchScore as rawScore, norm, stem } from '../../featuresuml/uml-academy/text';
import type { Challenge, Issue, Report } from './types';

export const DEFAULT_ENTITY = 'Entidad';
export const DEFAULT_ATTR = 'campo';
const OK_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** "DetallePedido" / "fecha_prestamo" → "Detalle Pedido" / "fecha prestamo", para compararlos con frases. */
const human = (s: string) => s.replace(/([a-zñ0-9])([A-Z])/g, '$1 $2').replace(/_+/g, ' ');
const matchScore = (label: string, aliases: string[]) => rawScore(human(label), aliases);
const GENERIC = new Set(['id', 'codigo', 'nombre', 'fecha', 'descripcion', 'estado', 'tipo', 'total', 'precio', 'cantidad']);

export const cardText = (c: ErCardinality) => (c === '1' ? 'exactamente uno' : c === '0..1' ? 'cero o uno' : c === '1..*' ? 'uno o más' : 'cero o más');

/** Empareja entidades dibujadas con las esperadas del reto. */
export function matchEntities(er: ErDiagram, ch: Challenge): Map<string, string> {
  const pairs: { ent: string; exp: string; score: number }[] = [];
  for (const e of er.entities) for (const x of ch.entities) pairs.push({ ent: e.id, exp: x.id, score: matchScore(e.name, [x.label, ...x.aliases]) });
  pairs.sort((a, b) => b.score - a.score);
  const out = new Map<string, string>(); const used = new Set<string>();
  for (const p of pairs) { if (p.score < 0.6 || out.has(p.ent) || used.has(p.exp)) continue; out.set(p.ent, p.exp); used.add(p.exp); }
  return out;
}

export function validateEr(er: ErDiagram, ch: Challenge | null): Report {
  const issues: Issue[] = [];
  const add = (i: Issue) => issues.push(i);
  const ents = er.entities;
  const rels = er.relationships;
  const nameOf = (id: string) => ents.find((e) => e.id === id)?.name ?? '';

  if (!ents.length) add({ id: 'empty', severity: 'tip', refs: [], title: 'Lienzo vacío', why: 'Una base de datos guarda información sobre "cosas" (alumnos, libros, pedidos). Cada una de esas cosas es una entidad y se convierte en una tabla.', fix: 'Empezá agregando una tabla con el botón "Entidad".' });

  const seen = new Map<string, ErEntity>();
  for (const e of ents) {
    const n = norm(e.name);
    if (!e.name.trim() || n === norm(DEFAULT_ENTITY)) add({ id: `ename-${e.id}`, severity: 'warning', refs: [e.id], title: 'Falta ponerle nombre a una entidad', why: 'El nombre dice qué guarda la tabla. Sin un buen nombre nadie entiende el diagrama.', fix: 'Usá un sustantivo, por ejemplo "Socio" o "Pedido".' });
    else {
      if (!OK_NAME.test(e.name.trim())) add({ id: `ename-fmt-${e.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}" tiene espacios o símbolos`, why: 'Los nombres de tablas se convierten en código SQL. Los espacios, tildes y símbolos dan problemas.', fix: 'Escribilo junto y sin tildes, por ejemplo "DetallePedido".' });
      if (n.length > 3 && stem(n) !== n && /s$/.test(n) && !/(is|us)$/.test(n)) add({ id: `ename-plural-${e.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}" está en plural`, why: 'Una entidad representa UN elemento (un Socio), aunque la tabla guarde muchos. Por convención se nombra en singular.', fix: `Probá con "${e.name.replace(/e?s$/i, '')}".` });
      const prev = seen.get(n);
      if (prev) add({ id: `edup-${e.id}`, severity: 'error', refs: [prev.id, e.id], title: `"${e.name}" está repetida`, why: 'Dos tablas con el mismo nombre no pueden existir en la base de datos.', fix: 'Borrá una o cambiale el nombre.' });
      else seen.set(n, e);
    }
    if (!e.attributes.some((a) => a.pk)) add({ id: `nopk-${e.id}`, severity: 'error', refs: [e.id], title: `"${e.name}" no tiene clave primaria`, why: 'La clave primaria (PK) es lo que identifica cada fila sin confundirla con otra. Sin ella no se pueden relacionar tablas: la clave foránea necesita apuntar a algo único.', fix: 'Marcá "PK" en un atributo, normalmente un "id".' });
    if (e.attributes.filter((a) => a.pk).length > 1) add({ id: `manypk-${e.id}`, severity: 'tip', refs: [e.id], title: `"${e.name}" tiene varias claves primarias`, why: 'Es una clave compuesta. Funciona, pero para empezar es más simple usar una sola columna "id".', fix: 'Dejá una sola PK si no tenés una razón para combinarlas.' });

    const names = new Map<string, number>();
    for (const a of e.attributes) {
      const an = norm(a.name);
      if (!a.name.trim() || an === norm(DEFAULT_ATTR)) { add({ id: `aname-${a.id}`, severity: 'warning', refs: [e.id], title: `Un atributo de "${e.name}" no tiene nombre`, why: 'Cada columna debe decir qué dato guarda.', fix: 'Poné un nombre como "nombre", "fecha" o "precio".' }); continue; }
      if (!OK_NAME.test(a.name.trim())) add({ id: `afmt-${a.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}.${a.name}" tiene espacios o símbolos`, why: 'Los nombres de columnas se usan en código SQL.', fix: 'Escribilo junto, sin tildes ni espacios: "fechaPrestamo" o "fecha_prestamo".' });
      names.set(an, (names.get(an) ?? 0) + 1);
      if (/\d$/.test(a.name.trim()) && /^(telefono|email|correo|hijo|item|producto|materia)\d/i.test(norm(a.name))) add({ id: `arep-${a.id}`, severity: 'warning', refs: [e.id], title: `"${a.name}" parece una columna repetida`, why: 'Columnas como telefono1, telefono2 indican que ese dato puede repetirse. Lo repetible va en otra entidad, relacionada con una relación uno a muchos.', fix: 'Creá una entidad aparte (por ejemplo Telefono) y relacionala.' });
      if (!a.fk && /(^|_)id$|[a-z]Id$/.test(a.name) && !a.pk && a.name.toLowerCase() !== 'id') {
        add({ id: `fk-manual-${a.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}.${a.name}" parece una clave foránea`, why: 'No hace falta escribirla: al dibujar la relación entre las dos entidades, la clave foránea se agrega sola en el momento de generar la base de datos.', fix: 'Borrá el atributo y dibujá la relación.' });
      }
      // dato copiado de otra entidad (ej: Prestamo.nombreSocio)
      for (const other of ents) {
        if (other.id === e.id || !other.name.trim()) continue;
        const on = stem(norm(other.name));
        if (on.length < 4 || norm(e.name).includes(on)) continue;
        if (an.includes(on) && !GENERIC.has(an)) {
          add({ id: `copy-${a.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}.${a.name}" parece un dato de "${other.name}"`, why: `Si copiás datos de ${other.name} dentro de ${e.name}, quedan repetidos y se desactualizan (si el nombre cambia, hay que cambiarlo en todos lados). Lo correcto es guardarlo una sola vez en ${other.name} y relacionar las dos entidades.`, fix: `Borrá el atributo y relacioná ${e.name} con ${other.name}.` });
          break;
        }
      }
    }
    for (const [n, c] of names) if (c > 1) add({ id: `adup-${e.id}-${n}`, severity: 'error', refs: [e.id], title: `"${e.name}" tiene dos atributos "${n}"`, why: 'No puede haber dos columnas con el mismo nombre en una tabla.', fix: 'Borrá una o cambiale el nombre.' });
  }

  if (ents.length > 1) {
    for (const e of ents) if (!rels.some((r) => r.from === e.id || r.to === e.id)) add({ id: `alone-${e.id}`, severity: 'warning', refs: [e.id], title: `"${e.name}" no está relacionada con nada`, why: 'Una tabla aislada no se puede cruzar con las demás. Normalmente toda entidad se relaciona con al menos otra.', fix: 'Dibujá una relación con la entidad que corresponda.' });
  }

  const pairs = new Map<string, number>();
  for (const r of rels) {
    const a = nameOf(r.from), b = nameOf(r.to);
    const k = [r.from, r.to].sort().join('|');
    pairs.set(k, (pairs.get(k) ?? 0) + 1);
    if (!r.label.trim()) add({ id: `rlabel-${r.id}`, severity: 'tip', refs: [r.from, r.to], title: `Poné un verbo a la relación ${a} – ${b}`, why: 'El verbo ("realiza", "contiene") hace que la relación se lea como una oración y evita malentendidos sobre qué significa.', fix: 'Escribilo en el cuadro de la relación.' });
    if (isMany(r.fromCard) && isMany(r.toCard)) add({ id: `nm-${r.id}`, severity: 'tip', refs: [r.from, r.to], title: `${a} – ${b} es muchos a muchos`, why: 'Una columna sola no puede guardar "varios". Al generar la base de datos se crea una tabla intermedia con las claves de las dos entidades.', fix: 'Si la relación tiene datos propios (como una cantidad o una fecha), mejor convertila en una entidad.' });
    if (!isMany(r.fromCard) && !isMany(r.toCard)) add({ id: `oo-${r.id}`, severity: 'tip', refs: [r.from, r.to], title: `${a} – ${b} es uno a uno`, why: `Si cada ${a} tiene exactamente un ${b} y viceversa, suelen ser la misma tabla. Se separan solo si hay una razón (datos opcionales o muy sensibles).`, fix: 'Pensá si no conviene unirlas en una sola entidad.' });
  }
  for (const [k, n] of pairs) if (n > 1) { const [x, y] = k.split('|'); add({ id: `rdup-${k}`, severity: 'warning', refs: [x, y], title: `Hay ${n} relaciones entre ${nameOf(x)} y ${nameOf(y)}`, why: 'Varias relaciones entre las mismas dos entidades solo se justifican si significan cosas distintas (por ejemplo "escribe" y "revisa").', fix: 'Dejá una, o poné un verbo distinto a cada una.' }); }

  // Comparación con el reto
  let progress: Report['progress'] = null; const missingHints: string[] = []; let allDone = true;
  if (ch) {
    const map = matchEntities(er, ch);
    const entFor = (exp: string) => ents.find((e) => map.get(e.id) === exp) ?? null;
    let eDone = 0, aDone = 0, aTotal = 0, rDone = 0;
    for (const x of ch.entities) {
      const e = entFor(x.id);
      aTotal += x.attrs.length;
      if (!e) { missingHints.push(x.hint); continue; }
      eDone++;
      for (const at of x.attrs) {
        if (e.attributes.some((a) => matchScore(a.name, at.aliases) >= 0.6)) aDone++; else missingHints.push(at.hint);
      }
    }
    for (const x of ch.relationships) {
      const a = entFor(x.from), b = entFor(x.to);
      if (!a || !b) { missingHints.push(x.hint); continue; }
      const r = rels.find((q) => (q.from === a.id && q.to === b.id) || (q.from === b.id && q.to === a.id));
      if (!r) { missingHints.push(x.hint); continue; }
      const same = r.from === a.id;
      const fromCard = same ? r.fromCard : r.toCard, toCard = same ? r.toCard : r.fromCard;
      if (isMany(fromCard) !== isMany(x.fromCard) || isMany(toCard) !== isMany(x.toCard)) {
        add({ id: `card-${r.id}`, severity: 'error', refs: [a.id, b.id], title: `La cardinalidad entre ${a.name} y ${b.name} no coincide con la historia`, why: `Releé la historia: ${x.reading} Así se lee cada extremo: el símbolo junto a una entidad dice cuántas de ESA entidad intervienen por cada una de la otra.`, fix: `Cambiala para que de lado ${a.name} sea "${cardText(x.fromCard)}" y de lado ${b.name} sea "${cardText(x.toCard)}".` });
        continue;
      }
      if (isMandatory(fromCard) !== isMandatory(x.fromCard) || isMandatory(toCard) !== isMandatory(x.toCard)) {
        add({ id: `opt-${r.id}`, severity: 'warning', refs: [a.id, b.id], title: `¿Es obligatoria la relación ${a.name} – ${b.name}?`, why: `${x.reading} Fijate si en la historia es obligatorio ("al menos uno") o puede no haber ninguno: es la diferencia entre 1..* y 0..*.`, fix: `La historia sugiere: ${a.name} "${cardText(x.fromCard)}" y ${b.name} "${cardText(x.toCard)}".` });
      }
      rDone++;
    }
    progress = { entities: [eDone, ch.entities.length], attributes: [aDone, aTotal], relationships: [rDone, ch.relationships.length] };
    allDone = eDone === ch.entities.length && aDone === aTotal && rDone === ch.relationships.length;
    const extras = ents.filter((e) => !map.has(e.id) && e.name.trim() && norm(e.name) !== norm(DEFAULT_ENTITY));
    if (extras.length) add({ id: 'extras', severity: 'tip', refs: extras.map((e) => e.id), title: `${extras.map((e) => `"${e.name}"`).join(', ')} no aparece${extras.length > 1 ? 'n' : ''} en la historia`, why: 'Cada entidad sale de algo que la historia pide guardar. Puede sobrar, o estar nombrada con palabras muy distintas a las de la historia.', fix: 'Releé la historia: renombrala con palabras parecidas o borrala. Tocá este aviso para ver cuál es.' });
  }
  const errors = issues.filter((i) => i.severity === 'error').length;
  const passed = ch ? errors === 0 && allDone : errors === 0 && ents.length > 0 && rels.length > 0 && ents.every((e) => e.attributes.some((a) => a.pk));
  void snake;
  return { issues, progress, missingHints, passed };
}
