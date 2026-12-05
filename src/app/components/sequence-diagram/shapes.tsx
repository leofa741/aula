import type { ReactElement } from "react";
import {
  ACCENT,
  ACT_FILL,
  ACT_W,
  FONT,
  FRAG_TAB_FILL,
  HEAD_H,
  HEAD_W,
  INK,
  INK_SOFT,
  NOTE_FILL,
  NOTE_STROKE,
  PAPER,
  CHAR_W,
} from "./constants";
import type {
  ActivationLayout,
  FragmentLayout,
  Layout,
  MessageLayout,
  NoteLayout,
  ParticipantLayout,
} from "./layout";
import { displayName, truncate } from "./utils";

/**
 * Formas SVG del diagrama. Se usan TANTO en el editor (dentro de nodos y
 * aristas de React Flow) COMO en la exportación a SVG/PNG, de modo que lo que
 * se ve en pantalla es exactamente lo que se exporta.
 * Todas dibujan en coordenadas absolutas del diagrama.
 */

const textProps = { fontFamily: FONT, fontSize: 12, fill: INK } as const;
const halo = { stroke: PAPER, strokeWidth: 3.5, paintOrder: "stroke", strokeLinejoin: "round" } as const;

/* ───────────────────── Cabecera de participante ───────────────────── */

