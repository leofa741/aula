"use client";
import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import type { ERNode } from "../types";
import { NodeShell } from "./NodeShell";
import { Shape } from "./Shape";

export const AttributeNode = memo(function AttributeNode({ id, data, selected }: NodeProps<ERNode>) {
  const kind = data.attrKind ?? "simple";
  return (
    <NodeShell id={id} name={data.name} selected={selected} className={`er-attribute er-attr-${kind}`}>
      <Shape type="attribute" double={kind === "multivalued"} dashed={kind === "derived"} />
    </NodeShell>
  );
});
