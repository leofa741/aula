import { FRAGMENT_OPERATORS, MESSAGE_KINDS, PARTICIPANT_KINDS } from "../constants";
import { normalize } from "../model";
import type { Diagram, Fragment, Row, Participant } from "../types";

export const JSON_FORMAT = "sequence-diagram";
export const JSON_VERSION = 1;

/** JSON versionado: es el formato de guardado/carga de la plataforma. */
export function exportJson(d: Diagram): string {
  return JSON.stringify({ format: JSON_FORMAT, version: JSON_VERSION, diagram: d }, null, 2);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, what: string): string => {
  if (typeof v !== "string") throw new Error(`Campo inválido: ${what}`);
  return v;
};
const optStr = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/**
 * Lee y valida un JSON exportado. Lanza `Error` con un mensaje en español si el
 * archivo no es válido; nunca devuelve datos a medio validar.
 */
export function parseDiagram(text: string): Diagram {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  // Acepta tanto el envoltorio {format, version, diagram} como el diagrama a pelo.
  const src = isObj(raw) && isObj(raw.diagram) ? raw.diagram : raw;
  if (!isObj(src)) throw new Error("El JSON no contiene un diagrama.");
  if (isObj(raw) && typeof raw.version === "number" && raw.version > JSON_VERSION) {
    throw new Error(`Versión ${raw.version} no soportada (máxima: ${JSON_VERSION}).`);
  }

  const kinds = new Set(PARTICIPANT_KINDS.map((k) => k.kind));
  const msgKinds = new Set(MESSAGE_KINDS.map((k) => k.kind));
  const ops = new Set(FRAGMENT_OPERATORS.map((o) => o.operator));

  if (!Array.isArray(src.participants) || !Array.isArray(src.rows)) {
    throw new Error("Faltan «participants» o «rows».");
  }
  if (src.participants.length > 60 || src.rows.length > 2000) {
    throw new Error("El diagrama es demasiado grande.");
  }

  const ids = new Set<string>();
  const unique = (id: string) => {
    if (ids.has(id)) throw new Error(`Id duplicado: ${id}`);
    ids.add(id);
    return id;
  };

  const participants: Participant[] = src.participants.map((p, i) => {
    if (!isObj(p)) throw new Error(`Participante ${i + 1} inválido.`);
    const kind = str(p.kind, `participants[${i}].kind`);
    if (!kinds.has(kind as Participant["kind"])) throw new Error(`Tipo de participante desconocido: ${kind}`);
    return {
      id: unique(str(p.id, `participants[${i}].id`)),
      name: str(p.name, `participants[${i}].name`),
      kind: kind as Participant["kind"],
      classifier: optStr(p.classifier),
      color: typeof p.color === "string" && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : undefined,
    };
  });

  const rows: Row[] = src.rows.map((r, i) => {
    if (!isObj(r)) throw new Error(`Fila ${i + 1} inválida.`);
    if (r.type === "note") {
      return {
        type: "note",
        id: unique(str(r.id, `rows[${i}].id`)),
        text: str(r.text, `rows[${i}].text`),
        participantIds: Array.isArray(r.participantIds) ? r.participantIds.filter((x): x is string => typeof x === "string") : [],
      };
    }
    if (r.type !== "message") throw new Error(`Tipo de fila desconocido en la fila ${i + 1}.`);
    const kind = str(r.kind, `rows[${i}].kind`);
    if (!msgKinds.has(kind as never)) throw new Error(`Tipo de mensaje desconocido: ${kind}`);
    return {
      type: "message",
      id: unique(str(r.id, `rows[${i}].id`)),
      kind: kind as never,
      from: typeof r.from === "string" ? r.from : null,
      to: typeof r.to === "string" ? r.to : null,
      label: typeof r.label === "string" ? r.label : "",
      activate: typeof r.activate === "boolean" ? r.activate : undefined,
    };
  });

  const fragments: Fragment[] = (Array.isArray(src.fragments) ? src.fragments : []).map((f, i) => {
    if (!isObj(f)) throw new Error(`Fragmento ${i + 1} inválido.`);
    const operator = str(f.operator, `fragments[${i}].operator`);
    if (!ops.has(operator as never)) throw new Error(`Operador desconocido: ${operator}`);
    const operands = Array.isArray(f.operands) ? f.operands : [];
    return {
      id: unique(str(f.id, `fragments[${i}].id`)),
      operator: operator as never,
      startRowId: str(f.startRowId, `fragments[${i}].startRowId`),
      endRowId: str(f.endRowId, `fragments[${i}].endRowId`),
      coverIds: Array.isArray(f.coverIds) ? f.coverIds.filter((x): x is string => typeof x === "string") : undefined,
      operands: operands.map((o, j) => {
        if (!isObj(o)) throw new Error(`Operando ${j + 1} del fragmento ${i + 1} inválido.`);
        return {
          id: unique(str(o.id, `fragments[${i}].operands[${j}].id`)),
          guard: typeof o.guard === "string" ? o.guard : "",
          startRowId: str(o.startRowId, `fragments[${i}].operands[${j}].startRowId`),
        };
      }),
    };
  });

  const settings = isObj(src.settings) ? src.settings : {};
  return normalize({
    title: typeof src.title === "string" ? src.title : "Diagrama importado",
    participants,
    rows,
    fragments,
    settings: { showNumbers: settings.showNumbers !== false },
  });
}
