import type { Attribute, CaseProject, ClassElement, Method, Visibility } from '../types';
import { supertypes } from '../model/classRules';
import { pluralize, toCamel, toPascal } from '../model/naming';

export type Language = 'csharp' | 'java' | 'typescript';
export interface GeneratedFile { path: string; content: string }
export interface CodegenOptions { namespace?: string; header?: boolean }

export const LANGUAGE_LABELS: Record<Language, string> = { csharp: 'C#', java: 'Java', typescript: 'TypeScript' };
export const LANGUAGE_EXT: Record<Language, string> = { csharp: 'cs', java: 'java', typescript: 'ts' };

/* ───────── Tipos ───────── */
type Row = [cs: string, java: string, ts: string];
const PRIM: Record<string, Row> = {
  string: ['string', 'String', 'string'], text: ['string', 'String', 'string'], texto: ['string', 'String', 'string'],
  int: ['int', 'int', 'number'], integer: ['int', 'int', 'number'], entero: ['int', 'int', 'number'],
  long: ['long', 'long', 'number'],
  float: ['float', 'float', 'number'],
  double: ['double', 'double', 'number'], number: ['double', 'double', 'number'], real: ['double', 'double', 'number'],
  decimal: ['decimal', 'BigDecimal', 'number'], money: ['decimal', 'BigDecimal', 'number'],
  boolean: ['bool', 'boolean', 'boolean'], bool: ['bool', 'boolean', 'boolean'],
  date: ['DateTime', 'LocalDate', 'Date'], fecha: ['DateTime', 'LocalDate', 'Date'],
  datetime: ['DateTime', 'LocalDateTime', 'Date'], timestamp: ['DateTime', 'LocalDateTime', 'Date'],
  uuid: ['Guid', 'UUID', 'string'], guid: ['Guid', 'UUID', 'string'],
  any: ['object', 'Object', 'any'], object: ['object', 'Object', 'any'],
  void: ['void', 'void', 'void'],
};
const IDX: Record<Language, 0 | 1 | 2> = { csharp: 0, java: 1, typescript: 2 };
const JAVA_BOX: Record<string, string> = { int: 'Integer', long: 'Long', double: 'Double', float: 'Float', boolean: 'Boolean' };
const JAVA_IMPORT: Record<string, string> = {
  BigDecimal: 'java.math.BigDecimal', LocalDate: 'java.time.LocalDate', LocalDateTime: 'java.time.LocalDateTime',
  UUID: 'java.util.UUID', List: 'java.util.List', ArrayList: 'java.util.ArrayList',
};

interface Ctx {
  lang: Language;
  /** nombre del modelo → nombre en el lenguaje (C# antepone I a las interfaces) */
  names: Map<string, string>;
  /** clases del proyecto referenciadas por el archivo en curso */
  used: Set<string>;
  imports: Set<string>;
  usesList: boolean;
}

const COLLECTION = /^(?:list|array|set|collection|ienumerable)<(.+)>$/i;

function mapType(raw: string, ctx: Ctx, boxed = false): string {
  const t = raw.trim() || 'any';
  const arr = t.endsWith('[]') ? t.slice(0, -2) : t.match(COLLECTION)?.[1];
  if (arr !== undefined) {
    const inner = mapType(arr, ctx, true);
    if (ctx.lang === 'typescript') return /[|&]/.test(inner) ? `(${inner})[]` : `${inner}[]`;
    ctx.usesList = true;
    if (ctx.lang === 'java') ctx.imports.add('java.util.List');
    return `List<${inner}>`;
  }
  const row = PRIM[t.toLowerCase()];
  if (row) {
    const out = row[IDX[ctx.lang]];
    if (ctx.lang === 'java') {
      if (JAVA_IMPORT[out]) ctx.imports.add(JAVA_IMPORT[out]);
      if (boxed && JAVA_BOX[out]) return JAVA_BOX[out];
    }
    return out;
  }
  if (ctx.names.has(t)) {
    ctx.used.add(t);
    return ctx.names.get(t)!;
  }
  return t;
}

