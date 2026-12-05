import type {
  FragmentOperator,
  MessageKind,
  ParticipantKind,
} from "./types";

/* ───────────── Geometría (en píxeles de diagrama) ───────────── */
export const COL_W = 240; // distancia entre lifelines
export const MARGIN_X = 120; // x del primer lifeline
export const HEAD_W = 120; // ancho de la cabecera
export const HEAD_H = 64; // alto de la cabecera
export const TOP_PAD = 28; // espacio entre cabecera y primera fila
export const BOTTOM_PAD = 48;
export const ROW_MSG = 56;
export const ROW_SELF = 68;
export const ROW_CREATE = 76;
export const NOTE_W = 170;
export const NOTE_GAP = 18;
export const FRAG_TOP = 26; // espacio que consume la pestaña de cada fragmento
export const FRAG_BOTTOM = 14;
export const DIV_GAP = 28; // espacio que consume cada divisor de operando
export const ACT_W = 10;
export const ACT_STEP = 6; // desplazamiento de activaciones anidadas
export const LOST_LEN = 80;
export const CHAR_W = 6.6; // ancho medio de carácter a 12px (para truncar/envolver)

/* ───────────── Colores del papel del diagrama (fijos: igual que Enterprise Architect) ───────────── */
export const INK = "#1f2937";
export const INK_SOFT = "#6b7280";
export const PAPER = "#ffffff";
export const ACCENT = "#2563eb";
export const ACT_FILL = "#e8eefc";
export const NOTE_FILL = "#fff7c2";
export const NOTE_STROKE = "#b59b2f";
export const FRAG_TAB_FILL = "#eef0f4";
export const FONT =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

export const HEADER_COLORS = [
  "#ffffff",
  "#dbeafe",
  "#dcfce7",
  "#fef9c3",
  "#fee2e2",
  "#ede9fe",
];

/* ───────────── Metadatos para UI y exportadores ───────────── */
export const PARTICIPANT_KINDS: {
  kind: ParticipantKind;
  label: string;
  base: string;
}[] = [
  { kind: "object", label: "Objeto", base: "Objeto" },
  { kind: "actor", label: "Actor", base: "Actor" },
  { kind: "boundary", label: "Frontera (UI)", base: "Frontera" },
  { kind: "control", label: "Control", base: "Control" },
  { kind: "entity", label: "Entidad", base: "Entidad" },
  { kind: "database", label: "Base de datos", base: "BaseDatos" },
  { kind: "component", label: "Componente", base: "Componente" },
];

export const MESSAGE_KINDS: {
  kind: MessageKind;
  label: string;
  hint: string;
  defaultLabel: string;
}[] = [
  { kind: "sync", label: "Síncrono", hint: "Llamada que espera respuesta", defaultLabel: "operacion()" },
  { kind: "async", label: "Asíncrono", hint: "Llamada sin espera (evento, cola)", defaultLabel: "evento()" },
  { kind: "return", label: "Retorno", hint: "Respuesta a una llamada", defaultLabel: "resultado" },
  { kind: "create", label: "Crear", hint: "Instancia un participante nuevo", defaultLabel: "«create»" },
  { kind: "destroy", label: "Destruir", hint: "Finaliza la vida del destino", defaultLabel: "«destroy»" },
  { kind: "found", label: "Encontrado", hint: "Origen desconocido", defaultLabel: "mensaje()" },
  { kind: "lost", label: "Perdido", hint: "Destino desconocido", defaultLabel: "mensaje()" },
];

export const FRAGMENT_OPERATORS: {
  operator: FragmentOperator;
  label: string;
  hint: string;
  multi: boolean; // admite varios operandos
  defaultGuard: string;
}[] = [
  { operator: "alt", label: "alt", hint: "Alternativas (if / else)", multi: true, defaultGuard: "condición" },
  { operator: "opt", label: "opt", hint: "Opcional (if)", multi: false, defaultGuard: "condición" },
  { operator: "loop", label: "loop", hint: "Bucle", multi: false, defaultGuard: "mientras condición" },
  { operator: "par", label: "par", hint: "Ejecución en paralelo", multi: true, defaultGuard: "" },
  { operator: "break", label: "break", hint: "Interrumpe el flujo", multi: false, defaultGuard: "condición" },
  { operator: "critical", label: "critical", hint: "Región crítica", multi: false, defaultGuard: "" },
  { operator: "neg", label: "neg", hint: "Secuencia inválida", multi: false, defaultGuard: "" },
  { operator: "assert", label: "assert", hint: "Aserción", multi: false, defaultGuard: "" },
  { operator: "ignore", label: "ignore", hint: "Mensajes ignorados", multi: false, defaultGuard: "" },
  { operator: "consider", label: "consider", hint: "Mensajes considerados", multi: false, defaultGuard: "" },
  { operator: "seq", label: "seq", hint: "Orden débil", multi: false, defaultGuard: "" },
  { operator: "strict", label: "strict", hint: "Orden estricto", multi: false, defaultGuard: "" },
];

export const operatorMeta = (op: FragmentOperator) =>
  FRAGMENT_OPERATORS.find((o) => o.operator === op)!;

export const messageMeta = (k: MessageKind) =>
  MESSAGE_KINDS.find((m) => m.kind === k)!;
