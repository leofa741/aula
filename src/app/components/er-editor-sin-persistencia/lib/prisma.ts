import type { DataType } from "../types";
import type { RelationalModel, Table } from "./relational";

const TYPES: Record<DataType, string> = {
  INT: "Int", BIGINT: "BigInt", VARCHAR: "String", CHAR: "String", TEXT: "String", BOOLEAN: "Boolean",
  DATE: "DateTime", TIMESTAMP: "DateTime", DECIMAL: "Decimal", FLOAT: "Float", UUID: "String", JSON: "Json",
};

const pascal = (s: string) => s.split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("") || "Modelo";

export function generatePrisma(model: RelationalModel): string {
  const modelNames = new Map<string, string>();
  const usedModels = new Set<string>();
  for (const t of model.tables) {
    let name = pascal(t.name).replace(/^(\d)/, "M$1");
    while (usedModels.has(name)) name += "X";
    usedModels.add(name);
    modelNames.set(t.name, name);
  }

  const fields = new Map<string, Set<string>>(model.tables.map((t) => [t.name, new Set(t.columns.map((c) => c.name))]));
  const relations = new Map<string, string[]>(model.tables.map((t) => [t.name, []]));
  const field = (table: string, wanted: string) => {
    const set = fields.get(table)!;
    let name = wanted.replace(/^_+/, "") || "rel";
    for (let i = 2; set.has(name); i++) name = `${wanted}_${i}`;
    set.add(name);
    return name;
  };
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const extraUniques = new Map<string, string[][]>();

  for (const t of model.tables) {
    for (const fk of t.foreignKeys) {
      const optional = t.columns.some((c) => fk.columns.includes(c.name) && c.nullable);
      const single = fk.columns.length === 1 && t.columns.find((c) => c.name === fk.columns[0])?.unique;
      const oneToOne = !!single || same(fk.columns, t.primaryKey) || t.uniques.some((u) => same(u, fk.columns));
      const own = field(t.name, fk.refTable);
      relations.get(t.name)!.push(
        `${own} ${modelNames.get(fk.refTable)}${optional ? "?" : ""} @relation("${fk.name}", fields: [${fk.columns.join(", ")}], references: [${fk.refColumns.join(", ")}]${fk.cascade ? ", onDelete: Cascade" : ""})`,
      );
      const back = field(fk.refTable, t.name);
      relations.get(fk.refTable)!.push(`${back} ${modelNames.get(t.name)}${oneToOne ? "?" : "[]"} @relation("${fk.name}")`);
    }
    extraUniques.set(t.name, t.uniques.filter((u) => !same(u, t.primaryKey)));
  }

  const models = model.tables.map((t: Table) => {
    const lines = t.columns.map((c) => {
      const attrs: string[] = [];
      const isId = t.primaryKey.length === 1 && t.primaryKey[0] === c.name;
      if (isId) attrs.push("@id");
      if (isId && c.autoIncrement && (c.dataType === "INT" || c.dataType === "BIGINT")) attrs.push("@default(autoincrement())");
      else if (c.defaultValue?.trim()) attrs.push(`@default(dbgenerated(${JSON.stringify(c.defaultValue.trim())}))`);
      if (c.unique && !isId) attrs.push("@unique");
      return `${c.name} ${TYPES[c.dataType]}${c.nullable ? "?" : ""} ${attrs.join(" ")}`.trim();
    });
    lines.push(...relations.get(t.name)!);
    if (t.primaryKey.length > 1) lines.push(`@@id([${t.primaryKey.join(", ")}])`);
    for (const u of extraUniques.get(t.name)!) lines.push(`@@unique([${u.join(", ")}])`);
    lines.push(`@@map("${t.name}")`);
    return `model ${modelNames.get(t.name)} {\n  ${lines.join("\n  ")}\n}`;
  });

  return [
    'generator client {\n  provider = "prisma-client-js"\n}',
    'datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")\n}',
    ...models,
  ].join("\n\n") + "\n";
}
