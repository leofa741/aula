import { uid } from '../../use-case-editor/model/factory';
import { stripAccents } from '../model/naming';
import type { ErAttribute, ErCardinality, ErDiagram, ErEntity, ErRelationship } from './types';
import { ER_CARDINALITIES } from './types';

export const emptyEr = (): ErDiagram => ({ entities: [], relationships: [] });

export const createErAttribute = (patch: Partial<ErAttribute> = {}): ErAttribute => ({
  id: uid('eat'), name: 'campo', type: 'string', pk: false, fk: false, nullable: false, unique: false, doc: '', ...patch,
});

export const createErEntity = (name = 'Entidad', position = { x: 40, y: 40 }): ErEntity => ({
  id: uid('ent'), name, doc: '', position,
  attributes: [createErAttribute({ name: 'id', type: 'uuid', pk: true })],
});

export const createErRelationship = (from: string, to: string, patch: Partial<ErRelationship> = {}): ErRelationship => ({
  id: uid('erl'), from, to, fromCard: '1', toCard: '0..*', label: '', identifying: false, ...patch,
});

/** snake_case sin acentos: «Línea de pedido» → linea_de_pedido */
export const snake = (s: string) =>
  stripAccents(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase() || 'x';

export const isMany = (c: ErCardinality) => c === '0..*' || c === '1..*';
export const isMandatory = (c: ErCardinality) => c === '1' || c === '1..*';

const pkOf = (e: ErEntity) => e.attributes.find((a) => a.pk) ?? e.attributes[0];

const approx = (e: ErEntity) => ({ w: 260, h: 38 + Math.max(e.attributes.length, 2) * 20 });

/** Busca un lugar sin solapamientos cerca de la posición deseada (en abanico alrededor del punto medio). */
function freeSpot(others: ErEntity[], e: ErEntity): { x: number; y: number } {
  const me = approx(e);
  const hit = (x: number, y: number) => others.some((o) => {
    const a = approx(o);
    return x < o.position.x + a.w + 30 && x + me.w + 30 > o.position.x && y < o.position.y + a.h + 30 && y + me.h + 30 > o.position.y;
  });
  const { x: bx, y: by } = e.position;
  for (let ring = 0; ring < 12; ring++) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = bx + dx * ring * 150;
      const y = by + dy * ring * 110;
      if (!hit(x, y)) return { x, y };
    }
  }
  return { x: bx, y: by + 400 };
}

export interface ResolvedEr {
  /** Entidades originales + tablas intermedias de las relaciones N:M, con las claves foráneas añadidas */
  entities: ErEntity[];
  /** Relaciones ya resueltas (las N:M se parten en dos 1:N contra la tabla intermedia) */
  relationships: ErRelationship[];
  /** FK derivadas: tabla hija → columnas */
  foreignKeys: { child: string; column: string; parent: string; parentColumn: string; nullable: boolean; identifying: boolean }[];
  junctions: string[];
}

/** Calcula claves foráneas y tablas intermedias a partir de las relaciones (sin modificar el original). */
export function resolveEr(er: ErDiagram): ResolvedEr {
  const entities: ErEntity[] = er.entities.map((e) => ({ ...e, attributes: [...e.attributes] }));
  const byId = new Map(entities.map((e) => [e.id, e]));
  const relationships: ErRelationship[] = [];
  const foreignKeys: ResolvedEr['foreignKeys'] = [];
  const junctions: string[] = [];
  const used = (e: ErEntity, col: string) => e.attributes.some((a) => a.name === col);

  const addFk = (child: ErEntity, parent: ErEntity, nullable: boolean, identifying: boolean) => {
    const parentPk = pkOf(parent);
    if (!parentPk) return;
    let col = `${snake(parent.name)}_${snake(parentPk.name)}`;
    if (used(child, col)) {
      // ya existe (declarada a mano o por otra relación): no se duplica
      if (child.attributes.find((a) => a.name === col)?.fk) return;
      let n = 2;
      while (used(child, `${col}_${n}`)) n++;
      col = `${col}_${n}`;
    }
    child.attributes.push({
      id: uid('eat'), name: col, type: parentPk.type, pk: identifying, fk: true, nullable: !identifying && nullable, unique: false, doc: `FK → ${parent.name}.${parentPk.name}`,
    });
    foreignKeys.push({ child: child.id, column: col, parent: parent.id, parentColumn: parentPk.name, nullable: !identifying && nullable, identifying });
  };

  for (const r of er.relationships) {
    const a = byId.get(r.from);
    const b = byId.get(r.to);
    if (!a || !b) continue;
    const aMany = isMany(r.fromCard);
    const bMany = isMany(r.toCard);
    if (aMany && bMany) {
      const j: ErEntity = {
        id: `junction_${r.id}`, name: `${a.name}${b.name}`, doc: `Tabla intermedia de la relación N:M entre ${a.name} y ${b.name}.`,
        attributes: [], position: { x: (a.position.x + b.position.x) / 2, y: (a.position.y + b.position.y) / 2 + 40 },
      };
      addFk(j, a, false, true);
      addFk(j, b, false, true);
      j.position = freeSpot(entities, j);
      entities.push(j);
      junctions.push(j.id);
      relationships.push(
        { ...r, id: `${r.id}_a`, from: a.id, to: j.id, fromCard: '1', toCard: '0..*', identifying: true },
        { ...r, id: `${r.id}_b`, from: b.id, to: j.id, fromCard: '1', toCard: '0..*', identifying: true },
      );
      continue;
    }
    relationships.push(r);
    // El lado «muchos» es el hijo (lleva la FK). En 1:1 la lleva `to`. El padre es mandatorio si su extremo es obligatorio.
    const [child, parent, parentCard] = bMany || (!aMany && !bMany) ? [b, a, r.fromCard] : [a, b, r.toCard];
    addFk(child, parent, !isMandatory(parentCard), r.identifying);
  }
  return { entities, relationships, foreignKeys, junctions };
}

