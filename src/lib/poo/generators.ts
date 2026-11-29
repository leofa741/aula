import type { ClassData, ClassNodeType, Lang, Method, RelEdge } from "./types";

/* ───────────── utilidades ───────────── */

type N = ClassData & { id: string };
type Param = { name: string; type: string };
type Ref = { target: N; relation: "composicion" | "asociacion" };

const lower = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const upper = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const ident = (s: string) => s.replace(/[^A-Za-z0-9_áéíóúñÁÉÍÓÚÑ]/g, "");
const named = <T extends { name: string }>(xs: T[]) => xs.filter((x) => ident(x.name));

// Los tipos se escriben en español neutro y se traducen a cada lenguaje.
const TYPES: Record<string, Record<Lang, string>> = {
  texto: { typescript: "string", java: "String", csharp: "string" },
  entero: { typescript: "number", java: "int", csharp: "int" },
  decimal: { typescript: "number", java: "double", csharp: "double" },
  booleano: { typescript: "boolean", java: "boolean", csharp: "bool" },
  vacio: { typescript: "void", java: "void", csharp: "void" },
  void: { typescript: "void", java: "void", csharp: "void" },
};

function mapType(lang: Lang, raw: string): string {
  const k = raw.trim().toLowerCase().replace("í", "i");
  return TYPES[k]?.[lang] ?? (ident(raw.trim()) || "object");
}
const ret = (lang: Lang, raw: string) => mapType(lang, raw || "vacio");

function parseParams(str: string): Param[] {
  return str
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const [name, type] = p.split(":").map((s) => s.trim());
      return { name: lower(ident(name || "dato")), type: type || "texto" };
    });
}

const fmtParam = (lang: Lang, p: Param) =>
  lang === "typescript"
    ? `${p.name}: ${mapType(lang, p.type)}`
    : `${mapType(lang, p.type)} ${p.name}`;

const fmtParams = (lang: Lang, str: string) =>
  parseParams(str)
    .map((p) => fmtParam(lang, p))
    .join(", ");

/* ───────────── modelo ───────────── */

interface Model {
  list: N[];
  parent: Map<string, N>;
  impls: Map<string, N[]>;
  refs: Map<string, Ref[]>;
  warnings: string[];
}

function buildModel(nodes: ClassNodeType[], edges: RelEdge[]): Model {
  const list: N[] = nodes.map((n) => ({ id: n.id, ...n.data }));
  const byId = new Map(list.map((n) => [n.id, n]));
  const m: Model = { list, parent: new Map(), impls: new Map(), refs: new Map(), warnings: [] };
  const warn = (s: string) => m.warnings.push(s);

  const seenNames = new Set<string>();
  for (const n of list) {
    const k = ident(n.name).toLowerCase();
    if (!k) warn("Hay una clase sin nombre.");
    else if (seenNames.has(k)) warn(`Hay dos clases llamadas «${n.name}».`);
    seenNames.add(k);
  }

  for (const e of edges) {
    const s = byId.get(e.source);
    const t = byId.get(e.target);
    if (!s || !t) continue;
    const rel = e.data?.relation ?? "herencia";

    if (rel === "herencia") {
      if (t.kind === "interface" && s.kind !== "interface")
        warn(`«${s.name}» no puede heredar de la interfaz «${t.name}»: una clase la implementa.`);
      else if (s.kind === "interface" && t.kind !== "interface")
        warn(`La interfaz «${s.name}» no puede heredar de la clase «${t.name}».`);
      else if (m.parent.has(s.id))
        warn(`«${s.name}» tiene más de un padre. Java, C# y TypeScript solo permiten herencia simple.`);
      else m.parent.set(s.id, t);
    } else if (rel === "implementa") {
      if (t.kind !== "interface")
        warn(`«${s.name}» implementa «${t.name}», pero «${t.name}» no es una interfaz.`);
      else if (s.kind === "interface")
        warn(`Una interfaz no implementa otra: usá «hereda de» entre interfaces.`);
      else m.impls.set(s.id, [...(m.impls.get(s.id) ?? []), t]);
    } else {
      m.refs.set(s.id, [...(m.refs.get(s.id) ?? []), { target: t, relation: rel }]);
    }
  }

  // Detectar ciclos de herencia y cortarlos para evitar bucles infinitos.
  for (const n of list) {
    let cur: N | undefined = n;
    for (let i = 0; i <= list.length && cur; i++) cur = m.parent.get(cur.id);
    if (cur) {
      warn(`Hay un ciclo de herencia que involucra a «${n.name}».`);
      m.parent.delete(n.id);
    }
  }
  return m;
}

/** Parámetros del constructor: primero los heredados, después los propios. */
function ctorParams(m: Model, n: N, seen = new Set<string>()): Param[] {
  if (seen.has(n.id)) return [];
  seen.add(n.id);
  const p = m.parent.get(n.id);
  const inherited = p && p.kind !== "interface" ? ctorParams(m, p, seen) : [];
  const own = named(n.attributes).map((a) => ({ name: lower(ident(a.name)), type: a.type }));
  return [...inherited, ...own];
}

