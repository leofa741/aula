import { accessOf, parseCSharp } from './parser';
import type { CsMember, CsModel, CsType, Issue, Report, Role, Severity } from './types';

const NUMERIC = /^(decimal|double|float|int|long|short)$/;
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const CAMEL = /^_?[a-z][A-Za-z0-9]*$/;
const baseName = (s: string) => s.replace(/<.*$/, '');

export function validateCode(src: string, challengeId: string): Report {
  const model = parseCSharp(src);
  const issues: Issue[] = [];
  const roles: Role[] = [];
  const add = (severity: Severity, id: string, title: string, why: string, fix: string, line?: number) => { if (!issues.some((i) => i.id === id)) issues.push({ id, severity, title, why, fix, line }); };
  const need = (id: string, label: string, done: boolean) => { roles.push({ id, label, done }); return done; };

  const types = model.types;
  const byName = (n: string) => types.find((t) => t.name === n);
  const baseClassOf = (t: CsType) => t.bases.map((b) => byName(baseName(b))).find((b) => b && b.kind !== 'interface');
  const chainOf = (t: CsType) => { const out: CsType[] = []; let c = baseClassOf(t); while (c && !out.includes(c) && c !== t) { out.push(c); c = baseClassOf(c); } return out; };
  const interfacesOf = (t: CsType) => t.bases.map((b) => byName(baseName(b))).filter((b): b is CsType => !!b && b.kind === 'interface');
  const methodsOf = (t: CsType, name: string) => t.members.filter((m) => m.kind === 'method' && m.name === name);
  const has = (t: CsType, name: string) => t.members.some((m) => m.name === name && m.kind !== 'ctor');
  const acc = (m: CsMember, t: CsType) => accessOf(m, t.kind);
  const isAbstractType = (t: CsType) => t.mods.includes('abstract');

  /* ── 1. Sintaxis ── */
  for (const s of model.syntax) add('error', `syn-${s.id}`, s.msg, 'El compilador de C# no puede seguir leyendo tu código si las llaves, paréntesis o puntos y coma no están bien. Es lo primero que hay que arreglar.', 'Revisá esa línea y las anteriores: contá cuántas llaves abrís y cuántas cerrás.', s.line);
  if (!types.length && !model.syntax.length) add('error', 'notypes', 'No encuentro ninguna clase', 'En C# todo el código vive dentro de clases (o interfaces).', 'Empezá con: public class NombreDeLaClase { }');

  /* ── 2. Reglas de compilación y diseño que valen para todo código ── */
  for (const t of types) {
    const isClassLike = t.kind === 'class' || t.kind === 'struct' || t.kind === 'record';

    // nombres
    if (t.name && !PASCAL.test(t.name)) add('warning', `name-type-${t.name}`, `El nombre de ${t.kind === 'interface' ? 'la interfaz' : 'la clase'} "${t.name}" no sigue la convención`, 'En C# las clases e interfaces se escriben en PascalCase: cada palabra con mayúscula inicial, sin guiones bajos ni espacios.', `Renombrala, por ejemplo "${t.name.replace(/(^|_)([a-z])/g, (_, __, c) => c.toUpperCase())}".`, t.line);
    if (t.kind === 'interface' && t.name && PASCAL.test(t.name) && !/^I[A-Z]/.test(t.name)) add('warning', `name-itf-${t.name}`, `La interfaz "${t.name}" debería empezar con "I"`, 'La convención de .NET es que las interfaces empiecen con I mayúscula (IFigura, IRepositorio). Así, al leer el código, se distinguen de las clases.', `Renombrala a "I${t.name}".`, t.line);

    for (const m of t.members) {
      const a = acc(m, t);
      // campos públicos
      if (m.kind === 'field' && isClassLike && a === 'public' && !m.mods.includes('const') && !(m.mods.includes('static') && m.mods.includes('readonly'))) {
        add('error', `pubfield-${t.name}-${m.name}`, `El campo público "${m.name}" rompe el encapsulamiento`, 'Si un campo es público, cualquiera puede cambiarlo sin pasar por tus validaciones (por ejemplo, poner un saldo negativo). El encapsulamiento consiste en esconder los datos y exponer solo métodos o propiedades controladas.', `Hacelo private y, si hace falta leerlo desde afuera, exponelo con una propiedad: public ${m.type} ${m.name[0].toUpperCase() + m.name.slice(1)} { get { return ${m.name}; } }`, m.line);
      }
      // nombres de miembros
      if ((m.kind === 'method' || m.kind === 'property') && a !== 'private' && m.name && !m.name.includes('.') && !PASCAL.test(m.name)) add('warning', `name-m-${t.name}-${m.name}`, `El nombre "${m.name}" no sigue la convención de C#`, 'Los métodos y propiedades públicos se escriben en PascalCase (CalcularSueldo, AgregarProducto): sin guiones bajos y con mayúscula en cada palabra.', `Renombralo, por ejemplo "${m.name.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')}".`, m.line);
      if (m.kind === 'method' && a === 'private' && m.name && !m.name.includes('.') && !PASCAL.test(m.name)) add('tip', `name-pm-${t.name}-${m.name}`, `El método "${m.name}" debería ir en PascalCase`, 'En C# los métodos se escriben en PascalCase aunque sean privados.', 'Ponele mayúscula inicial y quitá los guiones bajos.', m.line);
      if (m.kind === 'field' && a === 'private' && !m.mods.includes('const') && !m.mods.includes('static') && !CAMEL.test(m.name) && isClassLike) add('tip', `name-f-${t.name}-${m.name}`, `El campo privado "${m.name}" suele escribirse en camelCase`, 'Los campos privados llevan minúscula inicial (saldo) o guion bajo (_saldo). Así se distinguen de las propiedades públicas, que van en PascalCase.', `Probá "${m.name.charAt(0).toLowerCase() + m.name.slice(1)}".`, m.line);
      for (const p of m.params) if (p.name && !CAMEL.test(p.name)) add('tip', `name-p-${t.name}-${m.name}-${p.name}`, `El parámetro "${p.name}" debería ir en camelCase`, 'Los parámetros empiezan con minúscula.', `Probá "${p.name.charAt(0).toLowerCase() + p.name.slice(1)}".`, m.line);

      // falta el tipo de retorno
      if (m.missingType) add('error', `notype-${t.name}-${m.name}`, `"${m.name}(...)" no tiene tipo de retorno y su nombre no coincide con la clase`, `Un método siempre declara qué devuelve (void si no devuelve nada). Solo el constructor no lleva tipo, pero su nombre debe ser exactamente el de la clase ("${t.name}").`, `Si es un método, escribí por ejemplo "public void ${m.name}(...)". Si querías el constructor, renombralo a "${t.name}".`, m.line);

      if (m.kind === 'method' && !m.missingType) {
        const abs = m.mods.includes('abstract');
        if (abs && !isAbstractType(t) && t.kind === 'class') add('error', `abs-in-concrete-${t.name}-${m.name}`, `"${m.name}" es abstracto pero la clase "${t.name}" no lo es`, 'Un método abstracto no tiene cuerpo, así que la clase queda "incompleta" y no se podría instanciar. Por eso solo puede existir en una clase abstracta.', `Cambiá a "public abstract class ${t.name}".`, m.line);
        if (abs && m.hasBody) add('error', `abs-body-${t.name}-${m.name}`, `El método abstracto "${m.name}" no puede tener cuerpo`, 'Abstracto significa "no lo implemento acá: lo implementan las hijas". Por eso termina en punto y coma.', `Escribilo así: public abstract ${m.type} ${m.name}(...);`, m.line);
        if (!m.hasBody && !abs && t.kind === 'class' && !m.mods.includes('extern') && !m.mods.includes('partial')) add('error', `nobody-${t.name}-${m.name}`, `El método "${m.name}" no tiene cuerpo`, 'En una clase, un método normal necesita su cuerpo entre llaves. Sin cuerpo solo pueden estar los abstractos y los de las interfaces.', 'Agregale { ... } con la lógica, o marcalo abstract si querés que lo implementen las hijas.', m.line);
        if (t.kind === 'interface' && m.hasBody && !m.exprBody) add('tip', `itf-body-${t.name}-${m.name}`, `El método "${m.name}" de la interfaz tiene cuerpo`, 'Una interfaz es un contrato: define QUÉ hay que hacer, no CÓMO. La implementación va en las clases.', 'Dejalo solo con la firma, terminada en ";".', m.line);
        if (t.kind === 'interface' && m.mods.some((x) => ACCESS_MODS.includes(x))) add('tip', `itf-mod-${t.name}-${m.name}`, `En una interfaz no hace falta escribir "${m.mods.find((x) => ACCESS_MODS.includes(x))}"`, 'Los miembros de una interfaz son públicos siempre; escribirlo es redundante.', 'Sacá el modificador de acceso.', m.line);
        if (m.hasBody && m.body && m.type && m.type !== 'void' && !m.body.returns && !m.body.throws && !m.exprBody) add('error', `noreturn-${t.name}-${m.name}`, `"${m.name}" dice que devuelve ${m.type} pero no tiene "return"`, 'Todo camino de un método que devuelve algo tiene que terminar en return (o lanzando una excepción). Si no, el compilador da el error CS0161.', `Agregá "return ...;" con el valor de tipo ${m.type}.`, m.line);
        if (m.body && m.body.lines > 25) add('warning', `long-${t.name}-${m.name}`, `"${m.name}" tiene ${m.body.lines} líneas`, 'Un método largo hace varias cosas a la vez y es difícil de leer y probar. Una buena práctica es que cada método haga UNA cosa.', 'Dividilo en métodos más chicos con nombres que expliquen lo que hacen.', m.line);
        if (m.body && m.body.elseIfs >= 2) add('tip', `ifchain-${t.name}-${m.name}`, `"${m.name}" tiene una cadena de if / else if`, 'Cuando una cadena de if decide según el "tipo" de algo, suele indicar que falta polimorfismo: cada tipo debería saber hacer lo suyo en su propia clase.', 'Pensá si cada rama podría ser una clase hija que redefine un método.', m.line);
        if (m.body && m.body.ids.has('NotImplementedException')) add('tip', `todo-${t.name}-${m.name}`, `"${m.name}" todavía lanza NotImplementedException`, 'Es un recordatorio de que falta escribir ese método.', 'Reemplazalo por la lógica real.', m.line);
        if (!m.mods.some((x) => ACCESS_MODS.includes(x)) && t.kind !== 'interface' && !m.name.includes('.') && m.mods.indexOf('override') < 0) add('tip', `noaccess-${t.name}-${m.name}`, `"${m.name}" no tiene modificador de acceso`, 'Sin modificador, un método de una clase es private: desde afuera no se puede llamar. Es un error muy común en los exámenes.', `Escribí explícitamente "public" o "private" antes de ${m.type} ${m.name}.`, m.line);
      }
      if (m.kind === 'property' && m.body && !m.body.expr && !m.body.returns && !m.body.throws) add('error', `noreturn-${t.name}-${m.name}`, `El get de "${m.name}" no tiene "return"`, 'Un get tiene que devolver el valor de la propiedad con return (CS0161).', `get { return campoPrivado; }`, m.line);
      if ((m.kind === 'method' || m.kind === 'ctor') && m.params.length > 4) add('tip', `params-${t.name}-${m.name}`, `"${m.name || t.name}" recibe ${m.params.length} parámetros`, 'Muchos parámetros son señal de que algunos datos podrían agruparse en una clase propia.', 'Evaluá crear una clase para agrupar los datos relacionados.', m.line);
    }

    // herencia
    const chain = chainOf(t);
    const parent = chain[0];
    if (parent && t.kind === 'class') {
      const inherited = chain.flatMap((c) => c.members.map((m) => ({ m, c })));
      for (const m of t.members.filter((x) => x.kind === 'method')) {
        const same = inherited.filter((x) => x.m.kind === 'method' && x.m.name === m.name);
        if (m.mods.includes('override')) {
          if (!same.length) add('error', `override-none-${t.name}-${m.name}`, `"${m.name}" usa override pero ninguna clase padre lo tiene`, 'override sirve para redefinir un método que ya existe en la clase padre. Si no hay nada que redefinir, el compilador da el error CS0115.', `Revisá que el nombre coincida exactamente con el del padre, o sacá "override".`, m.line);
          else if (!same.some((x) => x.m.mods.some((k) => k === 'virtual' || k === 'abstract' || k === 'override'))) add('error', `override-novirtual-${t.name}-${m.name}`, `No se puede hacer override de "${m.name}": en "${same[0].c.name}" no es virtual`, 'Por defecto, un método de C# NO se puede redefinir. La clase padre tiene que darle permiso con "virtual" (o "abstract"). Es una decisión de diseño: el padre decide qué se puede cambiar.', `En ${same[0].c.name} escribí "public virtual ${same[0].m.type} ${m.name}(...)".`, m.line);
        } else if (same.length && !m.mods.includes('new') && !m.mods.includes('abstract')) {
          add('warning', `hide-${t.name}-${m.name}`, `"${m.name}" oculta el método del padre en lugar de redefinirlo`, 'Sin "override", el método de la hija NO reemplaza al del padre: según la variable con que lo llames se ejecuta uno u otro. Casi nunca es lo que querés (rompe el polimorfismo).', `Hacé "virtual" el del padre y escribí "override" en el de la hija.`, m.line);
        }
      }
      // miembros privados del padre usados en la hija
      for (const pm of parent.members.filter((x) => x.kind === 'field' || x.kind === 'property')) {
        if (acc(pm, parent) !== 'private' || has(t, pm.name)) continue;
        for (const m of t.members) if (m.body?.ids.has(pm.name) && !m.params.some((p) => p.name === pm.name)) add('error', `privbase-${t.name}-${pm.name}`, `"${t.name}" usa "${pm.name}", pero es private en "${parent.name}"`, 'Lo private se ve solo dentro de la clase que lo declara: las hijas NO lo heredan como accesible. El error del compilador es CS0122.', `En "${parent.name}" hacelo protected, o (mejor) exponelo con una propiedad pública o protegida.`, m.line);
      }
      // constructores
      const pctors = parent.members.filter((x) => x.kind === 'ctor');
      const needsArgs = pctors.length > 0 && pctors.every((c) => c.params.length > 0);
      if (needsArgs) {
        const ctors = t.members.filter((x) => x.kind === 'ctor');
        if (!ctors.length) add('error', `noctor-${t.name}`, `"${t.name}" no tiene constructor y "${parent.name}" lo necesita con parámetros`, `Cuando no escribís constructor, C# genera uno vacío que llama a ${parent.name}() sin argumentos... pero ${parent.name} no tiene ese constructor. Error CS7036.`, `Escribí un constructor en ${t.name} que llame al del padre: public ${t.name}(...) : base(...) { }`, t.line);
        for (const c of ctors) if (c.chain !== 'base' && c.chain !== 'this') add('error', `nobase-${t.name}`, `El constructor de "${t.name}" no llama al constructor de "${parent.name}"`, `Antes de construir la hija hay que construir la parte del padre. Si no lo indicás con ": base(...)", C# intenta llamar a ${parent.name}() sin argumentos, que no existe.`, `Agregá ": base(...)" con los datos que pide ${parent.name}.`, c.line);
      }
    }

    // clase concreta sin implementar lo abstracto del padre
    if (t.kind === 'class' && !isAbstractType(t)) {
      for (const c of chain) for (const am of c.members.filter((x) => x.kind === 'method' && x.mods.includes('abstract'))) {
        const impl = [t, ...chain.slice(0, chain.indexOf(c))].some((k) => k.members.some((x) => x.kind === 'method' && x.name === am.name && x.mods.includes('override')));
        if (!impl) add('error', `noimplabs-${t.name}-${am.name}`, `"${t.name}" no implementa el método abstracto "${am.name}" de "${c.name}"`, 'Si heredás de una clase abstracta, estás obligado a implementar todos sus métodos abstractos con override (o declarar tu clase también abstract). Error CS0534.', `Agregá: public override ${am.type} ${am.name}(...) { ... }`, t.line);
      }
    }

    // interfaces
    if (t.kind === 'class' || t.kind === 'struct') {
      for (const itf of interfacesOf(t)) for (const im of itf.members.filter((x) => x.kind === 'method')) {
        const found = [t, ...chainOf(t)].flatMap((k) => k.members.filter((x) => x.kind === 'method' && (x.name === im.name || x.name === `${itf.name}.${im.name}`) && x.params.length === im.params.length).map((x) => ({ x, k })));
        if (!found.length) { if (!isAbstractType(t)) add('error', `noimpl-${t.name}-${itf.name}-${im.name}`, `"${t.name}" no implementa "${im.name}" de ${itf.name}`, 'Cuando una clase dice que implementa una interfaz, se compromete a tener TODOS sus métodos. Si falta alguno no compila (CS0535).', `Agregá a ${t.name}: public ${im.type} ${im.name}(${im.params.map((p) => `${p.type} ${p.name}`).join(', ')}) { ... }`, t.line); continue; }
        const f = found[0];
        if (!f.x.name.includes('.') && acc(f.x, f.k) !== 'public') add('error', `implpub-${t.name}-${im.name}`, `"${im.name}" en "${t.name}" tiene que ser public`, 'Los miembros de una interfaz son públicos, así que quien los implementa también debe declararlos public. Sin eso, el compilador da el error CS0737.', `Escribí "public ${im.type} ${im.name}(...)".`, f.x.line);
        else if (f.x.type.replace(/\s/g, '') !== im.type.replace(/\s/g, '')) add('error', `implret-${t.name}-${im.name}`, `"${im.name}" en "${t.name}" devuelve ${f.x.type} pero ${itf.name} promete ${im.type}`, 'La firma de la implementación debe coincidir exactamente con la de la interfaz, incluido el tipo de retorno (CS0738).', `Cambiá el tipo de retorno a ${im.type}.`, f.x.line);
      }
    }
  }

  /* ── 3. Reglas de cada enunciado ── */
  const C = CHALLENGE_RULES[challengeId];
  if (C) C({ model, byName, methodsOf, has, acc, add, need, issues, interfacesOf, chainOf });
  else if (challengeId === 'libre') { need('cls', 'Hay al menos una clase', types.length > 0); need('ok', 'Sin errores de estructura', !issues.some((i) => i.severity === 'error')); }

  // propiedades con set público (aviso general, salvo que el enunciado ya lo marque como error)
  for (const t of types) for (const m of t.members) if (m.kind === 'property' && m.set && !m.set.init && !m.set.mods.length && acc(m, t) === 'public' && t.kind !== 'interface' && !issues.some((i) => i.id.startsWith('pubset-'))) add('tip', `setpub-${t.name}-${m.name}`, `"${m.name}" tiene un set público`, 'Un set público permite que cualquiera cambie el valor sin controlarlo. Si el dato necesita validación, es mejor "private set" y métodos que lo modifiquen.', `Probá: public ${m.type} ${m.name} { get; private set; }`, m.line);

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warns = issues.filter((i) => i.severity === 'warning').length;
  const strict = challengeId === 'refactor';
  const passed = errors === 0 && (!strict || warns === 0) && types.length > 0 && roles.every((r) => r.done);
  const order = { error: 0, warning: 1, tip: 2 } as const;
  issues.sort((a, b) => order[a.severity] - order[b.severity] || (a.line ?? 0) - (b.line ?? 0));
  return { issues, roles, passed };
}

