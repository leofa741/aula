import { displayName } from "../utils";
import type { Diagram, FragmentOperator, MessageRow } from "../types";
import { buildTimeline } from "./timeline";

/** Mermaid solo conoce estos operadores; el resto se emite como `opt «operador»`. */
const NATIVE: FragmentOperator[] = ["alt", "opt", "loop", "par", "critical", "break"];
const DIVIDER: Partial<Record<FragmentOperator, string>> = { alt: "else", par: "and", critical: "option" };

/**
 * Mermaid trata `;` y `#` como caracteres especiales; los codificamos como
 * entidades. Los saltos de línea pasan a `<br/>`.
 */
const esc = (s: string) =>
  s.replace(/[#;]/g, (c) => (c === "#" ? "#35;" : "#59;")).replace(/\r?\n/g, "<br/>");

/** "else" es el guardado por defecto de alt: la palabra clave ya lo expresa. */
const guardText = (g: string) => (g.trim().toLowerCase() === "else" ? "" : esc(g.trim()));

/**
 * Notas de compatibilidad:
 * - Los tipos boundary/control/entity/database/component se emiten como `participant`
 *   con el estereotipo «tipo» en el nombre (compatible con cualquier versión de Mermaid).
 * - Mensajes `found`/`lost` no existen en Mermaid: se emiten hacia el propio participante
 *   con el sufijo "(found)" / "(lost)".
 * - `create`/`destroy` requieren Mermaid ≥ 10.3.
 */
export function exportMermaid(d: Diagram): string {
  const alias = new Map(d.participants.map((p, i) => [p.id, `P${i + 1}`]));
  const A = (id: string | null) => alias.get(id ?? "") ?? "P_";
  const lines: string[] = ["sequenceDiagram"];
  if (d.settings.showNumbers) lines.push("  autonumber");

  const created = new Set(
    d.rows.flatMap((r) => (r.type === "message" && r.kind === "create" && r.to ? [r.to] : [])),
  );

  const decl = (id: string) => {
    const p = d.participants.find((q) => q.id === id)!;
    const name = esc(displayName(p));
    if (p.kind === "actor") return `actor ${A(id)} as ${name}`;
    const stereo = p.kind === "object" ? "" : `«${p.kind}»<br/>`;
    return `participant ${A(id)} as ${stereo}${name}`;
  };

  for (const p of d.participants) if (!created.has(p.id)) lines.push(`  ${decl(p.id)}`);

  const arrow = (m: MessageRow): string => {
    const label = esc(m.label.trim());
    const text = label ? `: ${label}` : ": ";
    switch (m.kind) {
      case "async":
        return `${A(m.from)}-)${A(m.to)}${text}`;
      case "return":
        return `${A(m.from)}-->>${A(m.to)}${text}`;
      case "destroy":
        return `${A(m.from)}-x${A(m.to)}${text}`;
      case "found":
        return `${A(m.to)}->>${A(m.to)}: ${label} (found)`;
      case "lost":
        return `${A(m.from)}->>${A(m.from)}: ${label} (lost)`;
      case "create":
        return `${A(m.from)}->>${A(m.to)}${text}`;
      default:
        return `${A(m.from)}->>${A(m.to)}${text}`;
    }
  };

  const { steps, unclosed } = buildTimeline(d);
  let depth = 1;
  const pad = () => "  ".repeat(depth);

  for (const st of steps) {
    for (const f of st.open) {
      const g = guardText(f.operands[0]?.guard ?? "");
      if (NATIVE.includes(f.operator)) lines.push(`${pad()}${f.operator}${g ? ` ${g}` : ""}`);
      else lines.push(`${pad()}opt «${f.operator}»${g ? ` ${g}` : ""}`);
      depth++;
    }
    for (const dv of st.dividers) {
      const kw = DIVIDER[dv.fragment.operator];
      if (!kw) continue;
      depth--;
      const g = guardText(dv.operand.guard);
      lines.push(`${pad()}${kw}${g ? ` ${g}` : ""}`);
      depth++;
    }

    const r = st.row;
    if (r.type === "note") {
      const ids = r.participantIds.map(A);
      const over = ids.length > 1 ? `${ids[0]},${ids[ids.length - 1]}` : ids[0];
      lines.push(`${pad()}Note over ${over}: ${esc(r.text)}`);
    } else {
      if (r.kind === "create" && r.to) lines.push(`${pad()}create ${decl(r.to)}`);
      if (r.kind === "destroy" && r.to) lines.push(`${pad()}destroy ${A(r.to)}`);
      lines.push(pad() + arrow(r));
      for (const a of st.activate) lines.push(`${pad()}activate ${A(a.participantId)}`);
      for (const a of st.deactivate) lines.push(`${pad()}deactivate ${A(a.participantId)}`);
    }

    for (let i = 0; i < st.close.length; i++) {
      depth--;
      lines.push(`${pad()}end`);
    }
  }

  for (const a of unclosed) lines.push(`  deactivate ${A(a.participantId)}`);
  return lines.join("\n") + "\n";
}