function ifaceMethods(m: Model, iface: N, seen = new Set<string>()): Method[] {
  if (seen.has(iface.id)) return [];
  seen.add(iface.id);
  const up = m.parent.get(iface.id);
  return [...named(iface.methods), ...(up ? ifaceMethods(m, up, seen) : [])];
}

/** Métodos propios + los que obliga a escribir cada interfaz implementada. */
function methodsOf(m: Model, n: N): { method: Method; fromInterface: boolean }[] {
  const own = named(n.methods).map((method) => ({ method, fromInterface: false }));
  const have = new Set(own.map((o) => ident(o.method.name).toLowerCase()));
  const stubs: { method: Method; fromInterface: boolean }[] = [];
  for (const i of m.impls.get(n.id) ?? []) {
    for (const method of ifaceMethods(m, i)) {
      const k = ident(method.name).toLowerCase();
      if (have.has(k)) continue;
      have.add(k);
      stubs.push({ method: { ...method, visibility: "public" }, fromInterface: true });
    }
  }
  return [...own, ...stubs];
}

const refName = (r: Ref) => lower(ident(r.target.name));
const refNote = (r: Ref) => (r.relation === "composicion" ? "composición" : "asociación");

/* ───────────── TypeScript ───────────── */

function genTS(m: Model): string {
  const L: Lang = "typescript";
  const out: string[] = [];
  for (const n of m.list) {
    const name = ident(n.name) || "SinNombre";
    const parent = m.parent.get(n.id);

    if (n.kind === "interface") {
      out.push(`export interface ${name}${parent ? ` extends ${ident(parent.name)}` : ""} {`);
      for (const a of named(n.attributes))
        out.push(`  ${lower(ident(a.name))}: ${mapType(L, a.type)};`);
      for (const me of named(n.methods))
        out.push(`  ${lower(ident(me.name))}(${fmtParams(L, me.params)}): ${ret(L, me.returnType)};`);
      out.push("}", "");
      continue;
    }

    const realParent = parent && parent.kind !== "interface" ? parent : undefined;
    const impls = (m.impls.get(n.id) ?? []).map((i) => ident(i.name));
    out.push(
      `export ${n.kind === "abstract" ? "abstract " : ""}class ${name}` +
        `${realParent ? ` extends ${ident(realParent.name)}` : ""}` +
        `${impls.length ? ` implements ${impls.join(", ")}` : ""} {`,
    );

    for (const a of named(n.attributes))
      out.push(`  ${a.visibility} ${lower(ident(a.name))}: ${mapType(L, a.type)};`);
    for (const r of m.refs.get(n.id) ?? [])
      out.push(`  private ${refName(r)}!: ${ident(r.target.name)}; // ${refNote(r)}`);

    const params = ctorParams(m, n);
    if (params.length) {
      out.push("", `  constructor(${params.map((p) => fmtParam(L, p)).join(", ")}) {`);
      if (realParent)
        out.push(`    super(${ctorParams(m, realParent).map((p) => p.name).join(", ")});`);
      for (const a of named(n.attributes)) {
        const f = lower(ident(a.name));
        out.push(`    this.${f} = ${f};`);
      }
      out.push("  }");
    }

    for (const { method: me } of methodsOf(m, n)) {
      out.push(
        "",
        `  ${me.visibility} ${lower(ident(me.name))}(${fmtParams(L, me.params)}): ${ret(L, me.returnType)} {`,
        `    throw new Error("Pendiente de implementar");`,
        "  }",
      );
    }
    out.push("}", "");
  }
  return out.join("\n").trimEnd() + "\n";
}

/* ───────────── Java ───────────── */