const RESERVED: Record<Language, Set<string>> = {
  csharp: new Set('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while'.split(' ')),
  java: new Set('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null'.split(' ')),
  typescript: new Set('break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await'.split(' ')),
};

/** Identificador válido; si es palabra reservada del lenguaje se escapa. */
function ident(s: string, fallback: string, lang?: Language): string {
  const out = s.trim().replace(/[^A-Za-z0-9_]/g, '_').replace(/^(?=[0-9])/, '_') || fallback;
  if (lang && RESERVED[lang].has(out)) return lang === 'csharp' ? `@${out}` : `${out}_`;
  return out;
}

/* ───────── Miembros ───────── */
interface Member {
  name: string;
  type: string;
  visibility: Visibility;
  isStatic: boolean;
  isReadOnly: boolean;
  defaultValue: string;
  doc: string;
  many: boolean;
}

const isMany = (mult: string) => {
  const m = mult.trim();
  if (!m) return false;
  const upper = m.includes('..') ? (m.split('..').pop() ?? '').trim() : m;
  return upper === '*' || /n/i.test(upper) || Number(upper) > 1;
};

function membersOf(cls: ClassElement, project: CaseProject, lang: Language): Member[] {
  const out: Member[] = cls.attributes.map((a: Attribute) => ({
    name: ident(a.name, 'campo', lang), type: a.type, visibility: a.visibility, isStatic: a.isStatic,
    isReadOnly: a.isReadOnly, defaultValue: a.defaultValue.trim(), doc: a.doc, many: false,
  }));
  const byId = new Map(project.classes.classes.map((c) => [c.id, c]));
  const add = (target: ClassElement | undefined, role: string, mult: string, label: string) => {
    if (!target) return;
    const many = isMany(mult);
    const base = role.trim() ? ident(role, 'rel', lang) : toCamel(target.name) || 'rel';
    const name = many && !role.trim() ? pluralize(base) : base;
    if (out.some((m) => m.name === name)) return;
    out.push({ name, type: target.name, visibility: '-', isStatic: false, isReadOnly: false, defaultValue: '', doc: label, many });
  };
  for (const r of project.classes.relations) {
    if (r.kind !== 'association' && r.kind !== 'aggregation' && r.kind !== 'composition') continue;
    if (r.source === cls.id) add(byId.get(r.target), r.targetRole, r.targetMultiplicity, r.label);
    else if (r.target === cls.id && r.kind === 'association' && !r.directed) add(byId.get(r.source), r.sourceRole, r.sourceMultiplicity, r.label);
  }
  // Propiedades de las interfaces que la clase concreta debe exponer (en Java son constantes)
  if (cls.kind === 'class' && lang !== 'java') {
    for (const iface of interfaceClosure(cls, project)) {
      for (const a of iface.attributes) {
        if (out.some((m) => m.name === ident(a.name, 'campo', lang))) continue;
        out.push({ name: ident(a.name, 'campo', lang), type: a.type, visibility: '+', isStatic: false, isReadOnly: a.isReadOnly, defaultValue: '', doc: a.doc, many: false });
      }
    }
  }
  return out;
}

/* ───────── Herencia ───────── */
function interfaceClosure(cls: ClassElement, project: CaseProject): ClassElement[] {
  const { classes, relations } = project.classes;
  const seen = new Set<string>();
  const out: ClassElement[] = [];
  const visit = (c: ClassElement) => {
    const { bases, interfaces } = supertypes(c, classes, relations);
    for (const i of [...interfaces, ...bases.filter((b) => b.kind === 'interface')]) {
      if (seen.has(i.id)) continue;
      seen.add(i.id);
      out.push(i);
      visit(i);
    }
  };
  visit(cls);
  return out;
}

