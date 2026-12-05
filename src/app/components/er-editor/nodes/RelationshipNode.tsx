"use client";
import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import type { ERNode } from "../types";
import { NodeShell } from "./NodeShell";
import { Shape } from "./Shape";

export const RelationshipNode = memo(function RelationshipNode({ id, data, selected }: NodeProps<ERNode>) {
  return (
    <NodeShell id={id} name={data.name} selected={selected} className="er-relationship">
      <Shape type="relationship" double={data.identifying} />
    </NodeShell>
  );
});