function genJava(m: Model): string {
  const L: Lang = "java";
  const out: string[] = [];
  for (const n of m.list) {
    const name = ident(n.name) || "SinNombre";
    const parent = m.parent.get(n.id);
    out.push(`// ── Archivo: ${name}.java ──`);

    if (n.kind === "interface") {
      out.push(`public interface ${name}${parent ? ` extends ${ident(parent.name)}` : ""} {`);
      for (const me of named(n.methods))
        out.push(`    ${ret(L, me.returnType)} ${lower(ident(me.name))}(${fmtParams(L, me.params)});`);
      out.push("}", "");
      continue;
    }

    const realParent = parent && parent.kind !== "interface" ? parent : undefined;
    const impls = (m.impls.get(n.id) ?? []).map((i) => ident(i.name));
    out.push(
      `public ${n.kind === "abstract" ? "abstract " : ""}class ${name}` +
        `${realParent ? ` extends ${ident(realParent.name)}` : ""}` +
        `${impls.length ? ` implements ${impls.join(", ")}` : ""} {`,
    );

    for (const a of named(n.attributes))
      out.push(`    ${a.visibility} ${mapType(L, a.type)} ${lower(ident(a.name))};`);
    for (const r of m.refs.get(n.id) ?? [])
      out.push(`    private ${ident(r.target.name)} ${refName(r)}; // ${refNote(r)}`);

    const params = ctorParams(m, n);
    if (params.length) {
      out.push("", `    public ${name}(${params.map((p) => fmtParam(L, p)).join(", ")}) {`);
      if (realParent) {
        const pp = ctorParams(m, realParent);
        if (pp.length) out.push(`        super(${pp.map((p) => p.name).join(", ")});`);
      }
      for (const a of named(n.attributes)) {
        const f = lower(ident(a.name));
        out.push(`        this.${f} = ${f};`);
      }
      out.push("    }");
    }

    for (const { method: me, fromInterface } of methodsOf(m, n)) {
      out.push("");
      if (fromInterface) out.push("    @Override");
      out.push(
        `    ${me.visibility} ${ret(L, me.returnType)} ${lower(ident(me.name))}(${fmtParams(L, me.params)}) {`,
        `        throw new UnsupportedOperationException("Pendiente de implementar");`,
        "    }",
      );
    }
    out.push("}", "");
  }
  return out.join("\n").trimEnd() + "\n";
}

/* ───────────── C# ───────────── */

function genCSharp(m: Model): string {
  const L: Lang = "csharp";
  const out: string[] = ["using System;", ""];
  for (const n of m.list) {
    const name = ident(n.name) || "SinNombre";
    const parent = m.parent.get(n.id);

    if (n.kind === "interface") {
      out.push(`public interface ${name}${parent ? ` : ${ident(parent.name)}` : ""}`, "{");
      for (const a of named(n.attributes))
        out.push(`    ${mapType(L, a.type)} ${upper(ident(a.name))} { get; set; }`);
      for (const me of named(n.methods))
        out.push(`    ${ret(L, me.returnType)} ${upper(ident(me.name))}(${fmtParams(L, me.params)});`);
      out.push("}", "");
      continue;
    }

    const realParent = parent && parent.kind !== "interface" ? parent : undefined;
    const bases = [
      ...(realParent ? [ident(realParent.name)] : []),
      ...(m.impls.get(n.id) ?? []).map((i) => ident(i.name)),
    ];
    out.push(
      `public ${n.kind === "abstract" ? "abstract " : ""}class ${name}${bases.length ? ` : ${bases.join(", ")}` : ""}`,
      "{",
    );

    // Atributos públicos → propiedades; privados/protegidos → campos con guion bajo.
    for (const a of named(n.attributes)) {
      const f = ident(a.name);
      if (a.visibility === "public")
        out.push(`    public ${mapType(L, a.type)} ${upper(f)} { get; set; }`);
      else out.push(`    ${a.visibility} ${mapType(L, a.type)} _${lower(f)};`);
    }
    for (const r of m.refs.get(n.id) ?? [])
      out.push(`    private ${ident(r.target.name)} _${refName(r)}; // ${refNote(r)}`);

    const params = ctorParams(m, n);
    if (params.length) {
      const pp = realParent ? ctorParams(m, realParent) : [];
      out.push(
        "",
        `    public ${name}(${params.map((p) => fmtParam(L, p)).join(", ")})` +
          (pp.length ? ` : base(${pp.map((p) => p.name).join(", ")})` : ""),
        "    {",
      );
      for (const a of named(n.attributes)) {
        const f = ident(a.name);
        const target = a.visibility === "public" ? upper(f) : `_${lower(f)}`;
        out.push(`        ${target} = ${lower(f)};`);
      }
      out.push("    }");
    }

    for (const { method: me } of methodsOf(m, n)) {
      out.push(
        "",
        `    ${me.visibility} ${ret(L, me.returnType)} ${upper(ident(me.name))}(${fmtParams(L, me.params)})`,
        "    {",
        "        throw new NotImplementedException();",
        "    }",
      );
    }
    out.push("}", "");
  }
  return out.join("\n").trimEnd() + "\n";
}

/* ───────────── API pública ───────────── */

export function generate(
  nodes: ClassNodeType[],
  edges: RelEdge[],
  lang: Lang,
): { code: string; warnings: string[] } {
  if (nodes.length === 0) {
    return { code: "// Agregá una clase al lienzo para ver su código acá.\n", warnings: [] };
  }
  const m = buildModel(nodes, edges);
  const code = lang === "java" ? genJava(m) : lang === "csharp" ? genCSharp(m) : genTS(m);
  return { code, warnings: m.warnings };
}

export const LANGS: { id: Lang; label: string }[] = [
  { id: "java", label: "Java" },
  { id: "csharp", label: "C#" },
  { id: "typescript", label: "TypeScript" },
];
