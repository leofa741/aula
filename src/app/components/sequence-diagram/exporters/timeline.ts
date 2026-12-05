import { computeLayout, type ActivationLayout } from "../layout";
import type { Diagram, Fragment, FragmentOperand, Row } from "../types";

/**
 * Recorre el diagrama fila a fila en orden temporal indicando, para cada una,
 * qué fragmentos se abren/cierran, qué divisores hay y qué activaciones
 * empiezan/terminan. Es la base de los exportadores de texto (PlantUML, Mermaid).
 */
export interface TimelineStep {
  row: Row;
  index: number;
  /** Fragmentos que se abren antes de esta fila (el más externo primero). */
  open: Fragment[];
  /** Divisores de operando que aparecen antes de esta fila. */
  dividers: { fragment: Fragment; operand: FragmentOperand }[];
  /** Fragmentos que se cierran tras esta fila (el más interno primero). */
  close: Fragment[];
  activate: ActivationLayout[];
  deactivate: ActivationLayout[];
}

export interface Timeline {
  steps: TimelineStep[];
  /** Activaciones que nunca se cierran con un retorno. */
  unclosed: ActivationLayout[];
}

export function buildTimeline(d: Diagram): Timeline {
  const layout = computeLayout(d);
  const idx = new Map(d.rows.map((r, i) => [r.id, i]));

  type F = { f: Fragment; order: number; s: number; e: number };
  const frags: F[] = [];
  d.fragments.forEach((f, order) => {
    const s = idx.get(f.startRowId);
    const e = idx.get(f.endRowId);
    if (s !== undefined && e !== undefined && e >= s) frags.push({ f, order, s, e });
  });
  const outer = (a: F, b: F) => b.e - b.s - (a.e - a.s) || a.order - b.order;

  const steps: TimelineStep[] = d.rows.map((row, index) => ({
    row,
    index,
    open: frags.filter((x) => x.s === index).sort(outer).map((x) => x.f),
    close: frags.filter((x) => x.e === index).sort((a, b) => outer(b, a)).map((x) => x.f),
    dividers: frags.flatMap((x) =>
      x.f.operands
        .slice(1)
        .filter((o) => idx.get(o.startRowId) === index)
        .map((operand) => ({ fragment: x.f, operand })),
    ),
    activate: layout.activations.filter((a) => a.startRowId === row.id),
    deactivate: layout.activations.filter((a) => a.endRowId === row.id),
  }));

  return { steps, unclosed: layout.activations.filter((a) => a.endRowId === null) };
}
