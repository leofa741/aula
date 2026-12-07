"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Handle, Position } from "@xyflow/react";
import type { ERNodeData } from "../types";

export const RenameContext = createContext<(id: string, patch: Partial<ERNodeData>) => void>(() => {});

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];

interface Props { id: string; name: string; selected?: boolean; className: string; children: ReactNode }

/** Base común: figura, puntos de conexión y edición del nombre con doble clic. */
export function NodeShell({ id, name, selected, className, children }: Props) {
  const rename = useContext(RenameContext);
  const [editing, setEditing] = useState(false);
  return (
    <div className={`er-node ${className} ${selected ? "is-selected" : ""}`} onDoubleClick={() => setEditing(true)}>
      {children}
      {editing ? (
        <input
          className="er-node-input nodrag"
          autoFocus
          defaultValue={name}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== name) rename(id, { name: v });
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setEditing(false);
          }}
        />
      ) : (
        <span className="er-node-label">{name}</span>
      )}
      {SIDES.map((p) => <Handle key={p} id={p} type="source" position={p} />)}
    </div>
  );
}