/** Clases base (no interfaces), de la más cercana a la más lejana. */
function ancestors(cls: ClassElement, project: CaseProject): ClassElement[] {
  const out: ClassElement[] = [];
  let cur: ClassElement | undefined = cls;
  while (cur && out.length < 20) {
    const base: ClassElement | undefined = supertypes(cur, project.classes.classes, project.classes.relations).bases.find((b) => b.kind !== 'interface');
    if (!base || out.includes(base) || base.id === cls.id) break;
    out.push(base);
    cur = base;
  }
  return out;
}

const hasDerived = (cls: ClassElement, project: CaseProject) =>
  project.classes.relations.some((r) => r.kind === 'generalization' && r.target === cls.id);

/** Métodos propios más los que una clase concreta debe implementar (interfaces y abstractos heredados). */
function methodsOf(cls: ClassElement, project: CaseProject): Method[] {
  if (cls.kind !== 'class') return cls.methods;
  const chain = ancestors(cls, project);
  const defined = (name: string) => cls.methods.some((m) => m.name === name) ||
    chain.some((a) => a.methods.some((m) => m.name === name && !m.isAbstract));
  const out = [...cls.methods];
  const add = (m: Method, owner: ClassElement) => {
    if (defined(m.name) || out.some((x) => x.name === m.name)) return;
    out.push({ ...m, isAbstract: false, isStatic: false, visibility: '+', doc: [`Implementa ${owner.name}.${m.name}.`, m.doc].filter(Boolean).join('\n') });
  };
  for (const iface of interfaceClosure(cls, project)) iface.methods.forEach((m) => add(m, iface));
  for (const a of chain) a.methods.filter((m) => m.isAbstract).forEach((m) => add(m, a));
  return out;
}

const overrides = (m: Method, cls: ClassElement, project: CaseProject) =>
  m.visibility !== '-' && !m.isStatic && ancestors(cls, project).some((a) => a.methods.some((x) => x.name === m.name && x.visibility !== '-' && !x.isStatic));

const fullType = (m: Member) => (m.many ? `${m.type}[]` : m.type);
const docLines = (...parts: string[]) => parts.flatMap((p) => p.split('\n')).map((l) => l.trim()).filter(Boolean);
const lit = (cls: ClassElement) => cls.literals.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ident(l, 'VALOR'));
const header = (project: CaseProject, comment: string) =>
  `${comment} Generado desde el proyecto «${project.meta.name}» (v${project.meta.version}).\n${comment} Completa la lógica de cada método: los cuerpos son plantillas.\n`;

function context(lang: Language, project: CaseProject): Ctx {
  const names = new Map(project.classes.classes.map((c) => {
    const n = ident(c.name, 'Clase');
    return [c.name, lang === 'csharp' && c.kind === 'interface' && !/^I[A-Z]/.test(n) ? `I${n}` : n] as const;
  }));
  return { lang, names, used: new Set(), imports: new Set(), usesList: false };
}

const nameOf = (c: ClassElement, ctx: Ctx) => ctx.names.get(c.name) ?? ident(c.name, 'Clase');
const indent = (lines: string[], n = 1) => lines.map((l) => (l ? '    '.repeat(n) + l : l));

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/* ───────── C# ───────── */
const CS_VIS: Record<Visibility, string> = { '+': 'public', '-': 'private', '#': 'protected', '~': 'internal' };

function csDoc(lines: string[], pad = ''): string[] {
  if (!lines.length) return [];
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return ['/// <summary>', ...lines.map((l) => `/// ${esc(l)}`), '/// </summary>'].map((l) => pad + l);
}