/** Coloca las entidades en una cuadrícula si todas están en el mismo punto. */
export function autoLayoutEr(er: ErDiagram): ErDiagram {
  const n = er.entities.length;
  if (!n) return er;
  const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.2)));
  // Ordena por conectividad para que las entidades relacionadas queden juntas
  const degree = new Map(er.entities.map((e) => [e.id, 0]));
  er.relationships.forEach((r) => { degree.set(r.from, (degree.get(r.from) ?? 0) + 1); degree.set(r.to, (degree.get(r.to) ?? 0) + 1); });
  const order = [...er.entities].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0));
  const seen = new Set<string>();
  const queue: ErEntity[] = [];
  for (const start of order) {
    if (seen.has(start.id)) continue;
    const q = [start];
    seen.add(start.id);
    while (q.length) {
      const cur = q.shift()!;
      queue.push(cur);
      for (const r of er.relationships) {
        const other = r.from === cur.id ? r.to : r.to === cur.id ? r.from : null;
        const e = other && er.entities.find((x) => x.id === other);
        if (e && !seen.has(e.id)) { seen.add(e.id); q.push(e); }
      }
    }
  }
  const pos = new Map<string, { x: number; y: number }>();
  const rowH = new Map<number, number>();
  queue.forEach((e, i) => rowH.set(Math.floor(i / cols), Math.max(rowH.get(Math.floor(i / cols)) ?? 0, 56 + e.attributes.length * 20 + 40)));
  queue.forEach((e, i) => {
    const row = Math.floor(i / cols);
    let y = 40;
    for (let r = 0; r < row; r++) y += (rowH.get(r) ?? 0) + 60;
    pos.set(e.id, { x: 40 + (i % cols) * 320, y });
  });
  return { ...er, entities: er.entities.map((e) => ({ ...e, position: pos.get(e.id) ?? e.position })) };
}

export const needsLayout = (er: ErDiagram) =>
  er.entities.length > 1 && er.entities.every((e) => e.position.x === er.entities[0].position.x && e.position.y === er.entities[0].position.y);

export function normalizeEr(raw: any): ErDiagram {
  const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
  const arr = (v: unknown, max = 500): any[] => (Array.isArray(v) ? v.slice(0, max) : []);
  const s = (v: unknown, d = '', max = 2000) => (typeof v === 'string' ? v.slice(0, max) : d);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const src = isObj(raw) ? raw : {};
  const ids = new Set<string>();
  const uniq = (v: unknown, prefix: string) => {
    let id = typeof v === 'string' && v && !ids.has(v) ? v.slice(0, 80) : uid(prefix);
    while (ids.has(id)) id = uid(prefix);
    ids.add(id);
    return id;
  };
  const entities: ErEntity[] = arr(src.entities).filter(isObj).map((e) => ({
    id: uniq(e.id, 'ent'), name: s(e.name, 'Entidad', 120) || 'Entidad', doc: s(e.doc),
    position: { x: num(e.position?.x), y: num(e.position?.y) },
    attributes: arr(e.attributes, 200).filter(isObj).map((a) => ({
      id: uniq(a.id, 'eat'), name: s(a.name, 'campo', 120) || 'campo', type: s(a.type, 'string', 60) || 'string',
      pk: !!a.pk, fk: !!a.fk, nullable: !!a.nullable, unique: !!a.unique, doc: s(a.doc),
    })),
  }));
  const eids = new Set(entities.map((e) => e.id));
  const card = (v: unknown, d: ErCardinality): ErCardinality => (ER_CARDINALITIES as string[]).includes(v as string) ? (v as ErCardinality) : d;
  const relationships: ErRelationship[] = arr(src.relationships).filter(isObj)
    .filter((r) => eids.has(r.from) && eids.has(r.to) && r.from !== r.to)
    .map((r) => ({ id: uniq(r.id, 'erl'), from: r.from, to: r.to, fromCard: card(r.fromCard, '1'), toCard: card(r.toCard, '0..*'), label: s(r.label, '', 120), identifying: !!r.identifying }));
  return { entities, relationships };
}
