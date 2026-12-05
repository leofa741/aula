import type { Diagnostic, Diagram } from "./types";

/**
 * Comprobaciones de coherencia UML que no impiden dibujar pero que conviene
 * revisar antes de exportar (el panel "Diagnóstico" las lista).
 */
export function validateDiagram(d: Diagram): Diagnostic[] {
  const out: Diagnostic[] = [];
  const name = (id: string | null) => d.participants.find((p) => p.id === id)?.name ?? "?";
  const idx = new Map(d.rows.map((r, i) => [r.id, i]));

  if (!d.participants.length) {
    out.push({ level: "warning", message: "El diagrama no tiene participantes." });
    return out;
  }

  // Participantes sin ningún mensaje
  const used = new Set<string>();
  for (const r of d.rows) {
    if (r.type === "message") {
      if (r.from) used.add(r.from);
      if (r.to) used.add(r.to);
    } else r.participantIds.forEach((id) => used.add(id));
  }
  for (const p of d.participants) {
    if (!used.has(p.id)) {
      out.push({
        level: "warning",
        message: `«${p.name}» no participa en ningún mensaje.`,
        target: { type: "participant", id: p.id },
      });
    }
  }

  // Uso antes de crear / después de destruir
  const created = new Map<string, number>();
  const destroyed = new Map<string, number>();
  d.rows.forEach((r, i) => {
    if (r.type !== "message") return;
    if (r.kind === "create" && r.to && !created.has(r.to)) created.set(r.to, i);
    if (r.kind === "destroy" && r.to && !destroyed.has(r.to)) destroyed.set(r.to, i);
  });
  d.rows.forEach((r, i) => {
    if (r.type !== "message") return;
    for (const id of [r.from, r.to]) {
      if (!id) continue;
      const c = created.get(id);
      const x = destroyed.get(id);
      const isCreateMsg = r.kind === "create" && r.to === id;
      const isDestroyMsg = r.kind === "destroy" && r.to === id;
      if (c !== undefined && i < c) {
        out.push({
          level: "error",
          message: `«${name(id)}» recibe/envía mensajes antes de ser creado.`,
          target: { type: "row", id: r.id },
        });
      }
      if (x !== undefined && i > x && !isCreateMsg && !isDestroyMsg) {
        out.push({
          level: "error",
          message: `«${name(id)}» se usa después de ser destruido.`,
          target: { type: "row", id: r.id },
        });
      }
    }
  });

  // Retornos sin llamada previa en sentido contrario
  d.rows.forEach((r, i) => {
    if (r.type !== "message" || r.kind !== "return") return;
    const hasCall = d.rows.slice(0, i).some(
      (q) =>
        q.type === "message" &&
        q.kind !== "return" &&
        q.from === r.to &&
        q.to === r.from,
    );
    if (!hasCall) {
      out.push({
        level: "warning",
        message: `Retorno de «${name(r.from)}» a «${name(r.to)}» sin una llamada previa en sentido contrario.`,
        target: { type: "row", id: r.id },
      });
    }
  });

  // Fragmentos que se cruzan (sin anidarse) → no exportables a PlantUML/Mermaid
  const ranges = d.fragments
    .map((f) => ({ f, s: idx.get(f.startRowId), e: idx.get(f.endRowId) }))
    .filter((x): x is { f: (typeof d.fragments)[number]; s: number; e: number } => x.s !== undefined && x.e !== undefined);
  for (let a = 0; a < ranges.length; a++) {
    for (let b = a + 1; b < ranges.length; b++) {
      const A = ranges[a];
      const B = ranges[b];
      const disjoint = A.e < B.s || B.e < A.s;
      const nested = (A.s <= B.s && A.e >= B.e) || (B.s <= A.s && B.e >= A.e);
      if (!disjoint && !nested) {
        out.push({
          level: "error",
          message: `Los fragmentos «${A.f.operator}» y «${B.f.operator}» se cruzan: deben estar anidados o separados.`,
          target: { type: "fragment", id: A.f.id },
        });
      }
    }
  }

  // Operandos vacíos en alt
  for (const f of d.fragments) {
    if (f.operator === "alt" && f.operands.length < 2) {
      out.push({
        level: "warning",
        message: "Un fragmento «alt» debería tener al menos dos operandos.",
        target: { type: "fragment", id: f.id },
      });
    }
  }

  return out;
}