function csharp(cls: ClassElement, project: CaseProject, ctx: Ctx, options: CodegenOptions): string {
  const name = nameOf(cls, ctx);
  const { bases, interfaces } = supertypes(cls, project.classes.classes, project.classes.relations);
  const inherits = [...bases, ...interfaces].map((c) => nameOf(c, ctx));
  const body: string[] = [];
  const ns = (cls.namespace || options.namespace || '').trim();

  if (cls.kind === 'enum') {
    body.push(...lit(cls).map((v, i, a) => `${v}${i < a.length - 1 ? ',' : ''}`));
  } else {
    const members = membersOf(cls, project, ctx.lang);
    for (const m of members) {
      const type = mapType(fullType(m), ctx);
      const pname = cap(m.name);
      body.push(...csDoc(docLines(m.doc)));
      const init = m.defaultValue ? ` = ${m.defaultValue};` : m.many ? ' = new();' : '';
      if (cls.kind === 'interface') {
        body.push(`${type} ${pname} { get; ${m.isReadOnly ? '' : 'set; '}}`);
      } else if (m.visibility === '+') {
        body.push(`public ${m.isStatic ? 'static ' : ''}${type} ${pname} { get; ${m.isReadOnly ? 'init; ' : 'set; '}}${init}`);
      } else {
        body.push(`${CS_VIS[m.visibility]} ${m.isStatic ? 'static ' : ''}${m.isReadOnly ? 'readonly ' : ''}${type} _${m.name}${init || ';'}`.replace(/;;$/, ';'));
      }
      body.push('');
    }
    for (const m of methodsOf(cls, project)) {
      const params = m.params.map((p) => `${mapType(p.type, ctx)} ${ident(p.name, 'arg', ctx.lang)}`).join(', ');
      const sig = `${mapType(m.returnType || 'void', ctx)} ${cap(ident(m.name, 'Metodo'))}(${params})`;
      body.push(...csDoc(docLines(m.doc)));
      if (cls.kind === 'interface') body.push(`${sig};`);
      else if (m.isAbstract) body.push(`${CS_VIS[m.visibility]} abstract ${sig};`);
      else {
        const mod = overrides(m, cls, project) ? 'override ' : hasDerived(cls, project) && !m.isStatic && m.visibility !== '-' ? 'virtual ' : '';
        body.push(`${CS_VIS[m.visibility]} ${m.isStatic ? 'static ' : ''}${mod}${sig}`, '{', '    throw new NotImplementedException();', '}');
      }
      body.push('');
    }
    while (body.length && body[body.length - 1] === '') body.pop();
  }

  const kw = cls.kind === 'enum' ? 'enum' : cls.kind === 'interface' ? 'interface' : cls.kind === 'abstract' ? 'public abstract class' : 'public class';
  const decl = `${cls.kind === 'interface' ? 'public ' : cls.kind === 'enum' ? 'public ' : ''}${kw} ${name}${inherits.length && cls.kind !== 'enum' ? ` : ${inherits.join(', ')}` : ''}`;
  const usings = ['using System;', ...(ctx.usesList ? ['using System.Collections.Generic;'] : [])];
  return [
    ...(options.header === false ? [] : [header(project, '//')]),
    usings.join('\n'), '',
    ...(ns ? [`namespace ${ns};`, ''] : []),
    ...csDoc(docLines(cls.doc, cls.stereotype ? `Estereotipo: «${cls.stereotype}»` : '')),
    decl, '{', ...indent(body), '}', '',
  ].join('\n');
}

/* ───────── Java ───────── */
const JAVA_VIS: Record<Visibility, string> = { '+': 'public ', '-': 'private ', '#': 'protected ', '~': '' };

function javaDoc(lines: string[], pad = ''): string[] {
  if (!lines.length) return [];
  return [`${pad}/**`, ...lines.map((l) => `${pad} * ${l.replace(/\*\//g, '* /')}`), `${pad} */`];
}

