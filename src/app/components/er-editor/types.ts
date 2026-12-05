import type { Edge, Node } from "@xyflow/react";

export type ERNodeType = "entity" | "attribute" | "relationship";
export type AttributeKind = "simple" | "key" | "partialKey" | "multivalued" | "derived";
export type DataType =
  | "INT" | "BIGINT" | "VARCHAR" | "CHAR" | "TEXT" | "BOOLEAN"
  | "DATE" | "TIMESTAMP" | "DECIMAL" | "FLOAT" | "UUID" | "JSON";
export type Cardinality = "1" | "N" | "M";
export type SqlDialect = "postgresql" | "mysql" | "sqlserver" | "sqlite";

export type ERNodeData = {
  name: string;
  description?: string;
  /** Entidad débil */
  weak?: boolean;
  /** Relación identificadora */
  identifying?: boolean;
  attrKind?: AttributeKind;
  dataType?: DataType;
  /** "100" para VARCHAR, "10,2" para DECIMAL */
  length?: string;
  nullable?: boolean;
  unique?: boolean;
  autoIncrement?: boolean;
  defaultValue?: string;
};

export type ERLinkData = {
  cardinality?: Cardinality;
  /** Participación total (línea doble) */
  total?: boolean;
  role?: string;
};

export type ERNode = Node<ERNodeData, ERNodeType>;
export type ERLink = Edge<ERLinkData>;

export interface ERDiagram {
  name: string;
  nodes: ERNode[];
  edges: ERLink[];
}
