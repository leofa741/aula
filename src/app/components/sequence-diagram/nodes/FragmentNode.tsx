"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { memo } from "react";
import type { FragmentLayout } from "../layout";
import { FragmentShape } from "../shapes";

export type FragmentData = { f: FragmentLayout; selected: boolean };
export type FragmentFlowNode = Node<FragmentData, "fragment">;

/**
 * Marco de fragmento combinado. El interior es transparente a los clics para
 * poder seguir seleccionando mensajes; solo la pestaña y el borde son clicables.
 */
function FragmentNodeImpl({ data }: NodeProps<FragmentFlowNode>) {
  const { f, selected } = data;
  return (
    <div className="sdx-fragment" style={{ width: f.w, height: f.h }}>
      <svg
        width={f.w}
        height={f.h}
        viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`}
        style={{ overflow: "visible", display: "block", pointerEvents: "none" }}
      >
        <FragmentShape f={f} selected={selected} interactive />
      </svg>
    </div>
  );
}

export const FragmentNode = memo(FragmentNodeImpl);
