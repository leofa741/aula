/** Transforma el modelo conceptual (Chen) al modelo relacional. */
import type { DataType, ERDiagram, ERNode } from "../types";
import { indexDiagram } from "./model";

export interface Column {
  name: string;
  dataType: DataType;
  length?: string;
  nullable: boolean;
  unique?: boolean;
  autoIncrement?: boolean;
  defaultValue?: string;
}
export interface ForeignKey {
  name: string;
  columns: string[];
  refTable: string;
  refColumns: string[];
  cascade: boolean;
}
export interface Table {
  name: string;
  columns: Column[];
  primaryKey: string[];
  foreignKeys: ForeignKey[];
  uniques: string[][];
}
export interface RelationalModel {
  tables: Table[];
  notes: string[];
}

export const toIdentifier = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
    .toLowerCase().replace(/^(\d)/, "_$1") || "sin_nombre";

function unique(name: string, taken: Set<string>) {
  const base = name.slice(0, 60);
  let out = base;
  for (let i = 2; taken.has(out); i++) out = `${base}_${i}`;
  taken.add(out);
  return out;
}

export function toRelational(d: ERDiagram): RelationalModel {
  const ix = indexDiagram(d);
  const notes: string[] = [];
  const tables: Table[] = [];
  const tableNames = new Set<string>();
  const constraintNames = new Set<string>();
  const byEntity = new Map<string, Table>();
  const multivalued: { owner: Table; attr: ERNode; prefix: string }[] = [];

  const newTable = (name: string): Table => {
    const t: Table = { name: unique(toIdentifier(name), tableNames), columns: [], primaryKey: [], foreignKeys: [], uniques: [] };
    tables.push(t);
    return t;
  };

  const addColumn = (t: Table, col: Column) => {
    const name = unique(col.name, new Set(t.columns.map((c) => c.name)));
    t.columns.push({ ...col, name });
    return name;
  };

  const columnFrom = (a: ERNode, prefix: string): Column => ({
    name: toIdentifier(prefix + a.data.name),
    dataType: a.data.dataType ?? "VARCHAR",
    length: a.data.length,
    nullable: !!a.data.nullable,
    unique: a.data.unique,
    autoIncrement: a.data.autoIncrement,
    defaultValue: a.data.defaultValue,
  });

  /** Añade un atributo (aplanando compuestos) y devuelve las columnas creadas. */
  const addAttribute = (t: Table, a: ERNode, prefix = "", seen = new Set<string>()): string[] => {
    if (seen.has(a.id)) return [];
    seen.add(a.id);
    if (a.data.attrKind === "derived") {
      notes.push(`Atributo derivado "${a.data.name}" (${t.name}) no se almacena.`);
      return [];
    }
    if (a.data.attrKind === "multivalued") {
      multivalued.push({ owner: t, attr: a, prefix });
      return [];
    }
    const children = ix.attributesOf(a.id);
    if (children.length)
      return children.flatMap((c) => addAttribute(t, c, `${prefix}${a.data.name}_`, seen));
    return [addColumn(t, columnFrom(a, prefix))];
  };

  /** Copia la PK de `ref` como columnas FK dentro de `t`. */
  const addForeignKey = (t: Table, ref: Table, prefix: string, nullable: boolean, cascade = false) => {
    const refColumns = [...ref.primaryKey];
    const columns = refColumns.map((pk) => {
      const src = ref.columns.find((c) => c.name === pk)!;
      return addColumn(t, {
        name: toIdentifier(`${prefix}_${pk}`),
        dataType: src.dataType, length: src.length, nullable,
      });
    });
    t.foreignKeys.push({
      name: unique(`fk_${t.name}_${columns.join("_")}`, constraintNames),
      columns, refTable: ref.name, refColumns, cascade,
    });
    return columns;
  };

  const entities = d.nodes.filter((n) => n.type === "entity");
  const relationships = d.nodes.filter((n) => n.type === "relationship");
  for (const e of entities) byEntity.set(e.id, newTable(e.data.name));

  // 1. Columnas propias y claves. Las débiles resuelven antes a su propietaria.
  const done = new Set<string>();
  const visiting = new Set<string>();
  const handled = new Set<string>();

  const build = (e: ERNode) => {
    if (done.has(e.id)) return;
    visiting.add(e.id);
    const t = byEntity.get(e.id)!;
    const attrs = ix.attributesOf(e.id);
    const keyKind = e.data.weak ? ["key", "partialKey"] : ["key"];
    const ownKeys: string[] = [];
    // las claves primero
    const isKey = (a: ERNode) => keyKind.includes(a.data.attrKind ?? "");
    for (const a of [...attrs.filter(isKey), ...attrs.filter((x) => !isKey(x) && x.data.attrKind !== "multivalued")]) {
      const cols = addAttribute(t, a);
      if (isKey(a)) ownKeys.push(...cols);
    }
    const ownerKeys: string[] = [];
    if (e.data.weak) {
      for (const r of relationships.filter((x) => x.data.identifying)) {
        const parts = ix.participantsOf(r.id);
        const me = parts.find((p) => p.entity.id === e.id);
        if (!me) continue;
        for (const p of parts) {
          if (p.entity.id === e.id || visiting.has(p.entity.id)) continue;
          // desde el lado "1", la otra entidad débil es la dependiente, no la propietaria
          if (p.entity.data.weak && me.link.data?.cardinality === "1") continue;
          build(p.entity);
          ownerKeys.push(...addForeignKey(t, byEntity.get(p.entity.id)!, byEntity.get(p.entity.id)!.name, false, true));
          handled.add(r.id);
          for (const a of ix.attributesOf(r.id)) addAttribute(t, a);
        }
      }
    }
    t.primaryKey = [...ownerKeys, ...ownKeys];
    if (!ownKeys.length && !ownerKeys.length) {
      t.primaryKey = [addColumn(t, { name: "id", dataType: "INT", nullable: false, autoIncrement: true })];
      notes.push(`"${t.name}" no tenía clave: se añadió "id".`);
    }
    for (const c of t.columns) if (t.primaryKey.includes(c.name)) { c.nullable = false; c.unique = false; }
    for (const a of attrs.filter((x) => x.data.attrKind === "multivalued")) addAttribute(t, a);
    visiting.delete(e.id);
    done.add(e.id);
  };
  entities.forEach(build);

  // 2. Relaciones
  for (const r of relationships) {
    if (handled.has(r.id)) continue;
    const parts = ix.participantsOf(r.id);
    if (parts.length < 2) { notes.push(`Relación "${r.data.name}" omitida: faltan participantes.`); continue; }
    const attrs = ix.attributesOf(r.id);
    const many = parts.filter((p) => p.link.data?.cardinality !== "1" && p.link.data?.cardinality);
    const prefixOf = (p: (typeof parts)[number]) =>
      p.link.data?.role || byEntity.get(p.entity.id)!.name;

    if (parts.length === 2 && many.length < 2) {
      let [a, b] = parts; // `a` recibe la FK y referencia a `b`
      if (many.length === 1) {
        if (many[0] !== a) [a, b] = [b, a];
      } else if (!a.link.data?.total && b.link.data?.total) [a, b] = [b, a];
      const t = byEntity.get(a.entity.id)!;
      const selfRef = a.entity.id === b.entity.id;
      const prefix = selfRef ? b.link.data?.role || r.data.name : b.link.data?.role || byEntity.get(b.entity.id)!.name;
      const nullable = !a.link.data?.total;
      const cols = addForeignKey(t, byEntity.get(b.entity.id)!, prefix, nullable);
      if (!many.length) t.uniques.push(cols);
      for (const at of attrs) {
        const added = addAttribute(t, at);
        if (nullable) for (const c of t.columns) if (added.includes(c.name)) c.nullable = true;
      }
    } else {
      const t = newTable(r.data.name);
      const used = new Map<string, number>();
      const keys = parts.map((p) => {
        let prefix = prefixOf(p);
        const n = (used.get(prefix) ?? 0) + 1;
        used.set(prefix, n);
        if (n > 1) prefix = `${prefix}_${n}`;
        return { p, cols: addForeignKey(t, byEntity.get(p.entity.id)!, prefix, false, true) };
      });
      // En relaciones n-arias, los lados "1" quedan fuera de la clave primaria.
      let pkParts = keys.filter((k) => many.includes(k.p));
      if (pkParts.length < 2) pkParts = keys.slice(1);
      t.primaryKey = pkParts.flatMap((k) => k.cols);
      for (const at of attrs) {
        const added = addAttribute(t, at);
        if (at.data.attrKind === "key" || at.data.attrKind === "partialKey") t.primaryKey.push(...added);
      }
    }
  }

  // 3. Atributos multivaluados → tabla propia (la lista puede crecer durante el recorrido)
  for (let i = 0; i < multivalued.length; i++) {
    const { owner, attr, prefix } = multivalued[i];
    const t = newTable(`${owner.name}_${prefix}${attr.data.name}`);
    const fk = addForeignKey(t, owner, owner.name, false, true);
    const children = ix.attributesOf(attr.id);
    const values = children.length
      ? children.flatMap((c) => addAttribute(t, c))
      : [addColumn(t, { ...columnFrom(attr, prefix), nullable: false, unique: false, autoIncrement: false })];
    t.primaryKey = [...fk, ...values];
    for (const c of t.columns) if (t.primaryKey.includes(c.name)) c.nullable = false;
  }

  return { tables, notes };
}
