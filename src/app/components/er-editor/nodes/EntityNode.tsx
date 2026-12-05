"use client";
import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import type { ERNode } from "../types";
import { NodeShell } from "./NodeShell";
import { Shape } from "./Shape";

export const EntityNode = memo(function EntityNode({ id, data, selected }: NodeProps<ERNode>) {
  return (
    <NodeShell id={id} name={data.name} selected={selected} className="er-entity">
      <Shape type="entity" double={data.weak} />
    </NodeShell>
  );
});