const ACCESS_MODS = ['public', 'private', 'protected', 'internal'];

/* ───────────────────────── Reglas propias de cada enunciado ───────────────────────── */

interface RuleCtx {
  model: CsModel;
  byName: (n: string) => CsType | undefined;
  methodsOf: (t: CsType, n: string) => CsMember[];
  has: (t: CsType, n: string) => boolean;
  acc: (m: CsMember, t: CsType) => string;
  add: (s: Severity, id: string, title: string, why: string, fix: string, line?: number) => void;
  need: (id: string, label: string, done: boolean) => boolean;
  issues: Issue[];
  interfacesOf: (t: CsType) => CsType[];
  chainOf: (t: CsType) => CsType[];
}

const missingClass = (c: RuleCtx, name: string) => {
  if (!c.byName(name) && c.model.types.length) {
    const near = c.model.types.find((t) => t.name.toLowerCase() === name.toLowerCase());
    c.add('error', `missing-${name}`, near ? `La clase se llama "${near.name}" y el enunciado pide "${name}"` : `No encuentro la clase "${name}"`, 'En programación los nombres deben coincidir letra por letra (C# distingue mayúsculas y minúsculas). En un examen, usá siempre los nombres que da el enunciado.', `Escribila como "${name}".`, near?.line);
  }
};

