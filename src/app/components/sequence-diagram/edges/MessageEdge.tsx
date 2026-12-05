"use client";

import { BaseEdge, type Edge, type EdgeProps } from "@xyflow/react";
import { memo } from "react";
import type { MessageLayout } from "../layout";
import { MessageShape, messagePath } from "../shapes";

export type MessageData = { m: MessageLayout; showNumber: boolean; selected: boolean };
export type MessageFlowEdge = Edge<MessageData, "message">;

/**
 * Los mensajes no usan las coordenadas que calcula React Flow desde los handles:
 * su posición sale del modelo (`MessageLayout`), de modo que el eje vertical es
 * siempre "tiempo" y coincide con lo que se exporta.
 * `BaseEdge` solo aporta el área de clic ampliada (interactionWidth).
 */
function MessageEdgeImpl({ data }: EdgeProps<MessageFlowEdge>) {
  if (!data) return null;
  const { m, showNumber, selected } = data;
  return (
    <g>
      <BaseEdge
        path={messagePath(m)}
        interactionWidth={22}
        style={{ stroke: "transparent", strokeWidth: 1, fill: "none" }}
      />
      <g style={{ pointerEvents: "none" }}>
        <MessageShape m={m} showNumber={showNumber} selected={selected} />
      </g>
    </g>
  );
}

export const MessageEdge = memo(MessageEdgeImpl);