function java(cls: ClassElement, project: CaseProject, ctx: Ctx, options: CodegenOptions): string {
  const name = nameOf(cls, ctx);
  const { bases, interfaces } = supertypes(cls, project.classes.classes, project.classes.relations);
  const body: string[] = [];
  const pkg = (cls.namespace || options.namespace || '').trim().toLowerCase();

  if (cls.kind === 'enum') {
    body.push(lit(cls).join(', ') + (lit(cls).length ? ';' : ''));
  } else {
    const members = membersOf(cls, project, ctx.lang);
    const accessors: string[] = [];
    for (const m of members) {
      const type = mapType(fullType(m), ctx);
      body.push(...javaDoc(docLines(m.doc)));
      if (cls.kind === 'interface') {
        if (m.defaultValue) body.push(`${type} ${m.name.toUpperCase()} = ${m.defaultValue};`);
        body.push('');
        continue;
      }
      let init = m.defaultValue ? ` = ${m.defaultValue}` : '';
      if (m.many && !init) { init = ' = new ArrayList<>()'; ctx.imports.add('java.util.ArrayList'); }
      body.push(`${JAVA_VIS[m.visibility]}${m.isStatic ? 'static ' : ''}${type} ${m.name}${init};`, '');
      if (m.visibility === '-' && !m.isStatic) {
        accessors.push(`public ${type} ${type === 'boolean' ? 'is' : 'get'}${cap(m.name)}() {`, `    return ${m.name};`, '}', '');
        if (!m.isReadOnly) accessors.push(`public void set${cap(m.name)}(${type} ${m.name}) {`, `    this.${m.name} = ${m.name};`, '}', '');
      }
    }
    body.push(...accessors);
    for (const m of methodsOf(cls, project)) {
      const params = m.params.map((p) => `${mapType(p.type, ctx)} ${ident(p.name, 'arg', ctx.lang)}`).join(', ');
      const sig = `${mapType(m.returnType || 'void', ctx)} ${ident(m.name, 'metodo', ctx.lang)}(${params})`;
      body.push(...javaDoc(docLines(m.doc)));
      if (cls.kind === 'interface') body.push(`${sig};`);
      else if (m.isAbstract) body.push(`${JAVA_VIS[m.visibility]}abstract ${sig};`);
      else body.push(`${JAVA_VIS[m.visibility]}${m.isStatic ? 'static ' : ''}${sig} {`, '    throw new UnsupportedOperationException("Not implemented");', '}');
      body.push('');
    }
    while (body.length && body[body.length - 1] === '') body.pop();
  }

  let decl: string;
  if (cls.kind === 'enum') decl = `public enum ${name}`;
  else if (cls.kind === 'interface') {
    const ext = [...bases, ...interfaces].map((c) => nameOf(c, ctx));
    decl = `public interface ${name}${ext.length ? ` extends ${ext.join(', ')}` : ''}`;
  } else {
    decl = `public ${cls.kind === 'abstract' ? 'abstract ' : ''}class ${name}`;
    if (bases.length) decl += ` extends ${nameOf(bases[0], ctx)}`;
    if (interfaces.length) decl += ` implements ${interfaces.map((c) => nameOf(c, ctx)).join(', ')}`;
  }
  const imports = [...ctx.imports].sort().map((i) => `import ${i};`);
  return [
    ...(options.header === false ? [] : [header(project, '//')]),
    ...(pkg ? [`package ${pkg};`, ''] : []),
    ...(imports.length ? [...imports, ''] : []),
    ...javaDoc(docLines(cls.doc, cls.stereotype ? `Estereotipo: «${cls.stereotype}»` : '')),
    `${decl} {`, ...indent(body), '}', '',
  ].join('\n');
}

