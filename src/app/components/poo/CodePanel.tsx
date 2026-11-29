"use client";

import { useState } from "react";
import { LANGS } from "@/lib/poo/generators";
import type { Lang } from "@/lib/poo/types";

type Props = {
  lang: Lang;
  onLang: (l: Lang) => void;
  code: string;
  warnings: string[];
};

export default function CodePanel({ lang, onLang, code, warnings }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* el navegador puede bloquear el portapapeles */
    }
  }

  return (
    <section className="poo-panel poo-code" aria-label="Código generado">
      <div className="poo-code__bar">
        <div role="tablist" aria-label="Lenguaje" className="poo-tabs">
          {LANGS.map((l) => (
            <button
              key={l.id}
              role="tab"
              type="button"
              aria-selected={lang === l.id}
              className={lang === l.id ? "is-on" : undefined}
              onClick={() => onLang(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>
        <button type="button" className="poo-btn poo-btn--small" onClick={copy}>
          {copied ? "Copiado" : "Copiar código"}
        </button>
      </div>

      {warnings.length > 0 && (
        <ul className="poo-warnings" role="status">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}

      <pre className="poo-pre" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </section>
  );
}
