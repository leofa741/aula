import { displayName } from "../utils";
import type { Diagram, FragmentOperator, MessageRow, ParticipantKind } from "../types";
import { buildTimeline } from "./timeline";

const KEYWORD: Record<ParticipantKind, string> = {
  object: "participant",
  actor: "actor",
  boundary: "boundary",
  control: "control",
  entity: "entity",
  database: "database",
  component: "participant",
};

/** Operadores con palabra clave propia en PlantUML; el resto se emite como `group`. */
const NATIVE: FragmentOperator[] = ["alt", "opt", "loop", "par", "break", "critical"];

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n");
const quote = (s: string) => `"${esc(s).replace(/"/g, "'")}"`;

/** Texto PlantUML listo para pegar en un `.puml` o en cualquier renderizador (plantuml.com, IDEs). */
export function exportPlantUml(d: Diagram): string {
  const alias = new Map(d.participants.map((p, i) => [p.id, `P${i + 1}`]));
  const A = (id: string | null) => alias.get(id ?? "") ?? "P?";
  const lines: string[] = ["@startuml"];

  if (d.title.trim()) lines.push(`title ${esc(d.title)}`);
  if (d.settings.showNumbers) lines.push("autonumber");

  // Declaración de participantes (los que se crean con un mensaje se declaran con `create`)
  const created = new Set(
    d.rows.flatMap((r) => (r.type === "message" && r.kind === "create" && r.to ? [r.to] : [])),
  );
  for (const p of d.participants) {
    if (created.has(p.id)) continue;
    const stereotype = p.kind === "component" ? " <<component>>" : "";
    lines.push(`${KEYWORD[p.kind]} ${quote(displayName(p))} as ${A(p.id)}${stereotype}`);
  }
  lines.push("");

  const arrow = (m: MessageRow): string => {
    const label = m.label.trim() ? ` : ${esc(m.label)}` : "";
    switch (m.kind) {
      case "async":
        return `${A(m.from)} ->> ${A(m.to)}${label}`;
      case "return":
        return `${A(m.from)} --> ${A(m.to)}${label}`;
      case "found":
        return `[-> ${A(m.to)}${label}`;
      case "lost":
        return `${A(m.from)} ->]${label}`;
      case "create":
        return `${A(m.from)} --> ${A(m.to)}${label}`;
      default:
        return `${A(m.from)} -> ${A(m.to)}${label}`;
    }
  };

  const open = (op: FragmentOperator, guard: string) => {
    const g = guard.trim();
    if (NATIVE.includes(op)) return g ? `${op} [${esc(g)}]` : op;
    return `group ${op}${g ? ` [${esc(g)}]` : ""}`;
  };

  const { steps, unclosed } = buildTimeline(d);
  let depth = 0;
  const pad = () => "  ".repeat(depth);

  for (const st of steps) {
    for (const f of st.open) {
      lines.push(pad() + open(f.operator, f.operands[0]?.guard ?? ""));
      depth++;
    }
    for (const dv of st.dividers) {
      depth--;
      const g = dv.operand.guard.trim();
      lines.push(pad() + `else${g && g.toLowerCase() !== "else" ? ` [${esc(g)}]` : ""}`);
      depth++;
    }

    const r = st.row;
    if (r.type === "note") {
      const ids = r.participantIds.map(A);
      const target = ids.length > 1 ? `${ids[0]}, ${ids[ids.length - 1]}` : ids[0];
      if (r.text.includes("\n")) {
        lines.push(pad() + `note over ${target}`);
        for (const l of r.text.split("\n")) lines.push(pad() + `  ${l}`);
        lines.push(pad() + "end note");
      } else lines.push(pad() + `note over ${target} : ${esc(r.text)}`);
    } else {
      if (r.kind === "create" && r.to) {
        const p = d.participants.find((q) => q.id === r.to)!;
        const stereotype = p.kind === "component" ? " <<component>>" : "";
        lines.push(pad() + `create ${KEYWORD[p.kind]} ${quote(displayName(p))} as ${A(p.id)}${stereotype}`);
      }
      lines.push(pad() + arrow(r));
      for (const a of st.activate) lines.push(pad() + `activate ${A(a.participantId)}`);
      for (const a of st.deactivate) lines.push(pad() + `deactivate ${A(a.participantId)}`);
      if (r.kind === "destroy" && r.to) lines.push(pad() + `destroy ${A(r.to)}`);
    }

    for (let i = 0; i < st.close.length; i++) {
      depth--;
      lines.push(pad() + "end");
    }
  }

  for (const a of unclosed) lines.push(`deactivate ${A(a.participantId)}`);
  lines.push("@enduml");
  return lines.join("\n") + "\n";
}
