/** Cardinalidad en el extremo de una relación (notación pata de gallo). */
export type ErCardinality = '1' | '0..1' | '1..*' | '0..*';

export const ER_TYPES = ['string', 'text', 'int', 'long', 'decimal', 'float', 'double', 'boolean', 'date', 'datetime', 'uuid', 'json'] as const;
export const ER_CARDINALITIES: ErCardinality[] = ['1', '0..1', '1..*', '0..*'];

export interface ErAttribute {
  id: string;
  name: string;
  type: string;
  pk: boolean;
  /** Atributo FK declarado a mano. Las claves foráneas de las relaciones se derivan solas. */
  fk: boolean;
  nullable: boolean;
  unique: boolean;
  doc: string;
}

export interface ErEntity {
  id: string;
  name: string;
  doc: string;
  attributes: ErAttribute[];
  position: { x: number; y: number };
}

export interface ErRelationship {
  id: string;
  /** Cardinalidad dibujada en el extremo `from` (cuántas `from` por cada `to`). */
  from: string;
  to: string;
  fromCard: ErCardinality;
  toCard: ErCardinality;
  label: string;
  /** Relación identificadora: la clave del padre forma parte de la clave del hijo. */
  identifying: boolean;
}

export interface ErDiagram {
  entities: ErEntity[];
  relationships: ErRelationship[];
}