const CHALLENGE_RULES: Record<string, (c: RuleCtx) => void> = {
  encapsulamiento(c) {
    const T = c.byName('CuentaBancaria');
    c.need('cls', 'Existe la clase CuentaBancaria', !!T);
    missingClass(c, 'CuentaBancaria');
    const none = (ids: string[]) => ids.forEach((id) => c.need(id, LABELS[id], false));
    const LABELS: Record<string, string> = { store: 'El saldo se guarda de forma privada', read: 'Se consulta con la propiedad Saldo (solo lectura)', ctor: 'El constructor recibe y guarda el saldo inicial', ctorval: 'El constructor rechaza saldos negativos', dep: 'Depositar suma al saldo', depval: 'Depositar rechaza montos inválidos', ret: 'Retirar resta del saldo', retval: 'Retirar rechaza montos inválidos y saldo insuficiente' };
    if (!T) return none(Object.keys(LABELS));
    const priv = T.members.filter((m) => m.kind === 'field' && NUMERIC.test(m.type) && c.acc(m, T) !== 'public');
    const sp = T.members.find((m) => m.kind === 'property' && m.name === 'Saldo');
    const spPrivSet = !!sp?.set && sp.set.mods.some((x) => x === 'private' || x === 'protected');
    const storage = [...priv.map((f) => f.name), ...(sp && spPrivSet && sp.set?.auto ? ['Saldo'] : [])];
    c.need('store', LABELS.store, storage.length > 0);
    const pubSet = !!sp?.set && !sp.set.mods.some((x) => x === 'private' || x === 'protected');
    if (sp && pubSet) c.add('error', 'pubset-Saldo', 'Saldo tiene un set público', 'Con un set público cualquiera escribe "cuenta.Saldo = 1000000;" y se saltea Depositar y Retirar: el saldo deja de estar protegido.', 'Dejá solo "get" (o "private set") para que el saldo cambie únicamente desde los métodos de la clase.', sp.line);
    c.need('read', LABELS.read, !!sp && !!sp.get && !pubSet);
    if (!sp) { const alt = T.members.find((m) => m.kind === 'method' && /^(Get|Obtener)Saldo$/i.test(m.name)); c.add(alt ? 'warning' : 'tip', 'nosaldo', alt ? `Usaste el método "${alt.name}()" para leer el saldo` : 'Falta la propiedad Saldo', 'En C# lo habitual es exponer datos con PROPIEDADES, no con métodos getX() como en Java. La propiedad se usa como un campo (cuenta.Saldo) pero por detrás ejecuta código.', 'Escribí: public decimal Saldo { get { return saldo; } }'); }
    for (const f of T.members.filter((m) => (m.kind === 'field' || m.kind === 'property') && /^(float|double)$/.test(m.type) && /saldo/i.test(m.name))) c.add('error', `money-${f.name}`, `"${f.name}" usa ${f.type} para dinero`, 'float y double guardan números en binario y acumulan errores de redondeo (0.1 + 0.2 ≠ 0.3). Para dinero se usa decimal, que es exacto para valores decimales.', 'Cambiá el tipo a decimal.', f.line);
    const mutates = (m: CsMember) => storage.some((s) => m.body?.assigned.has(s));
    const validates = (m: CsMember) => !!m.body && m.body.ifs > 0 && m.body.throws > 0;
    const ctor = T.members.find((m) => m.kind === 'ctor' && m.params.length === 1);
    c.need('ctor', LABELS.ctor, !!ctor && mutates(ctor));
    c.need('ctorval', LABELS.ctorval, !!ctor && validates(ctor));
    const dep = T.members.find((m) => m.kind === 'method' && m.name === 'Depositar' && m.params.length === 1);
    c.need('dep', LABELS.dep, !!dep && mutates(dep));
    c.need('depval', LABELS.depval, !!dep && validates(dep));
    const ret = T.members.find((m) => m.kind === 'method' && m.name === 'Retirar' && m.params.length === 1);
    c.need('ret', LABELS.ret, !!ret && mutates(ret));
    c.need('retval', LABELS.retval, !!ret && validates(ret) && (ret.body!.ifs >= 2 || ret.body!.ops.has('||')) && storage.some((s) => ret.body!.ids.has(s)));
    if (!dep) c.add('tip', 'nodep', 'Falta el método Depositar(decimal monto)', 'El enunciado pide Depositar con un parámetro: el monto.', 'public void Depositar(decimal monto) { ... }');
    if (!ret) c.add('tip', 'noret', 'Falta el método Retirar(decimal monto)', 'El enunciado pide Retirar con un parámetro: el monto.', 'public void Retirar(decimal monto) { ... }');
    if (!ctor) c.add('tip', 'noctor', 'Falta el constructor con el saldo inicial', 'El constructor tiene el mismo nombre que la clase y no declara tipo de retorno.', 'public CuentaBancaria(decimal saldoInicial) { ... }');
  },

  herencia(c) {
    const E = c.byName('Empleado'), G = c.byName('Gerente'), V = c.byName('Vendedor');
    missingClass(c, 'Empleado'); missingClass(c, 'Gerente'); missingClass(c, 'Vendedor');
    c.need('base', 'Empleado tiene Nombre y SueldoBase', !!E && c.has(E, 'Nombre') && c.has(E, 'SueldoBase'));
    const calc = E?.members.find((m) => m.kind === 'method' && m.name === 'CalcularSueldo');
    c.need('virt', 'CalcularSueldo() de Empleado es virtual', !!calc && calc.mods.some((x) => x === 'virtual' || x === 'abstract'));
    if (E && calc && !calc.mods.some((x) => x === 'virtual' || x === 'abstract') && (G || V)) c.add('tip', 'novirtual', 'CalcularSueldo() de Empleado no es virtual', 'Para que Gerente y Vendedor puedan darle su propia versión, el método del padre tiene que declararse virtual.', 'public virtual decimal CalcularSueldo() { ... }', calc.line);
    const sub = (T: CsType | undefined, tag: string, label: string, extra: string) => {
      const inh = !!T && T.bases.some((b) => b === 'Empleado');
      c.need(`${tag}-inh`, `${label} hereda de Empleado`, inh);
      if (T && !inh) c.add('error', `noinherit-${tag}`, `"${T.name}" no hereda de Empleado`, 'Un Gerente ES UN Empleado (relación "es un"): por eso hereda y no repite Nombre ni SueldoBase. En C# se escribe con dos puntos.', `public class ${T.name} : Empleado`, T.line);
      c.need(`${tag}-ctor`, `El constructor de ${label} llama a base(...)`, !!T && T.members.some((m) => m.kind === 'ctor' && m.chain === 'base'));
      const ov = T?.members.find((m) => m.kind === 'method' && m.name === 'CalcularSueldo' && m.mods.includes('override'));
      c.need(`${tag}-ovr`, `${label} redefine CalcularSueldo() con override`, !!ov);
      c.need(`${tag}-reuse`, `${label} reutiliza base.CalcularSueldo()`, !!ov && !!ov.body?.baseCalls.includes('CalcularSueldo'));
      c.need(`${tag}-own`, `${label} agrega su propio dato (${extra})`, !!T && c.has(T, extra));
      if (T) {
        for (const dup of ['Nombre', 'SueldoBase']) if (c.has(T, dup)) c.add('error', `dup-${tag}-${dup}`, `"${T.name}" vuelve a declarar "${dup}"`, `${dup} ya lo hereda de Empleado. Repetirlo duplica datos y es justo lo que la herencia evita.`, `Borralo de ${T.name}; si necesitás asignarlo, pasalo al constructor del padre con : base(...).`, T.members.find((m) => m.name === dup)?.line);
        if (ov && !ov.body?.baseCalls.includes('CalcularSueldo')) c.add('warning', `reuse-${tag}`, `"${T.name}" no reutiliza el cálculo del padre`, 'Si copiás la fórmula del padre, un cambio futuro hay que hacerlo en varios lugares. Con base.CalcularSueldo() reutilizás lo que ya existe y solo sumás lo propio.', `return base.CalcularSueldo() + ${extra};`, ov.line);
      }
    };
    sub(G, 'g', 'Gerente', 'Bonus');
    sub(V, 'v', 'Vendedor', 'Comision');
  },

  interfaces(c) {
    const I = c.byName('IFigura'), Ci = c.byName('Circulo'), R = c.byName('Rectangulo');
    missingClass(c, 'IFigura'); missingClass(c, 'Circulo'); missingClass(c, 'Rectangulo');
    c.need('itf', 'IFigura es una interfaz', !!I && I.kind === 'interface');
    if (I && I.kind !== 'interface') c.add('error', 'notitf', '"IFigura" tiene que ser una interfaz, no una clase', 'Una interfaz se declara con la palabra "interface". Es un contrato sin código.', 'public interface IFigura { double CalcularArea(); }', I.line);
    const im = I?.members.find((m) => m.kind === 'method' && m.name === 'CalcularArea');
    c.need('itfm', 'IFigura declara CalcularArea() que devuelve un número', !!im && /^(double|decimal|float)$/.test(im.type) && !im.hasBody);
    const cls = (T: CsType | undefined, tag: string, label: string) => {
      c.need(`${tag}-imp`, `${label} implementa IFigura`, !!T && T.bases.includes('IFigura'));
      if (T && !T.bases.includes('IFigura')) c.add('error', `noimp-${tag}`, `"${T.name}" no declara que implementa IFigura`, 'Para que una clase cumpla un contrato tiene que declararlo: después del nombre, dos puntos y la interfaz.', `public class ${T.name} : IFigura`, T.line);
      const m = T?.members.find((x) => x.kind === 'method' && x.name === 'CalcularArea');
      c.need(`${tag}-area`, `${label} tiene su CalcularArea() público con return`, !!T && !!m && c.acc(m, T) === 'public' && !!m.body && (m.body.returns > 0));
      const ct = T?.members.find((x) => x.kind === 'ctor' && x.params.length >= 1);
      c.need(`${tag}-ctor`, `${label} recibe sus medidas en el constructor`, !!T && !!ct && ct.params.every((p) => ct.body?.ids.has(p.name)));
    };
    cls(Ci, 'c', 'Circulo'); cls(R, 'r', 'Rectangulo');
    const ma = Ci?.members.find((x) => x.kind === 'method' && x.name === 'CalcularArea');
    c.need('pi', 'Circulo usa Math.PI', !!ma?.body && ma.body.ids.has('Math') && ma.body.ids.has('PI'));
    if (ma?.body && !(ma.body.ids.has('Math') && ma.body.ids.has('PI')) && ma.body.tokens.some((t) => t.t === 'num' && /^3\.14/.test(t.v))) c.add('warning', 'pi-literal', 'Escribiste 3.14 a mano', 'Una constante "mágica" repetida es una mala práctica: es menos precisa y difícil de cambiar. .NET ya trae Math.PI con toda la precisión.', 'Usá Math.PI (y agregá "using System;" arriba).', ma.line);
  },

  polimorfismo(c) {
    const A = c.byName('Animal'), P = c.byName('Perro'), G = c.byName('Gato'), Z = c.byName('Zoologico');
    for (const n of ['Animal', 'Perro', 'Gato', 'Zoologico']) missingClass(c, n);
    const am = A?.members.find((m) => m.kind === 'method' && m.name === 'HacerSonido');
    c.need('abs', 'Animal es abstracta y declara HacerSonido() abstracto', !!A && A.mods.includes('abstract') && !!am && am.mods.includes('abstract') && !am.hasBody);
    if (A && !A.mods.includes('abstract')) c.add('warning', 'animal-concreta', '"Animal" no es abstract', 'Un "Animal" genérico no existe en la realidad: solo hay perros, gatos… Declararla abstract impide hacer "new Animal()" y obliga a las hijas a completar el comportamiento.', 'public abstract class Animal', A.line);
    const sub = (T: CsType | undefined, tag: string, label: string) => {
      c.need(`${tag}-inh`, `${label} hereda de Animal`, !!T && T.bases.includes('Animal'));
      if (T && !T.bases.includes('Animal')) c.add('error', `noinh-${tag}`, `"${T.name}" no hereda de Animal`, 'Sin herencia no hay polimorfismo: Zoologico no podría guardar un Perro dentro de una lista de Animal.', `public class ${T.name} : Animal`, T.line);
      const ov = T?.members.find((m) => m.kind === 'method' && m.name === 'HacerSonido' && m.mods.includes('override'));
      c.need(`${tag}-ovr`, `${label} implementa HacerSonido() con override`, !!ov && !!ov.body && ov.body.returns > 0);
    };
    sub(P, 'p', 'Perro'); sub(G, 'g', 'Gato');
    const list = Z?.members.find((m) => m.kind === 'field' && /(List|IList|IEnumerable|ICollection)<Animal>|Animal\[\]/.test(m.type));
    c.need('list', 'Zoologico guarda una lista de Animal', !!list);
    if (Z && !list && Z.members.some((m) => m.kind === 'field' && /(List|IList)<(Perro|Gato)>/.test(m.type))) c.add('error', 'list-concrete', 'La lista de Zoologico es de Perro o de Gato', 'Una lista de Perro solo admite perros. Para mezclar distintos animales, la lista tiene que ser del tipo común: List<Animal>.', 'private readonly List<Animal> animales = new List<Animal>();', Z.members.find((m) => m.kind === 'field')?.line);
    const add = Z?.members.find((m) => m.kind === 'method' && m.name === 'Agregar');
    c.need('add', 'Agregar recibe un Animal y lo guarda', !!add && add.params.length === 1 && add.params[0].type === 'Animal' && !!add.body?.calls.includes('Add'));
    if (add && add.params.length === 1 && add.params[0].type !== 'Animal') c.add('error', 'add-param', `Agregar recibe "${add.params[0].type}" en lugar de Animal`, 'Si el parámetro es de un tipo concreto, solo acepta ese tipo. Con Animal acepta cualquier hija: eso es polimorfismo.', 'public void Agregar(Animal animal)', add.line);
    const show = Z?.members.find((m) => m.kind === 'method' && m.name === 'MostrarSonidos');
    c.need('show', 'MostrarSonidos recorre la lista con foreach y llama a HacerSonido()', !!show?.body && show.body.foreachs > 0 && show.body.calls.includes('HacerSonido'));
    if (Z) {
      const names = new Set<string>(); Z.members.forEach((m) => { m.body?.ids.forEach((x) => names.add(x)); if (m.type) names.add(m.type.replace(/.*</, '').replace(/>.*/, '')); m.params.forEach((p) => names.add(p.type)); });
      for (const k of ['Perro', 'Gato']) if (names.has(k)) c.add('error', `zoo-${k}`, `Zoologico conoce a "${k}"`, 'El sentido del polimorfismo es que Zoologico trabaje solo con Animal. Si menciona una hija, cada animal nuevo obliga a modificarlo.', `Quitá toda referencia a ${k} de Zoologico: llamá a animal.HacerSonido() y que cada objeto responda a su manera.`);
      const bad = Z.members.find((m) => m.body && (m.body.typeChecks || m.body.hasSwitch));
      if (bad) c.add('error', 'zoo-typecheck', `"${bad.name}" pregunta de qué tipo es cada animal`, 'Usar "is", "GetType()" o un switch para decidir qué hacer según el tipo es lo opuesto al polimorfismo: acá es el propio objeto quien sabe qué sonido hace.', 'Borrá la pregunta y llamá directamente a animal.HacerSonido().', bad.line);
    }
  },

  refactor(c) {
    const P = c.byName('Pedido');
    c.need('cls', 'La clase se llama Pedido (PascalCase)', !!P);
    const pub = c.issues.some((i) => i.id.startsWith('pubfield-'));
    c.need('pub', 'Ningún campo es público', !pub && c.model.types.length > 0);
    c.need('names', 'Los nombres siguen las convenciones de C#', !c.issues.some((i) => i.id.startsWith('name-') && i.severity === 'warning') && c.model.types.length > 0);
    c.need('api', 'Pedido mantiene al menos 2 métodos públicos', !!P && P.members.filter((m) => m.kind === 'method' && c.acc(m, P) === 'public').length >= 2);
    c.need('enc', 'Los datos se modifican solo desde métodos', !!P && P.members.some((m) => m.kind === 'field' && c.acc(m, P) === 'private') && P.members.some((m) => m.kind === 'method' && (m.body?.assigned.size ?? 0) > 0));
  },
};