export function ParticipantHeader({ pl, selected }: { pl: ParticipantLayout; selected?: boolean }) {
  const { participant: p, cx, top } = pl;
  const fill = p.color ?? PAPER;
  const stroke = selected ? ACCENT : INK;
  const sw = selected ? 2 : 1.4;
  const label = displayName(p);
  const common = { stroke, strokeWidth: sw, fill, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const icon = { stroke, strokeWidth: sw, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

  let shape: ReactElement;
  let nameY = 36.5;
  let maxChars = 17;

  switch (p.kind) {
    case "actor":
      nameY = 58;
      maxChars = 18;
      shape = (
        <g>
          <circle cx={0} cy={9} r={6.5} {...common} />
          <path d="M0 15.5V30M-11 21H11M0 30L-9 43M0 30L9 43" {...icon} />
        </g>
      );
      break;
    case "boundary":
      nameY = 58;
      maxChars = 18;
      shape = (
        <g>
          <circle cx={5} cy={26} r={13} {...common} />
          <path d="M-22 12V40M-22 26H-8" {...icon} />
        </g>
      );
      break;
    case "control":
      nameY = 58;
      maxChars = 18;
      shape = (
        <g>
          <circle cx={0} cy={27} r={13} {...common} />
          <path d="M3 8.5L-3 14L3 19.5" {...icon} />
        </g>
      );
      break;
    case "entity":
      nameY = 58;
      maxChars = 18;
      shape = (
        <g>
          <circle cx={0} cy={25} r={13} {...common} />
          <path d="M-14 41H14" {...icon} />
        </g>
      );
      break;
    case "database":
      nameY = 61;
      maxChars = 18;
      shape = (
        <g>
          <path d="M-22 16V42a22 6.5 0 0 0 44 0V16" {...common} />
          <ellipse cx={0} cy={16} rx={22} ry={6.5} {...common} />
        </g>
      );
      break;
    case "component":
      maxChars = 15;
      shape = (
        <g>
          <rect x={-HEAD_W / 2} y={12} width={HEAD_W} height={40} rx={3} {...common} />
          <rect x={-HEAD_W / 2 - 6} y={20} width={12} height={6} {...common} />
          <rect x={-HEAD_W / 2 - 6} y={32} width={12} height={6} {...common} />
        </g>
      );
      break;
    default:
      shape = <rect x={-HEAD_W / 2} y={12} width={HEAD_W} height={40} rx={3} {...common} />;
  }

  return (
    <g transform={`translate(${cx},${top})`} {...textProps}>
      <title>{label}</title>
      {shape}
      <text x={0} y={nameY} textAnchor="middle" fontWeight={600} fontSize={13} fill={INK}>
        {truncate(label, maxChars)}
      </text>
      {selected && (
        <rect
          x={-HEAD_W / 2 - 4}
          y={2}
          width={HEAD_W + 8}
          height={HEAD_H - 2}
          rx={6}
          fill="none"
          stroke={ACCENT}
          strokeDasharray="4 3"
          strokeWidth={1.2}
        />
      )}
    </g>
  );
}

/* ───────────────────── Línea de vida y activaciones ───────────────────── */

export function LifelineLine({ pl }: { pl: ParticipantLayout }) {
  const destroyed = !!pl.destroyRowId;
  return (
    <g>
      <line
        x1={pl.cx}
        x2={pl.cx}
        y1={pl.lineStart}
        y2={pl.lineEnd}
        stroke={INK_SOFT}
        strokeWidth={1.3}
        strokeDasharray="7 5"
      />
      {destroyed && (
        <path
          d={`M${pl.cx - 9} ${pl.lineEnd - 9}L${pl.cx + 9} ${pl.lineEnd + 9}M${pl.cx + 9} ${pl.lineEnd - 9}L${pl.cx - 9} ${pl.lineEnd + 9}`}
          stroke={INK}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

export function ActivationBar({ a, step = 6 }: { a: ActivationLayout; step?: number }) {
  return (
    <rect
      x={a.cx + a.depth * step - ACT_W / 2}
      y={a.y1}
      width={ACT_W}
      height={a.y2 - a.y1}
      fill={ACT_FILL}
      stroke={INK}
      strokeWidth={1.2}
    />
  );
}

/* ───────────────────── Mensajes ───────────────────── */

/** Trazo de la flecha (para pintar y para el área clicable de React Flow). */
export function messagePath(m: MessageLayout): string {
  if (m.self) {
    return `M${m.x1} ${m.y - 14}H${m.loopOut}V${m.y + 14}H${m.x2}`;
  }
  return `M${m.x1} ${m.y}H${m.x2}`;
}

function Head({ x, y, travel, filled, stroke }: { x: number; y: number; travel: 1 | -1; filled: boolean; stroke: string }) {
  const bx = x - travel * 11;
  return filled ? (
    <polygon points={`${x},${y} ${bx},${y - 5.5} ${bx},${y + 5.5}`} fill={stroke} stroke={stroke} strokeWidth={1} strokeLinejoin="round" />
  ) : (
    <polyline points={`${bx},${y - 5.5} ${x},${y} ${bx},${y + 5.5}`} fill="none" stroke={stroke} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  );
}

export function MessageShape({
  m,
  showNumber,
  selected,
}: {
  m: MessageLayout;
  showNumber: boolean;
  selected?: boolean;
}) {
  const stroke = selected ? ACCENT : INK;
  const dashed = m.row.kind === "return" || m.row.kind === "create";
  const filled = m.row.kind === "sync" || m.row.kind === "destroy" || m.row.kind === "found" || m.row.kind === "lost";
  const sw = selected ? 2.2 : 1.5;

  const travel: 1 | -1 = m.self ? -1 : m.dir;
  const tipX = m.x2;
  const tipY = m.self ? m.y + 14 : m.y;

  // la línea se detiene en la base de la punta rellena para que no asome
  const path = messagePath(m);
  const text = (showNumber ? `${m.number}: ` : "") + m.row.label;
  const loose = m.row.kind === "found" || m.row.kind === "lost";
  const span = m.self || loose ? 200 : Math.abs(m.x2 - m.x1) + 16;
  const shown = truncate(text, Math.max(6, Math.floor(span / CHAR_W)));

  return (
    <g {...textProps}>
      <path d={path} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dashed ? "6 4" : undefined} strokeLinejoin="round" />
      <Head x={tipX} y={tipY} travel={travel} filled={filled} stroke={stroke} />
      {m.row.kind === "found" && <circle cx={m.x1} cy={m.y} r={5} fill={INK} />}
      {m.row.kind === "lost" && <circle cx={m.x2 + 5} cy={m.y} r={5} fill={INK} />}
      {text.trim() && (
        <text
          x={m.self ? m.loopOut + 8 : loose ? Math.min(m.x1, m.x2) - (m.row.kind === "found" ? 5 : 0) : (m.x1 + m.x2) / 2}
          y={m.self ? m.y + 4 : m.y - 8}
          textAnchor={m.self || loose ? "start" : "middle"}
          fill={selected ? ACCENT : INK}
          {...halo}
        >
          {shown}
          {shown !== text && <title>{text}</title>}
        </text>
      )}
    </g>
  );
}

/* ───────────────────── Notas ───────────────────── */

export function NoteShape({ n, selected }: { n: NoteLayout; selected?: boolean }) {
  const { x, y, w, h } = n;
  const stroke = selected ? ACCENT : NOTE_STROKE;
  return (
    <g {...textProps}>
      <polygon
        points={`${x},${y} ${x + w - 12},${y} ${x + w},${y + 12} ${x + w},${y + h} ${x},${y + h}`}
        fill={NOTE_FILL}
        stroke={stroke}
        strokeWidth={selected ? 2 : 1.2}
        strokeLinejoin="round"
      />
      <path d={`M${x + w - 12} ${y}V${y + 12}H${x + w}`} fill="none" stroke={stroke} strokeWidth={1.2} />
      {n.lines.map((l, i) => (
        <text key={i} x={x + 12} y={y + 20 + i * 15} fill={INK}>
          {l}
        </text>
      ))}
    </g>
  );
}

/* ───────────────────── Fragmentos combinados ───────────────────── */

export function FragmentShape({
  f,
  selected,
  interactive,
}: {
  f: FragmentLayout;
  selected?: boolean;
  /** En el editor: la pestaña y el borde reciben clics; el interior no. */
  interactive?: boolean;
}) {
  const { x, y, w, h } = f;
  const op = f.fragment.operator;
  const stroke = selected ? ACCENT : INK;
  const tw = Math.max(46, op.length * 8 + 22);
  const hit = interactive ? ({ pointerEvents: "all", style: { cursor: "pointer" } } as const) : {};
  const hitStroke = interactive ? ({ pointerEvents: "stroke", style: { cursor: "pointer" } } as const) : {};

  return (
    <g {...textProps}>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={stroke} strokeWidth={selected ? 2 : 1.4} {...hitStroke} />
      <polygon
        points={`${x},${y} ${x + tw},${y} ${x + tw},${y + 11} ${x + tw - 9},${y + 20} ${x},${y + 20}`}
        fill={FRAG_TAB_FILL}
        stroke={stroke}
        strokeWidth={selected ? 2 : 1.4}
        {...hit}
      />
      <text x={x + 9} y={y + 14.5} fontWeight={700} fill={stroke}>
        {op}
      </text>
      {f.firstGuard && (
        <text x={x + tw + 10} y={y + 15} fill={INK} {...halo}>
          {`[${truncate(f.firstGuard, Math.floor((w - tw - 24) / CHAR_W))}]`}
        </text>
      )}
      {f.dividers.map((d) => (
        <g key={d.operandId}>
          <line x1={x} x2={x + w} y1={d.y} y2={d.y} stroke={stroke} strokeWidth={1.2} strokeDasharray="8 5" {...hitStroke} />
          {d.guard && (
            <text x={x + 10} y={d.y + 15} fill={INK} {...halo}>
              {`[${truncate(d.guard, Math.floor((w - 24) / CHAR_W))}]`}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/* ───────────────────── Diagrama completo (exportación) ───────────────────── */

export interface DiagramSvgOptions {
  /** Marco UML `sd Título` alrededor del diagrama. */
  frame?: boolean;
  /** Margen exterior en px. */
  margin?: number;
}

export function diagramSvgSize(layout: Layout, opts: DiagramSvgOptions = {}) {
  const margin = opts.margin ?? 28;
  const tab = opts.frame === false ? 0 : 26;
  const { minX, maxX, maxY } = layout.bounds;
  return {
    width: Math.ceil(maxX - minX + margin * 2),
    height: Math.ceil(maxY + margin * 2 + tab),
    tx: margin - minX,
    ty: margin + tab,
    margin,
    tab,
  };
}

export function DiagramSvg({
  layout,
  title,
  showNumbers,
  frame = true,
  margin,
}: { layout: Layout; title: string; showNumbers: boolean } & DiagramSvgOptions) {
  const s = diagramSvgSize(layout, { frame, margin });
  const tabW = Math.max(70, ("sd " + title).length * 7.6 + 26);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={s.width}
      height={s.height}
      viewBox={`0 0 ${s.width} ${s.height}`}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <rect width={s.width} height={s.height} fill={PAPER} />
      {frame && (
        <g {...textProps}>
          <rect x={4} y={4} width={s.width - 8} height={s.height - 8} fill="none" stroke={INK} strokeWidth={1.4} />
          <polygon
            points={`4,4 ${4 + tabW},4 ${4 + tabW},16 ${4 + tabW - 10},26 4,26`}
            fill={FRAG_TAB_FILL}
            stroke={INK}
            strokeWidth={1.4}
          />
          <text x={13} y={19.5} fontWeight={700}>
            {`sd ${truncate(title, 60)}`}
          </text>
        </g>
      )}
      <g transform={`translate(${s.tx},${s.ty})`}>
        {layout.participants.map((pl) => (
          <g key={pl.participant.id}>
            <LifelineLine pl={pl} />
          </g>
        ))}
        {layout.activations.map((a) => (
          <ActivationBar key={a.id} a={a} />
        ))}
        {layout.participants.map((pl) => (
          <ParticipantHeader key={pl.participant.id} pl={pl} />
        ))}
        {layout.messages.map((m) => (
          <MessageShape key={m.row.id} m={m} showNumber={showNumbers} />
        ))}
        {layout.notes.map((n) => (
          <NoteShape key={n.row.id} n={n} />
        ))}
        {/* Fragmentos al final: sus pestañas y guardas quedan por encima de activaciones */}
        {layout.fragments.map((f) => (
          <FragmentShape key={f.fragment.id} f={f} />
        ))}
      </g>
    </svg>
  );
}
