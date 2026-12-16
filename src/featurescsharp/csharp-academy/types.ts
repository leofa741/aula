export type Severity = 'error' | 'warning' | 'tip';

export interface Tok { t: 'id' | 'str' | 'num' | 'p'; v: string; line: number }
export interface CsParam { type: string; name: string }

/** Resumen de lo que ocurre dentro de un bloque de código (método, constructor, accesor). */
export interface Body {
  ids: Set<string>; calls: string[]; baseCalls: string[]; news: string[];
  ifs: number; elseIfs: number; loops: number; foreachs: number; throws: number; returns: number;
  statements: number; lines: number; hasSwitch: boolean; typeChecks: boolean;
  /** Nombres que reciben una asignación (x = …, x += …, x++) */
  assigned: Set<string>;
  ops: Set<string>;
  tokens: Tok[];
  /** true si es un cuerpo de expresión (=> expr) */
  expr?: boolean;
}

export interface CsMember {
  kind: 'field' | 'property' | 'method' | 'ctor';
  name: string;
  /** Tipo del campo/propiedad o tipo de retorno del método ('' en constructores) */
  type: string;
  mods: string[];
  params: CsParam[];
  line: number;
  endLine: number;
  /** Propiedades: qué accesores tiene y con qué visibilidad */
  get?: { mods: string[]; auto: boolean };
  set?: { mods: string[]; auto: boolean; init: boolean };
  body?: Body;
  hasBody: boolean;
  exprBody: boolean;
  hasInit?: boolean;
  /** Constructores: 'base' o 'this' si encadena a otro constructor */
  chain?: 'base' | 'this';
  /** Método escrito sin tipo de retorno y con nombre distinto al de la clase */
  missingType?: boolean;
}

export interface CsType {
  kind: 'class' | 'interface' | 'struct' | 'record' | 'enum';
  name: string; mods: string[]; bases: string[]; members: CsMember[]; line: number;
  nested: CsType[]; generic: boolean;
}

export interface SyntaxIssue { line: number; msg: string; id: string }
export interface CsModel { types: CsType[]; syntax: SyntaxIssue[]; empty: boolean }

export interface Issue { id: string; severity: Severity; line?: number; title: string; why: string; fix: string }
export interface Role { id: string; label: string; done: boolean }
export interface Report { issues: Issue[]; roles: Role[]; passed: boolean }

export interface CsChallenge {
  id: string; level: number; topic: string; title: string; story: string;
  /** Nombres que el enunciado pide (para mostrarlos como checklist de entrada) */
  mustHave: string[];
  learn: string[];
  theory: { title: string; text: string; example: string }[];
  starter: string; solution: string; solutionNotes: string[];
  hints: string[]; lesson: string;
}
