"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { memo, useEffect, useRef, useState } from "react";
import { HEAD_H, HEAD_W } from "../constants";
import { useEditorActions } from "../EditorContext";
import type { ActivationLayout, ParticipantLayout } from "../layout";
import { ActivationBar, LifelineLine, ParticipantHeader } from "../shapes";

export type LifelineData = {
  pl: ParticipantLayout;
  activations: ActivationLayout[];
  selected: boolean;
};
export type LifelineFlowNode = Node<LifelineData, "lifeline">;

/**
 * Un lifeline = cabecera + línea de vida + barras de activación.
 * - La cabecera se arrastra (solo en horizontal) para reordenar.
 * - Doble clic en la cabecera renombra.
 * - La franja invisible sobre la línea de vida es un Handle: arrastrar desde ella
 *   hasta otro lifeline crea un mensaje (ver `onConnectEnd` en el editor).
 */
function LifelineNodeImpl({ data }: NodeProps<LifelineFlowNode>) {
  const { pl, activations, selected } = data;
  const { readOnly, renameParticipant } = useEditorActions();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(pl.participant.name);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(pl.participant.name);
      input.current?.focus();
      input.current?.select();
    }
  }, [editing, pl.participant.name]);

  const x0 = pl.cx - HEAD_W / 2;
  const height = pl.lineEnd + 14 - pl.top;
  const lineLen = Math.max(8, pl.lineEnd - pl.lineStart);

  const finish = (save: boolean) => {
    setEditing(false);
    const v = draft.trim();
    if (save && v && v !== pl.participant.name) renameParticipant(pl.participant.id, v);
  };

  return (
    <div className="sdx-lifeline" style={{ width: HEAD_W, height }}>
      <svg
        width={HEAD_W}
        height={height}
        viewBox={`${x0} ${pl.top} ${HEAD_W} ${height}`}
        style={{ overflow: "visible", display: "block", pointerEvents: "none" }}
      >
        <LifelineLine pl={pl} />
        {activations.map((a) => (
          <ActivationBar key={a.id} a={a} />
        ))}
        <ParticipantHeader pl={pl} selected={selected} />
      </svg>

      {/* zona de la cabecera: recibe clics, arrastre y doble clic */}
      <div
        className="sdx-lifeline-head"
        style={{ height: HEAD_H }}
        onDoubleClick={() => !readOnly && setEditing(true)}
        title={readOnly ? undefined : "Arrastra para reordenar · doble clic para renombrar"}
      />

      {editing && (
        <input
          ref={input}
          className="sdx-lifeline-input nodrag nopan"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") finish(true);
            if (e.key === "Escape") finish(false);
          }}
        />
      )}

      {/* Handle que cubre la línea de vida: origen de nuevos mensajes */}
      <Handle
        id="h"
        type="source"
        position={Position.Right}
        isConnectable={!readOnly}
        className="sdx-lifeline-handle"
        style={{
          left: "50%",
          right: "auto",
          top: HEAD_H,
          bottom: "auto",
          width: 20,
          height: lineLen,
          transform: "translateX(-50%)",
        }}
      />
      {/* Handle mínimo de destino: React Flow exige uno para pintar las aristas */}
      <Handle
        id="t"
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="sdx-lifeline-handle-t"
        style={{ left: "50%", top: HEAD_H, width: 1, height: 1, transform: "translateX(-50%)" }}
      />
    </div>
  );
}

export const LifelineNode = memo(LifelineNodeImpl);
