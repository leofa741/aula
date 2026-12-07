import type { ClassDiagram, ClassNode, RelationKind } from "./types";

export type Language = "typescript" | "java" | "csharp" | "plantuml" | "mermaid";

interface Member { visibility: string; name: string; type: string; many: boolean; optional: boolean }

export function parseAttribute(line: string): Member | null {
  const m = line.trim().match(/^([+\-#~])?\s*\/?\s*([^:\s(]+)\s*(?::\s*([^\s[{]+))?\s*(\[\])?\s*(\[0\.\.1\])?/);
  if (!m) return null;
  return { visibility: m[1] ?? "-", name: m[2], type: m[3] ?? "String", many: !!m[4], optional: !!m[5] };
}

function parseMethod(line: string) {
  const m = line.trim().match(/^([+\-#~])?\s*([^(\s]+)\s*\((.*)\)\s*(?::\s*(.+))?$/);
  if (!m) return null;
  const params = m[3].split(",").map((p) => p.trim()).filter(Boolean)
    .map((p) => { const [n, t] = p.split(":").map((x) => x.trim()); return { name: n, type: t || "String" }; });
  return { visibility: m[1] ?? "+", name: m[2], params, type: m[4]?.trim() ?? "void" };
}

const TS: Record<string, string> = { Integer: "number", Long: "number", Decimal: "number", Double: "number", String: "string", UUID: "string", Boolean: "boolean", Date: "Date", DateTime: "Date", JSON: "unknown", void: "void" };
const JAVA: Record<string, string> = { DateTime: "LocalDateTime", Date: "LocalDate", Decimal: "BigDecimal", JSON: "String" };
const VIS: Record<string, string> = { "+": "public", "-": "private", "#": "protected", "~": "" };

const isMany = (m?: string) => !!m && (m.includes("*") || /\.\.([2-9]|\d{2,})/.test(m));
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

/** Campos de navegación que cada clase obtiene de sus relaciones. */
function references(d: ClassDiagram, node: ClassNode) {
  const used = new Set(node.data.attributes.map((a) => parseAttribute(a)?.name));
  const out: { name: string; type: string; many: boolean; optional: boolean }[] = [];
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  if (node.data.stereotype === "valueObject") return out; // un valor no conoce a su dueño
  const add = (other: ClassNode | undefined, mult?: string) => {
    if (!other || other.data.stereotype === "valueObject") return;
    const many = isMany(mult);
    const base = lower(other.data.name) + (many ? "List" : "");
    let name = base;
    for (let i = 2; used.has(name); i++) name = `${base}${i}`;
    used.add(name);
    out.push({ name, type: other.data.name, many, optional: !many && !!mult?.startsWith("0") });
  };
  for (const e of d.edges) {
    if (e.data?.kind === "inheritance" || e.data?.kind === "dependency") continue;
    if (e.source === node.id) add(byId.get(e.target), e.data?.targetMult);
    if (e.target === node.id) add(byId.get(e.source), e.data?.sourceMult);
  }
  return out;
}

const parentOf = (d: ClassDiagram, n: ClassNode) => {
  const e = d.edges.find((x) => x.data?.kind === "inheritance" && x.source === n.id);
  return d.nodes.find((x) => x.id === e?.target)?.data.name;
};

function typescript(d: ClassDiagram) {
  const type = (t: string) => TS[t] ?? t;
  return d.nodes.map((n) => {
    const parent = parentOf(d, n);
    const fields = n.data.attributes.map(parseAttribute).filter((x): x is Member => !!x)
      .map((a) => `  ${VIS[a.visibility] || "public"} ${a.name}${a.optional ? "?" : "!"}: ${type(a.type)}${a.many ? "[]" : ""};`);
    const refs = references(d, n).map((r) => `  public ${r.name}${r.many ? `: ${r.type}[] = []` : `${r.optional ? "?" : "!"}: ${r.type}`};`);
    const methods = n.data.methods.map(parseMethod).filter((x) => !!x).map((m) =>
      `  ${VIS[m!.visibility] || "public"} ${m!.name}(${m!.params.map((p) => `${p.name}: ${type(p.type)}`).join(", ")}): ${type(m!.type)} {\n    throw new Error("Sin implementar");\n  }`);
    return `export class ${n.data.name}${parent ? ` extends ${parent}` : ""} {\n${[...fields, ...refs, ...methods].join("\n")}\n}`;
  }).join("\n\n") + "\n";
}

function java(d: ClassDiagram) {
  const type = (t: string, many = false) => (many ? `List<${JAVA[t] ?? t}>` : JAVA[t] ?? t);
  const classes = d.nodes.map((n) => {
    const parent = parentOf(d, n);
    const fields = [
      ...n.data.attributes.map(parseAttribute).filter((x): x is Member => !!x),
      ...references(d, n).map((r) => ({ ...r, visibility: "-" })),
    ];
    const lines = fields.map((a) => `    private ${type(a.type, a.many)} ${a.name}${a.many ? " = new ArrayList<>()" : ""};`);
    const accessors = fields.map((a) => {
      const cap = a.name[0].toUpperCase() + a.name.slice(1), t = type(a.type, a.many);
      return `    public ${t} get${cap}() { return ${a.name}; }\n    public void set${cap}(${t} ${a.name}) { this.${a.name} = ${a.name}; }`;
    });
    const methods = n.data.methods.map(parseMethod).filter((x) => !!x).map((m) =>
      `    ${VIS[m!.visibility]} ${type(m!.type)} ${m!.name}(${m!.params.map((p) => `${type(p.type)} ${p.name}`).join(", ")}) {\n        throw new UnsupportedOperationException("Sin implementar");\n    }`);
    return `class ${n.data.name}${parent ? ` extends ${parent}` : ""} {\n${[...lines, ...accessors, ...methods].join("\n")}\n}`;
  });
  return `import java.math.BigDecimal;\nimport java.time.*;\nimport java.util.*;\n\n${classes.join("\n\n")}\n`;
}

const CS: Record<string, string> = { Integer: "int", Long: "long", Decimal: "decimal", Double: "double", String: "string", UUID: "Guid", Boolean: "bool", Date: "DateOnly", DateTime: "DateTime", JSON: "string", void: "void" };
const CS_VIS: Record<string, string> = { "+": "public", "-": "private", "#": "protected", "~": "internal" };
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
const plural = (s: string) => (/s$/i.test(s) ? s : /[aeiou]$/i.test(s) ? `${s}s` : `${s}es`);

/** C# 10+ (.NET 6 o superior): clases POCO con propiedades automáticas y tipos anulables. */
function csharp(d: ClassDiagram) {
  const type = (t: string) => CS[t] ?? t;
  const classes = new Map(d.nodes.map((n) => [n.data.name, n]));
  const out = d.nodes.map((n) => {
    const parent = parentOf(d, n);
    const used = new Set<string>();
    // una propiedad no puede llamarse igual que su clase (CS0542)
    const prop = (wanted: string) => {
      let name = upper(wanted);
      if (name === n.data.name) name += "Relacionado";
      for (let i = 2; used.has(name); i++) name = `${upper(wanted)}${i}`;
      used.add(name);
      return name;
    };
    const lines: string[] = [];
    for (const a of n.data.attributes.map(parseAttribute)) {
      if (!a) continue;
      const base = type(a.type), target = classes.get(a.type);
      const t = a.many ? `List<${base}>` : a.optional ? `${base}?` : base;
      const init = a.many ? " = new();"
        : base === "string" && !a.optional ? " = string.Empty;"
        : target && !a.optional ? (target.data.stereotype === "valueObject" ? " = new();" : " = null!;") : "";
      lines.push(`    public ${t} ${prop(a.name)} { get; set; }${init}`);
    }
    for (const r of references(d, n)) {
      const name = prop(r.many ? plural(upper(r.name.replace(/List(\d*)$/, ""))) : upper(r.name));
      lines.push(r.many ? `    public List<${r.type}> ${name} { get; set; } = new();`
        : r.optional ? `    public ${r.type}? ${name} { get; set; }`
        : `    public ${r.type} ${name} { get; set; } = null!;`);
    }
    for (const m of n.data.methods.map(parseMethod)) {
      if (!m) continue;
      const ps = m.params.map((p) => `${type(p.type)} ${p.name}`).join(", ");
      lines.push(`\n    ${CS_VIS[m.visibility]} ${type(m.type)} ${upper(m.name)}(${ps})\n    {\n        throw new NotImplementedException();\n    }`);
    }
    return `public class ${n.data.name}${parent ? ` : ${parent}` : ""}\n{\n${lines.join("\n")}\n}`;
  });
  return `#nullable enable\nusing System;\nusing System.Collections.Generic;\n\nnamespace Modelo;\n\n${out.join("\n\n")}\n`;
}

const ARROWS: Record<RelationKind, string> = { association: "--", aggregation: "o--", composition: "*--", inheritance: "--|>", dependency: "..>" };

function textDiagram(d: ClassDiagram, mermaid: boolean) {
  const name = new Map(d.nodes.map((n) => [n.id, n.data.name]));
  const classes = d.nodes.map((n) => {
    const st = n.data.stereotype;
    const body = [...n.data.attributes, ...n.data.methods].map((x) => (mermaid ? x.replace(/\{[^}]*\}/g, "").replace("[0..1]", "").replace("[]", "~list~").trim() : x));
    if (mermaid) return `  class ${n.data.name} {\n${[...(st ? [`<<${st}>>`] : []), ...body].map((x) => `    ${x}`).join("\n")}\n  }`;
    return `class ${n.data.name}${st ? ` <<${st}>>` : ""} {\n${body.map((x) => `  ${x}`).join("\n")}\n}`;
  });
  const links = d.edges.map((e) => {
    const m = (v?: string) => (v ? ` "${v}"` : "");
    const label = e.data?.label ? ` : ${e.data.label.replace(/[:()/]/g, " ").replace(/\s+/g, " ").trim()}` : "";
    return `${mermaid ? "  " : ""}${name.get(e.source)}${m(e.data?.sourceMult)} ${ARROWS[e.data?.kind ?? "association"]}${m(e.data?.targetMult)} ${name.get(e.target)}${label}`;
  });
  return mermaid ? `classDiagram\n${[...classes, ...links].join("\n")}\n` : `@startuml\n${[...classes, ...links].join("\n")}\n@enduml\n`;
}

export const FILES: Record<Language, string> = { typescript: "modelo.ts", java: "Modelo.java", csharp: "Modelo.cs", plantuml: "clases.puml", mermaid: "clases.mmd" };

export function generateCode(d: ClassDiagram, language: Language): string {
  if (language === "typescript") return typescript(d);
  if (language === "java") return java(d);
  if (language === "csharp") return csharp(d);
  return textDiagram(d, language === "mermaid");
}
