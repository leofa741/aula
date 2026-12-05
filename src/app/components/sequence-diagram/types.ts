/**
 * Modelo de dominio del diagrama de secuencia.
 *
 * Es independiente de React Flow: el editor deriva nodos/aristas a partir de
 * este modelo, y los exportadores (SVG, PNG, PlantUML, Mermaid, JSON) también.
 * Todo el modelo es inmutable y serializable a JSON.
 */

export type ParticipantKind =
  | "object"
  | "actor"
  | "boundary"
  | "control"
  | "entity"
  | "database"
  | "component";

export interface Participant {
  id: string;
  name: string;
  /** Clasificador UML opcional → se muestra como `nombre:Clasificador`. */
  classifier?: string;
  kind: ParticipantKind;
  /** Color de relleno de la cabecera (hex). */
  color?: string;
}

export type MessageKind =
  | "sync" // llamada síncrona   ──▶ (flecha rellena)
  | "async" // llamada asíncrona  ──▷ (flecha abierta)
  | "return" // retorno            ╌╌▷ (discontinua)
  | "create" // creación           ╌╌▷ hacia la cabecera del lifeline
  | "destroy" // destrucción        ──▶ ✕
  | "found" // mensaje encontrado ●──▶ (origen desconocido)
  | "lost"; // mensaje perdido    ──▶● (destino desconocido)

export interface MessageRow {
  type: "message";
  id: string;
  kind: MessageKind;
  /** `null` solo en mensajes `found`. */
  from: string | null;
  /** `null` solo en mensajes `lost`. */
  to: string | null;
  label: string;
  /**
   * Fuerza (true) o impide (false) abrir una barra de activación en el
   * destino. Por defecto solo los mensajes `sync` activan.
   */
  activate?: boolean;
}

export interface NoteRow {
  type: "note";
  id: string;
  text: string;
  /** Participantes sobre los que se coloca la nota (1 = sobre uno, 2+ = abarca). */
  participantIds: string[];
}

/** Una fila ocupa una posición en el eje del tiempo (de arriba a abajo). */
export type Row = MessageRow | NoteRow;

export type FragmentOperator =
  | "alt"
  | "opt"
  | "loop"
  | "par"
  | "break"
  | "critical"
  | "neg"
  | "assert"
  | "ignore"
  | "consider"
  | "seq"
  | "strict";

export interface FragmentOperand {
  id: string;
  /** Condición de guarda (se muestra entre corchetes). */
  guard: string;
  /** Fila donde empieza el operando. El primero siempre empieza en `startRowId`. */
  startRowId: string;
}

export interface Fragment {
  id: string;
  operator: FragmentOperator;
  startRowId: string;
  endRowId: string;
  operands: FragmentOperand[];
  /** Participantes que el marco debe cubrir además de los involucrados en sus filas. */
  coverIds?: string[];
}

export interface DiagramSettings {
  showNumbers: boolean;
}

export interface Diagram {
  title: string;
  participants: Participant[];
  rows: Row[];
  fragments: Fragment[];
  settings: DiagramSettings;
}

export type Selection =
  | { type: "none" }
  | { type: "participant"; id: string }
  | { type: "row"; id: string }
  | { type: "fragment"; id: string };

export interface Diagnostic {
  level: "warning" | "error";
  message: string;
  target?: Selection;
}
