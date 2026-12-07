"use client";
import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ClassNode } from "./types";

export const UmlClassNode = memo(function UmlClassNode({ data, selected }: NodeProps<ClassNode>) {
  return (
    <div className={`uml-class ${selected ? "is-selected" : ""}`}>
      <header>
        {data.stereotype && <small>«{data.stereotype}»</small>}
        <b>{data.name}</b>
      </header>
      <ul>{data.attributes.map((a, i) => <li key={i}>{a}</li>)}</ul>
      <ul>{data.methods.map((m, i) => <li key={i}>{m}</li>)}</ul>
      {[Position.Top, Position.Right, Position.Bottom, Position.Left].map((p) => <Handle key={p} id={p} type="source" position={p} />)}
    </div>
  );
});
