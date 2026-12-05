import type { ERNodeType } from "../types";

interface Props { type: ERNodeType; double?: boolean; dashed?: boolean }

/** Figuras de la notación Chen; se reutilizan en nodos y en la caja de herramientas. */
export function Shape({ type, double, dashed }: Props) {
  const common = { vectorEffect: "non-scaling-stroke" as const, strokeDasharray: dashed ? "6 4" : undefined };
  return (
    <svg className={`er-shape er-shape-${type}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {type === "entity" && <>
        <rect x="0.5" y="1" width="99" height="98" {...common} />
        {double && <rect x="4" y="9" width="92" height="82" {...common} />}
      </>}
      {type === "relationship" && <>
        <polygon points="50,1 99,50 50,99 1,50" {...common} />
        {double && <polygon points="50,9 91,50 50,91 9,50" {...common} />}
      </>}
      {type === "attribute" && <>
        <ellipse cx="50" cy="50" rx="49" ry="48" {...common} />
        {double && <ellipse cx="50" cy="50" rx="43" ry="38" {...common} />}
      </>}
    </svg>
  );
}
