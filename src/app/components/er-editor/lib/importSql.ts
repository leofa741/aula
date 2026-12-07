/** Importa un script SQL (DDL) y lo convierte en un diagrama entidad-relación en notación Chen. */
import type { AttributeKind, DataType, ERDiagram, ERLink, ERNode, ERNodeType } from "../types";
import { createLink, createNode, nodeSize } from "./model";

/* ───────────── Modelo intermedio ───────────── */
interface PCol { name: string; dataType: DataType; length: string; nullable: boolean; unique: boolean; autoIncrement: boolean; defaultValue?: string }
interface PFk { columns: string[]; refTable: string; refColumns: string[] }
interface PTable { name: string; columns: PCol[]; primaryKey: string[]; foreignKeys: PFk[] }

const BT = "`";
const ID = `(?:"[^"]+"|${BT}[^${BT}]+${BT}|\\[[^\\]]+\\]|[\\p{L}_][\\p{L}\\p{N}_$]*)`;
const QUALIFIED = `${ID}(?:\\s*\\.\\s*${ID})*`;
const unquote = (s: string) => s.trim().replace(/^["`\[]|["`\]]$/g, "");
const lastIdent = (q: string) => unquote((q.match(new RegExp(ID, "gu")) ?? [q]).pop()!);
const rx = (src: string, flags = "iu") => new RegExp(src, flags);

/* ───────────── Limpieza y troceado ───────────── */
function stripComments(sql: string) {
  let out = "", i = 0, q = "";
  while (i < sql.length) {
    const c = sql[i], n = sql[i + 1];
    if (q) { out += c; if (c === q) q = ""; i++; continue; }
    if (c === "'" || c === '"' || c === BT) { q = c; out += c; i++; continue; }
    if (c === "-" && n === "-") { while (i < sql.length && sql[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { const end = sql.indexOf("*/", i + 2); i = end < 0 ? sql.length : end + 2; out += " "; continue; }
    out += c; i++;
  }
  return out.replace(/^\s*GO\s*$/gim, ";");
}

/** Divide por `sep` fuera de comillas y paréntesis. */
function splitTop(text: string, sep: string, depthAware = true) {
  const parts: string[] = [];
  let depth = 0, q = "", cur = "";
  for (const c of text) {
    if (q) { cur += c; if (c === q) q = ""; continue; }
    if (c === "'" || c === '"' || c === BT) { q = c; cur += c; continue; }
    if (depthAware && c === "(") depth++;
    if (depthAware && c === ")") depth--;
    if (c === sep && depth <= 0) { parts.push(cur); cur = ""; continue; }
    cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

const colList = (s: string) => splitTop(s, ",").map((c) => unquote(c.replace(/\(\s*\d+\s*\)/, "").trim().split(/\s+/)[0]));

/* ───────────── Tipos de datos ───────────── */
function mapType(raw: string, args: string): { dataType: DataType; length: string; auto: boolean } {
  const t = raw.toLowerCase().trim();
  const a = args.replace(/\s/g, "");
  const is = (...names: string[]) => names.some((n) => t === n || t.startsWith(`${n} `));
  if (is("serial", "serial4", "smallserial")) return { dataType: "INT", length: "", auto: true };
  if (is("bigserial", "serial8")) return { dataType: "BIGINT", length: "", auto: true };
  if (is("bigint", "int8")) return { dataType: "BIGINT", length: "", auto: false };
  if (t === "tinyint" && a === "1") return { dataType: "BOOLEAN", length: "", auto: false };
  if (is("int", "integer", "smallint", "tinyint", "mediumint", "int2", "int4")) return { dataType: "INT", length: "", auto: false };
  if (is("bool", "boolean", "bit")) return { dataType: "BOOLEAN", length: "", auto: false };
  if (is("decimal", "numeric", "number", "money", "smallmoney")) return { dataType: "DECIMAL", length: a, auto: false };
  if (is("float", "double", "real", "float4", "float8")) return { dataType: "FLOAT", length: "", auto: false };
  if (is("uuid", "uniqueidentifier")) return { dataType: "UUID", length: "", auto: false };
  if (is("json", "jsonb")) return { dataType: "JSON", length: "", auto: false };
  if (is("timestamp", "timestamptz", "datetime", "datetime2", "smalldatetime", "datetimeoffset", "time")) return { dataType: "TIMESTAMP", length: "", auto: false };
  if (is("date")) return { dataType: "DATE", length: "", auto: false };
  if (is("char", "nchar", "character")) return { dataType: t.includes("varying") ? "VARCHAR" : "CHAR", length: a || (t.includes("varying") ? "255" : "1"), auto: false };
  if (is("varchar", "nvarchar", "varchar2", "nvarchar2", "string", "character varying"))
    return a.toLowerCase() === "max" ? { dataType: "TEXT", length: "", auto: false } : { dataType: "VARCHAR", length: a || "255", auto: false };
  if (/text|clob|blob|bytea|binary/.test(t)) return { dataType: "TEXT", length: "", auto: false };
  return { dataType: "VARCHAR", length: "255", auto: false };
}

/* ───────────── Análisis del script ───────────── */
export function parseSql(sql: string): { tables: PTable[]; warnings: string[] } {
  const warnings: string[] = [];
  const tables: PTable[] = [];
  const find = (name: string) => tables.find((t) => t.name.toLowerCase() === name.toLowerCase());
  const statements = splitTop(stripComments(sql), ";", false);

  const setPk = (t: PTable, cols: string[]) => {
    t.primaryKey = cols;
    for (const c of t.columns) if (cols.some((x) => x.toLowerCase() === c.name.toLowerCase())) c.nullable = false;
  };
  const setUnique = (t: PTable, cols: string[]) => {
    if (cols.length !== 1) return;
    const c = t.columns.find((x) => x.name.toLowerCase() === cols[0].toLowerCase());
    if (c) c.unique = true;
  };

  const constraint = (t: PTable, raw: string) => {
    const s = raw.trim().replace(rx(`^CONSTRAINT\\s+${ID}\\s+`), "");
    let m = s.match(rx("^PRIMARY\\s+KEY\\s*(?:(?:NON)?CLUSTERED\\s*)?\\(([^)]*)\\)"));
    if (m) return setPk(t, colList(m[1]));
    m = s.match(rx(`^UNIQUE\\s*(?:(?:KEY|INDEX)\\s+)?(?:(?:NON)?CLUSTERED\\s*)?(?:${ID}\\s*)?\\(([^)]*)\\)`));
    if (m) return setUnique(t, colList(m[1]));
    m = s.match(rx(`^FOREIGN\\s+KEY\\s*(?:${ID}\\s*)?\\(([^)]*)\\)\\s*REFERENCES\\s+(${QUALIFIED})\\s*(?:\\(([^)]*)\\))?`));
    if (m) t.foreignKeys.push({ columns: colList(m[1]), refTable: lastIdent(m[2]), refColumns: m[3] ? colList(m[3]) : [] });
  };

  const column = (t: PTable, item: string) => {
    const m = item.match(rx(`^(${ID})\\s*([\\s\\S]*)$`));
    if (!m) return;
    const name = unquote(m[1]);
    const rest = m[2];
    const ty = rest.match(rx("^([\\p{L}_][\\p{L}\\p{N}_]*(?:\\s+(?:varying|precision|unsigned|signed))*)\\s*(?:\\(([^)]*)\\))?"));
    const tail = ty ? rest.slice(ty[0].length) : rest;
    const mapped = mapType(ty?.[1] ?? "", ty?.[2] ?? "");
    const def = tail.match(rx("\\bDEFAULT\\s+('(?:[^']|'')*'|\\([^)]*\\)|[^\\s,]+(?:\\([^)]*\\))?)"));
    const col: PCol = {
      name, dataType: mapped.dataType, length: mapped.length,
      nullable: !/\bNOT\s+NULL\b/i.test(tail),
      unique: /\bUNIQUE\b/i.test(tail),
      autoIncrement: mapped.auto || /\b(AUTO_INCREMENT|AUTOINCREMENT|IDENTITY)\b|\bGENERATED\b[\s\S]*\bAS\s+IDENTITY\b/i.test(tail),
      defaultValue: def?.[1],
    };
    t.columns.push(col);
    if (/\bPRIMARY\s+KEY\b/i.test(tail)) setPk(t, [name]);
    const ref = tail.match(rx(`\\bREFERENCES\\s+(${QUALIFIED})\\s*(?:\\(([^)]*)\\))?`));
    if (ref) t.foreignKeys.push({ columns: [name], refTable: lastIdent(ref[1]), refColumns: ref[2] ? colList(ref[2]) : [] });
  };

  // 1.ª pasada: CREATE TABLE
  for (const st of statements) {
    const m = st.match(rx(`^CREATE\\s+(?:(?:(?:GLOBAL\\s+|LOCAL\\s+)?(?:TEMP|TEMPORARY)|UNLOGGED)\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(${QUALIFIED})\\s*\\(([\\s\\S]*)\\)[^)]*$`));
    if (!m) continue;
    const t: PTable = { name: lastIdent(m[1]), columns: [], primaryKey: [], foreignKeys: [] };
    for (const item of splitTop(m[2], ",")) {
      if (/^(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY)\b/i.test(item)) constraint(t, item);
      else if (!/^(CHECK|KEY|INDEX|FULLTEXT|SPATIAL|EXCLUDE|LIKE|PERIOD)\b/i.test(item)) column(t, item);
    }
    if (!find(t.name)) tables.push(t);
  }
  // 2.ª pasada: ALTER TABLE e índices únicos
  for (const st of statements) {
    const alter = st.match(rx(`^ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:IF\\s+EXISTS\\s+)?(${QUALIFIED})\\s+([\\s\\S]+)$`));
    if (alter) {
      const t = find(lastIdent(alter[1]));
      if (!t) continue;
      for (const action of splitTop(alter[2], ",")) {
        const add = action.match(rx("^(?:WITH\\s+(?:NO)?CHECK\\s+)?ADD\\s+([\\s\\S]+)$"));
        if (add) constraint(t, add[1]);
      }
      continue;
    }
    const idx = st.match(rx(`^CREATE\\s+UNIQUE\\s+(?:(?:NON)?CLUSTERED\\s+)?INDEX\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${ID}\\s+ON\\s+(${QUALIFIED})\\s*\\(([^)]*)\\)`));
    if (idx) { const t = find(lastIdent(idx[1])); if (t) setUnique(t, colList(idx[2])); }
  }

  // Resolver claves foráneas: columnas referenciadas por omisión y tablas inexistentes
  for (const t of tables) {
    t.foreignKeys = t.foreignKeys.filter((f) => {
      const ref = find(f.refTable);
      if (!ref) { warnings.push(`La clave foránea de "${t.name}" apunta a "${f.refTable}", que no está en el script: se omitió.`); return false; }
      if (!f.refColumns.length) f.refColumns = ref.primaryKey;
      return true;
    });
    if (!t.primaryKey.length) warnings.push(`La tabla "${t.name}" no tiene clave primaria: agrega un atributo clave en el diagrama.`);
  }
  return { tables, warnings };
}

/* ───────────── Conversión a notación Chen ───────────── */
export interface ImportResult {
  diagram: ERDiagram;
  warnings: string[];
  stats: { entities: number; relationships: number };
}

export function sqlToDiagram(sql: string, name = "Importado"): ImportResult {
  const { tables, warnings } = parseSql(sql);
  if (!tables.length) throw new Error("No se encontró ningún CREATE TABLE en el script.");

  const k = (s: string) => s.toLowerCase();
  const byName = new Map(tables.map((t) => [k(t.name), t]));
  const fkSet = (t: PTable) => new Set(t.foreignKeys.flatMap((f) => f.columns.map(k)));
  const pkSet = (t: PTable) => new Set(t.primaryKey.map(k));
  /** Tabla intermedia: su clave primaria está formada únicamente por claves foráneas (relación N:M). */
  const isJunction = (t: PTable) => {
    const fk = fkSet(t), pk = pkSet(t);
    return t.foreignKeys.length >= 2 && pk.size > 0 && [...pk].every((c) => fk.has(c)) && [...fk].every((c) => pk.has(c));
  };
  /** Entidad débil: parte de su clave es foránea y parte propia. */
  const isWeak = (t: PTable) => {
    const fk = fkSet(t), pk = pkSet(t);
    return !isJunction(t) && [...pk].some((c) => fk.has(c)) && [...pk].some((c) => !fk.has(c));
  };
  const entities = tables.filter((t) => !isJunction(t));
  const junctions = tables.filter(isJunction);
  const attrCols = (t: PTable) => t.columns.filter((c) => !fkSet(t).has(k(c.name)) || (!isWeak(t) && !isJunction(t) && pkSet(t).has(k(c.name))));
  const kindOf = (t: PTable, c: PCol): AttributeKind =>
    !pkSet(t).has(k(c.name)) || isJunction(t) ? "simple" : isWeak(t) ? "partialKey" : "key";

  /* Orden de colocación: recorrido en anchura para que las tablas relacionadas queden cerca */
  const adj = new Map<string, Set<string>>(entities.map((e) => [k(e.name), new Set<string>()]));
  const link = (a: string, b: string) => { if (a !== b && adj.has(a) && adj.has(b)) { adj.get(a)!.add(b); adj.get(b)!.add(a); } };
  for (const t of entities) for (const f of t.foreignKeys) link(k(t.name), k(f.refTable));
  for (const j of junctions) {
    const refs = j.foreignKeys.map((f) => k(f.refTable));
    for (let a = 0; a < refs.length; a++) for (let b = a + 1; b < refs.length; b++) link(refs[a], refs[b]);
  }
  const degree = (t: PTable) => adj.get(k(t.name))!.size;
  const order: PTable[] = [];
  const seen = new Set<string>();
  for (const start of [...entities].sort((a, b) => degree(b) - degree(a))) {
    if (seen.has(k(start.name))) continue;
    seen.add(k(start.name));
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift()!;
      order.push(cur);
      for (const nb of [...adj.get(k(cur.name))!].map((n) => byName.get(n)!).sort((a, b) => degree(b) - degree(a)))
        if (!seen.has(k(nb.name))) { seen.add(k(nb.name)); queue.push(nb); }
    }
  }

  /* Relaciones previstas (los nombres se necesitan antes para dimensionar la rejilla) */
  const usedNames = new Set<string>();
  const relName = (wanted: string) => {
    let n = wanted;
    for (let i = 2; usedNames.has(k(n)); i++) n = `${wanted}_${i}`;
    usedNames.add(k(n));
    return n;
  };
  interface RelDef { name: string; table: PTable; fk?: PFk; identifying: boolean }
  const defs: RelDef[] = [];
  for (const t of entities)
    for (const f of t.foreignKeys)
      defs.push({ name: relName(`${byName.get(k(f.refTable))!.name}_${t.name}`), table: t, fk: f, identifying: isWeak(t) && f.columns.every((c) => pkSet(t).has(k(c))) });
  for (const j of junctions) defs.push({ name: relName(j.name), table: j, identifying: false });

  /* Rejilla: cada tabla se coloca en la celda libre más cercana a las que ya tiene colocadas como vecinas */
  const ring = (n: number) => ({ rx: 110 + 17 * n, ry: 80 + 10 * n });
  const counts = new Map(entities.map((t) => [k(t.name), attrCols(t).length]));
  const rings = [...counts.values()].map(ring);
  const maxRelW = Math.min(380, Math.max(160, ...defs.map((d) => nodeSize("relationship", d.name).width)));
  const cellW = 2 * Math.max(...rings.map((r) => r.rx)) + maxRelW + 80;
  const cellH = 2 * Math.max(...rings.map((r) => r.ry)) + 170;

  const cells = new Map<string, { gx: number; gy: number }>();
  const taken = new Set<string>();
  for (const t of order) {
    const near = [...adj.get(k(t.name))!].filter((n) => cells.has(n)).map((n) => cells.get(n)!);
    let best = { gx: 0, gy: 0 };
    if (cells.size) {
      const all = [...cells.values()];
      const xs = all.map((c) => c.gx), ys = all.map((c) => c.gy);
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
      let bestCost = Infinity;
      for (let gx = Math.min(...xs) - 1; gx <= Math.max(...xs) + 1; gx++)
        for (let gy = Math.min(...ys) - 1; gy <= Math.max(...ys) + 1; gy++) {
          if (taken.has(`${gx},${gy}`)) continue;
          const cost = near.reduce((s, c) => s + Math.hypot(c.gx - gx, c.gy - gy), 0) * 10 + Math.hypot(gx - cx, (gy - cy) * 1.4);
          if (cost < bestCost) { bestCost = cost; best = { gx, gy }; }
        }
    }
    cells.set(k(t.name), best);
    taken.add(`${best.gx},${best.gy}`);
  }
  const minGx = Math.min(...[...cells.values()].map((c) => c.gx)), minGy = Math.min(...[...cells.values()].map((c) => c.gy));

  const nodes: ERNode[] = [];
  const edges: ERLink[] = [];
  const place = (type: ERNodeType, c: { x: number; y: number }, data: Partial<ERNode["data"]> & { name: string }) => {
    const s = nodeSize(type, data.name);
    const node = createNode(type, { x: Math.round(c.x - s.width / 2), y: Math.round(c.y - s.height / 2) }, data);
    nodes.push(node);
    return node;
  };
  const attributes = (owner: ERNode, c: { x: number; y: number }, t: PTable, r: { rx: number; ry: number }) => {
    const list = attrCols(t).map((col) => ({ col, kind: kindOf(t, col) }))
      .sort((a, b) => Number(b.kind !== "simple") - Number(a.kind !== "simple"));
    list.forEach(({ col, kind }, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / list.length;
      const a = place("attribute", { x: c.x + r.rx * Math.cos(ang), y: c.y + r.ry * Math.sin(ang) }, {
        name: col.name, attrKind: kind, dataType: col.dataType, length: col.length,
        nullable: col.nullable, unique: col.unique && kind === "simple", autoIncrement: col.autoIncrement && kind === "key", defaultValue: col.defaultValue,
      });
      edges.push(createLink(owner.id, a.id));
    });
  };

  const entityNode = new Map<string, ERNode>();
  const centers = new Map<string, { x: number; y: number }>();
  for (const t of order) {
    const cell = cells.get(k(t.name))!;
    const c = { x: (cell.gx - minGx) * cellW + cellW / 2, y: (cell.gy - minGy) * cellH + cellH / 2 };
    centers.set(k(t.name), c);
    const node = place("entity", c, { name: t.name, weak: isWeak(t) });
    entityNode.set(k(t.name), node);
    attributes(node, c, t, ring(counts.get(k(t.name))!));
  }

  /* Relaciones: se buscan huecos libres para que ninguna tape a otra figura */
  type Pt = { x: number; y: number };
  const isFree = (c: Pt, w: number, h: number) =>
    !nodes.some((n) => c.x - w / 2 - 20 < n.position.x + n.width! && c.x + w / 2 + 20 > n.position.x && c.y - h / 2 - 20 < n.position.y + n.height! && c.y + h / 2 + 20 > n.position.y);
  const spot = (cands: Pt[], name: string) => {
    const s = nodeSize("relationship", name);
    return cands.find((c) => isFree(c, s.width, s.height)) ?? cands[0];
  };
  const between = (a: Pt, b: Pt): Pt[] => {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    return [0, 90, -90, 180, -180, 270, -270].flatMap((off) =>
      [0.5, 0.4, 0.6, 0.3, 0.7].map((t) => ({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off })));
  };
  const around = (a: Pt, rx: number, ry: number): Pt[] =>
    [0, 90, 180].flatMap((extra) => [
      { x: a.x + rx + 170 + extra, y: a.y }, { x: a.x - rx - 170 - extra, y: a.y },
      { x: a.x, y: a.y + ry + 110 + extra }, { x: a.x, y: a.y - ry - 110 - extra },
    ]);

  for (const d of defs) {
    if (d.fk) {
      const t = d.table, f = d.fk;
      const ref = byName.get(k(f.refTable))!;
      const cols = f.columns.map(k);
      const cs = t.columns.filter((c) => cols.includes(k(c.name)));
      const weak = isWeak(t);
      const oneToOne = (cs.length === 1 && cs[0].unique) || (cols.length === pkSet(t).size && cols.every((c) => pkSet(t).has(c)) && !weak);
      const a = centers.get(k(t.name))!, b = centers.get(k(ref.name))!;
      const self = ref === t;
      const r = ring(counts.get(k(t.name))!);
      const c = spot(self ? around(a, r.rx, r.ry) : between(a, b), d.name);
      const rel = place("relationship", c, { name: d.name, identifying: d.identifying });
      // Si la columna no sigue el patrón "<tabla>_<clave>", se conserva como rol para que al exportar vuelva a salir igual
      let role: string | undefined;
      if (cols.length === 1 && f.refColumns.length === 1) {
        const pk = f.refColumns[0];
        if (k(cols[0]) !== k(`${ref.name}_${pk}`))
          role = cols[0].toLowerCase().endsWith(`_${pk.toLowerCase()}`) ? cols[0].slice(0, -(pk.length + 1)) : cols[0];
      }
      if (self && !role) role = "padre";
      edges.push(
        createLink(entityNode.get(k(t.name))!.id, rel.id, { cardinality: oneToOne ? "1" : "N", total: d.identifying || cs.every((x) => !x.nullable), role: self ? "hijo" : undefined }),
        createLink(entityNode.get(k(ref.name))!.id, rel.id, { cardinality: "1", role }),
      );
    } else {
      const j = d.table;
      const parts = j.foreignKeys.map((f) => byName.get(k(f.refTable))!);
      const pts = parts.map((p) => centers.get(k(p.name))!);
      const centroid = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
      const distinct = new Set(parts.map((p) => p.name));
      const r0 = ring(counts.get(k(parts[0].name))!);
      const cands = distinct.size === 1 ? around(pts[0], r0.rx, r0.ry)
        : parts.length === 2 ? between(pts[0], pts[1])
        : [0, 90, -90, 180, -180].flatMap((dy) => [0, 120, -120, 240, -240].map((dx) => ({ x: centroid.x + dx, y: centroid.y + dy })));
      const c = spot(cands, d.name);
      const rel = place("relationship", c, { name: d.name });
      parts.forEach((p, i) => edges.push(createLink(entityNode.get(k(p.name))!.id, rel.id, { cardinality: i === 0 ? "N" : "M" })));
      const own = attrCols(j);
      attributes(rel, c, { ...j, columns: own, foreignKeys: [], primaryKey: [] }, { rx: 90 + 14 * own.length, ry: 70 + 9 * own.length });
    }
  }

  return {
    diagram: { name, nodes, edges },
    warnings,
    stats: { entities: entities.length, relationships: nodes.filter((n) => n.type === "relationship").length },
  };
}
