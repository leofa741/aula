"use client";
import { useState } from "react";
import type { ERDiagram, SqlDialect } from "../types";
import type { Issue } from "../lib/validation";
import { downloadText, toDictionary } from "../lib/export";
import { toIdentifier, toRelational } from "../lib/relational";
import { generateSql } from "../lib/sql";
import { generatePrisma } from "../lib/prisma";

type Tab = "validation" | "sql" | "prisma" | "dictionary";
const TABS: [Tab, string][] = [["validation", "Validación"], ["sql", "SQL"], ["prisma", "Prisma"], ["dictionary", "Diccionario"]];
const DIALECTS: SqlDialect[] = ["postgresql", "mysql", "sqlserver", "sqlite"];

interface Props { diagram: ERDiagram; issues: Issue[]; onFocus: (id: string) => void }

export function OutputPanel({ diagram, issues, onFocus }: Props) {
  const [tab, setTab] = useState<Tab | null>("validation");
  const [dialect, setDialect] = useState<SqlDialect>("postgresql");
  const errors = issues.filter((i) => i.level === "error").length;
  const file = toIdentifier(diagram.name);

  let code = "", filename = "";
  if (tab && tab !== "validation") {
    const model = toRelational(diagram);
    if (tab === "sql") { code = generateSql(model, dialect); filename = `${file}.${dialect}.sql`; }
    if (tab === "prisma") { code = generatePrisma(model); filename = "schema.prisma"; }
    if (tab === "dictionary") { code = toDictionary(diagram.name, model); filename = `${file}.md`; }
  }

  return (
    <section className={`er-output ${tab ? "" : "is-closed"}`}>
      <nav>
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? "is-active" : ""} onClick={() => setTab(tab === id ? null : id)}>
            {label}{id === "validation" && ` (${issues.length})`}
          </button>
        ))}
        <span className="er-spacer" />
        {tab === "sql" && (
          <select value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)}>
            {DIALECTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        )}
        {code && (
          <>
            {errors > 0 && <span className="er-warn">⚠ Hay {errors} errores de validación</span>}
            <button onClick={() => navigator.clipboard?.writeText(code)}>Copiar</button>
            <button onClick={() => downloadText(filename, code)}>Descargar</button>
          </>
        )}
      </nav>
      {tab === "validation" && (
        <ul className="er-issues">
          {!issues.length && <li className="er-ok">✔ El modelo no tiene problemas.</li>}
          {issues.map((i, k) => (
            <li key={k}>
              <button onClick={() => i.nodeId && onFocus(i.nodeId)}>{i.level === "error" ? "⛔" : "⚠️"} {i.message}</button>
            </li>
          ))}
        </ul>
      )}
      {code && <pre>{code}</pre>}
    </section>
  );
}
