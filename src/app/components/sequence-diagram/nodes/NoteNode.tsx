"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { memo } from "react";
import type { NoteLayout } from "../layout";
import { NoteShape } from "../shapes";

export type NoteData = { n: NoteLayout; selected: boolean };
export type NoteFlowNode = Node<NoteData, "note">;

function NoteNodeImpl({ data }: NodeProps<NoteFlowNode>) {
  const { n, selected } = data;
  return (
    <div className="sdx-note" style={{ width: n.w, height: n.h }}>
      <svg
        width={n.w}
        height={n.h}
        viewBox={`${n.x} ${n.y} ${n.w} ${n.h}`}
        style={{ overflow: "visible", display: "block" }}
      >
        <NoteShape n={n} selected={selected} />
      </svg>
    </div>
  );
}

export const NoteNode = memo(NoteNodeImpl);
