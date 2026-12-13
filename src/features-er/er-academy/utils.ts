import type { ErAttribute, ErDiagram, ErEntity, ErRelationship } from '../../features/case-studio/er/types';

let counter = 1;
const uid = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${(counter++).toString(36)}`;

export function createErAttribute(opts: Partial<ErAttribute> = {}): ErAttribute {
  return {
    id: uid('attr'),
    name: opts.name ?? 'campo',
    type: opts.type ?? 'string',
    pk: opts.pk ?? false,
    fk: opts.fk ?? false,
    nullable: opts.nullable ?? false,
    unique: opts.unique ?? false,
    doc: opts.doc ?? '',
  };
}

export function createErEntity(name = 'Entidad', position = { x: 40, y: 40 }): ErEntity {
  return {
    id: uid('ent'),
    name,
    doc: '',
    attributes: [],
    position,
  };
}

export function createErRelationship(
  from: string,
  to: string,
  opts: Partial<ErRelationship> = {}
): ErRelationship {
  return {
    id: uid('rel'),
    from,
    to,
    fromCard: opts.fromCard ?? '1',
    toCard: opts.toCard ?? '0..*',
    label: opts.label ?? 'relaciona',
    identifying: opts.identifying ?? false,
  };
}

export function emptyEr(): ErDiagram {
  return { entities: [], relationships: [] };
}

export function cloneEr(er: ErDiagram): ErDiagram {
  return JSON.parse(JSON.stringify(er));
}