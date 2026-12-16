import { accessOf, parseCSharp } from './parser';
import type { CsMember, CsType } from './types';

export interface Explanation { line: number; title: string; text: string }

const ACC_TXT: Record<string, string> = { public: 'pública (se puede usar desde cualquier lado)', private: 'privada (solo se ve dentro de esta clase)', protected: 'protegida (se ve en esta clase y en sus hijas)', internal: 'interna (se ve dentro del mismo proyecto)' };

function explainMember(t: CsType, m: CsMember): Explanation {
  const a = accessOf(m, t.kind);
  const explicit = m.mods.some((x) => ['public', 'private', 'protected', 'internal'].includes(x));
  const acc = `${explicit ? '' : '(sin modificador: por defecto es privado) '}${ACC_TXT[a]}`;
  const extra: string[] = [];
  if (m.mods.includes('static')) extra.push('Es estático: pertenece a la clase, no a cada objeto.');
  if (m.mods.includes('readonly')) extra.push('readonly: solo se puede asignar al declararlo o en el constructor.');
  if (m.mods.includes('const')) extra.push('Es una constante: su valor nunca cambia.');
  if (m.kind === 'field') {
    const tip = a === 'public' ? ' ⚠️ Un campo público rompe el encapsulamiento: cualquiera puede cambiarlo sin control.' : a === 'private' ? ' Esto es encapsulamiento: el dato queda protegido dentro del objeto.' : '';
    return { line: m.line, title: `Campo "${m.name}" (${m.type})`, text: `Dato que guarda cada objeto. Visibilidad: ${acc}.${tip} ${extra.join(' ')}`.trim() };
  }
  if (m.kind === 'property') {
    const g = m.get ? (m.get.auto ? 'get (automático)' : 'get') : '';
    const sPub = m.set && !m.set.mods.length;
    const s = m.set ? (m.set.init ? 'init (solo al crear el objeto)' : sPub ? 'set público' : `set ${m.set.mods.join(' ')}`) : '';
    const mode = !m.set ? 'Es de solo lectura: se puede consultar pero no asignar desde afuera.' : sPub && !m.set.init ? 'Cualquiera puede leer y también modificar su valor.' : 'Se puede leer desde afuera, pero solo se modifica desde la propia clase.';
    return { line: m.line, title: `Propiedad "${m.name}" (${m.type})`, text: `Se usa como un campo pero ejecuta código por detrás. Visibilidad: ${acc}. Accesores: ${[g, s].filter(Boolean).join(', ')}. ${mode} ${extra.join(' ')}`.trim() };
  }
  if (m.kind === 'ctor') {
    const ps = m.params.length ? `Recibe ${m.params.map((p) => `${p.name} (${p.type})`).join(', ')}.` : 'No recibe parámetros.';
    const ch = m.chain === 'base' ? ' Llama al constructor de la clase padre con : base(...) para construir primero esa parte.' : m.chain === 'this' ? ' Reutiliza otro constructor de esta misma clase con : this(...).' : '';
    const val = m.body && m.body.ifs && m.body.throws ? ' Valida los datos y lanza una excepción si son inválidos: el objeto nunca nace en un estado incorrecto.' : '';
    return { line: m.line, title: `Constructor ${t.name}(...)`, text: `Se ejecuta una sola vez, al crear el objeto con new ${t.name}(...). Tiene el mismo nombre que la clase y no declara tipo de retorno. ${ps}${ch}${val}` };
  }
  // método
  const bits: string[] = [];
  if (m.mods.includes('abstract')) bits.push('Es abstracto: no tiene código, cada clase hija está obligada a implementarlo.');
  if (m.mods.includes('virtual')) bits.push('Es virtual: las clases hijas pueden redefinirlo con override.');
  if (m.mods.includes('override')) bits.push('override: redefine el método de la clase padre con una versión propia (polimorfismo).');
  if (t.kind === 'interface') bits.push('Es parte del contrato: las clases que implementen la interfaz deben tener este método.');
  if (m.body) {
    if (m.body.baseCalls.length) bits.push(`Reutiliza el método del padre con base.${m.body.baseCalls[0]}().`);
    if (m.body.ifs && m.body.throws) bits.push('Valida los datos de entrada y lanza una excepción si no son válidos.');
    else if (m.body.ifs) bits.push('Toma decisiones con if.');
    if (m.body.foreachs) bits.push('Recorre una colección con foreach.');
    if (m.body.assigned.size) bits.push(`Modifica el estado del objeto (${[...m.body.assigned].slice(0, 3).join(', ')}).`);
  }
  const ret = m.type === 'void' ? 'No devuelve nada (void).' : `Devuelve un ${m.type}.`;
  const ps = m.params.length ? `Recibe ${m.params.map((p) => `${p.name} (${p.type})`).join(', ')}.` : 'No recibe parámetros.';
  return { line: m.line, title: `Método "${m.name}"`, text: `Visibilidad: ${acc}. ${ret} ${ps} ${bits.concat(extra).join(' ')}`.trim() };
}

function explainType(t: CsType): Explanation {
  const abs = t.mods.includes('abstract');
  const kind = t.kind === 'interface' ? 'Interfaz' : t.kind === 'enum' ? 'Enumeración' : abs ? 'Clase abstracta' : 'Clase';
  const parts: string[] = [];
  if (t.kind === 'interface') parts.push('Es un contrato: define QUÉ métodos debe tener quien la implemente, sin escribir cómo.');
  else if (abs) parts.push('Es abstracta: no se puede instanciar con new; sirve de base para otras clases.');
  else if (t.kind === 'class') parts.push('Es un molde: con "new" se crean objetos a partir de ella.');
  if (t.bases.length) {
    const first = t.bases[0];
    parts.push(/^I[A-Z]/.test(first) || t.kind === 'interface' ? `Implementa/extiende ${t.bases.join(', ')}: se compromete a cumplir ese contrato.` : `Hereda de ${first}: recibe todo lo que ${first} tiene${t.bases.length > 1 ? `, y además cumple ${t.bases.slice(1).join(', ')}` : ''}.`);
  }
  return { line: t.line, title: `${kind} "${t.name}"`, text: parts.join(' ') };
}

/** Explica, miembro por miembro, lo que significa el código del alumno. */
export function explainCode(src: string): Explanation[] {
  const m = parseCSharp(src);
  const out: Explanation[] = [];
  for (const t of m.types) {
    if (!t.name) continue;
    out.push(explainType(t));
    for (const mem of t.members) out.push(explainMember(t, mem));
  }
  return out;
}