/* ───────── TypeScript ───────── */
function typescript(cls: ClassElement, project: CaseProject, ctx: Ctx, options: CodegenOptions): string {
  const name = nameOf(cls, ctx);
  const { bases, interfaces } = supertypes(cls, project.classes.classes, project.classes.relations);
  const tsDoc = (lines: string[]) => (lines.length ? ['/**', ...lines.map((l) => ` * ${l.replace(/\*\//g, '* /')}`), ' */'] : []);
  const body: string[] = [];

  if (cls.kind === 'enum') {
    body.push(...lit(cls).map((v) => `${v} = '${v}',`));
  } else {
    for (const m of membersOf(cls, project, ctx.lang)) {
      const type = mapType(fullType(m), ctx);
      body.push(...tsDoc(docLines(m.doc)));
      if (cls.kind === 'interface') body.push(`${m.isReadOnly ? 'readonly ' : ''}${m.name}: ${type};`);
      else {
        const vis = m.visibility === '-' ? 'private ' : m.visibility === '#' ? 'protected ' : 'public ';
        const init = m.defaultValue ? ` = ${m.defaultValue}` : m.many ? ' = []' : '';
        const head = `${vis}${m.isStatic ? 'static ' : ''}${m.isReadOnly ? 'readonly ' : ''}${m.name}`;
        body.push(init ? `${head}: ${type}${init};` : `${head}!: ${type};`);
      }
    }
    if (body.length) body.push('');
    for (const m of methodsOf(cls, project)) {
      const params = m.params.map((p) => `${ident(p.name, 'arg', ctx.lang)}: ${mapType(p.type, ctx)}`).join(', ');
      const sig = `${ident(m.name, 'metodo', ctx.lang)}(${params}): ${mapType(m.returnType || 'void', ctx)}`;
      body.push(...tsDoc(docLines(m.doc)));
      const vis = m.visibility === '-' ? 'private ' : m.visibility === '#' ? 'protected ' : 'public ';
      if (cls.kind === 'interface') body.push(`${sig};`);
      else if (m.isAbstract) body.push(`${vis}abstract ${sig};`);
      else body.push(`${vis}${m.isStatic ? 'static ' : ''}${sig} {`, "    throw new Error('Not implemented');", '}');
      body.push('');
    }
    while (body.length && body[body.length - 1] === '') body.pop();
  }

  // Referencias a otras clases del proyecto
  for (const c of [...bases, ...interfaces]) ctx.used.add(c.name);
  ctx.used.delete(cls.name);
  const imports = [...ctx.used].map((n) => `import { ${ctx.names.get(n)} } from './${ctx.names.get(n)}';`).sort();

  let decl: string;
  if (cls.kind === 'enum') decl = `export enum ${name}`;
  else if (cls.kind === 'interface') {
    const ext = [...bases, ...interfaces].map((c) => nameOf(c, ctx));
    decl = `export interface ${name}${ext.length ? ` extends ${ext.join(', ')}` : ''}`;
  } else {
    decl = `export ${cls.kind === 'abstract' ? 'abstract ' : ''}class ${name}`;
    if (bases.length) decl += ` extends ${nameOf(bases[0], ctx)}`;
    if (interfaces.length) decl += ` implements ${interfaces.map((c) => nameOf(c, ctx)).join(', ')}`;
  }
  return [
    ...(options.header === false ? [] : [header(project, '//')]),
    ...(imports.length ? [...imports, ''] : []),
    ...tsDoc(docLines(cls.doc, cls.stereotype ? `Estereotipo: «${cls.stereotype}»` : '')),
    `${decl} {`, ...indent(body), '}', '',
  ].join('\n');
}

/* ───────── API ───────── */
export function generateCode(project: CaseProject, lang: Language, options: CodegenOptions = {}): GeneratedFile[] {
  const fallbackNs = lang === 'java' ? toPascal(project.meta.name).toLowerCase() : toPascal(project.meta.name);
  const opts = { ...options, namespace: options.namespace ?? (lang === 'typescript' ? '' : fallbackNs) };
  const files: GeneratedFile[] = [];
  for (const cls of project.classes.classes) {
    const ctx = context(lang, project);
    const gen = { csharp, java, typescript }[lang];
    const content = gen(cls, project, ctx, opts);
    const base = ctx.names.get(cls.name) ?? ident(cls.name, 'Clase');
    const ns = (cls.namespace || opts.namespace || '').trim();
    const dir = lang === 'java' && ns ? `${ns.toLowerCase().replace(/\./g, '/')}/` : '';
    files.push({ path: `${dir}${base}.${LANGUAGE_EXT[lang]}`, content });
  }
  if (lang === 'typescript' && files.length) {
    files.push({
      path: 'index.ts',
      content: files.map((f) => `export * from './${f.path.replace(/\.ts$/, '')}';`).join('\n') + '\n',
    });
  }
  return files;
}
