'use client';

import { useEffect, useMemo, useRef } from 'react';
import { highlight } from '../highlight';
import type { Severity } from '../types';
import s from './csa.module.css';

const LH = 20;
const ICON: Record<Severity, string> = { error: '❌', warning: '⚠️', tip: '💡' };

interface Props {
  value: string;
  onChange: (v: string) => void;
  marks?: Map<number, Severity>;
  rows?: number;
  readOnly?: boolean;
  /** Para saltar a una línea (tick cambia en cada pedido) */
  goto?: { line: number; tick: number } | null;
  label?: string;
}

/** Editor de código liviano: textarea transparente sobre un <pre> con el resaltado. Sin dependencias. */
export default function CodeEditor({ value, onChange, marks, rows = 22, readOnly, goto, label = 'Editor de código C#' }: Props) {
  const ta = useRef<HTMLTextAreaElement | null>(null);
  const pre = useRef<HTMLPreElement | null>(null);
  const gut = useRef<HTMLDivElement | null>(null);
  const caret = useRef<number | null>(null);
  const esc = useRef(false);
  const pieces = useMemo(() => highlight(value), [value]);
  const lines = useMemo(() => Math.max(1, value.split('\n').length), [value]);

  const sync = () => {
    const t = ta.current; if (!t) return;
    if (pre.current) { pre.current.scrollTop = t.scrollTop; pre.current.scrollLeft = t.scrollLeft; }
    if (gut.current) gut.current.scrollTop = t.scrollTop;
  };
  useEffect(() => { if (caret.current !== null && ta.current) { ta.current.selectionStart = ta.current.selectionEnd = caret.current; caret.current = null; } });
  useEffect(() => {
    if (!goto || !ta.current) return;
    ta.current.scrollTop = Math.max(0, (goto.line - 4) * LH); sync();
    const idx = value.split('\n').slice(0, goto.line - 1).join('\n').length + (goto.line > 1 ? 1 : 0);
    ta.current.focus(); ta.current.setSelectionRange(idx, idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goto?.tick]);

  const edit = (from: number, to: number, text: string, caretAt: number) => {
    caret.current = caretAt;
    onChange(value.slice(0, from) + text + value.slice(to));
  };
  const onKeyDown = (e: any) => {
    if (readOnly) return;
    const t = e.target as HTMLTextAreaElement;
    const a = t.selectionStart, b = t.selectionEnd;
    if (e.key === 'Escape') { esc.current = true; return; }
    if (e.key === 'Tab') {
      if (esc.current) { esc.current = false; return; }
      e.preventDefault();
      if (e.shiftKey) {
        const ls = value.lastIndexOf('\n', a - 1) + 1;
        const rm = value.slice(ls, ls + 4).match(/^ {1,4}/)?.[0].length ?? 0;
        if (rm) edit(ls, ls + rm, '', Math.max(ls, a - rm));
      } else edit(a, b, '    ', a + 4);
      return;
    }
    esc.current = false;
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const ls = value.lastIndexOf('\n', a - 1) + 1;
      const indent = value.slice(ls, a).match(/^\s*/)?.[0] ?? '';
      const before = value[a - 1], after = value[b];
      if (before === '{' && after === '}') edit(a, b, `\n${indent}    \n${indent}`, a + 1 + indent.length + 4);
      else if (before === '{') edit(a, b, `\n${indent}    `, a + 1 + indent.length + 4);
      else edit(a, b, `\n${indent}`, a + 1 + indent.length);
      return;
    }
    if (e.key === '}' && /^ {4}$|^\s*$/.test(value.slice(value.lastIndexOf('\n', a - 1) + 1, a)) && a === b) {
      const ls = value.lastIndexOf('\n', a - 1) + 1, cur = value.slice(ls, a);
      if (cur.length >= 4) { e.preventDefault(); edit(ls, a, cur.slice(4) + '}', ls + cur.length - 4 + 1); }
    }
  };

  return (
    <div className={s.editor} style={{ height: rows * LH + 20 }}>
      <div className={s.gutter} ref={gut} aria-hidden="true">
        <div style={{ paddingTop: 10, paddingBottom: 10 }}>
          {Array.from({ length: lines }, (_, i) => {
            const mk = marks?.get(i + 1);
            return <div key={i} className={`${s.ln} ${mk ? s['ln_' + mk] : ''}`}>{mk ? <span className={s.lnIcon}>{ICON[mk]}</span> : null}{i + 1}</div>;
          })}
        </div>
      </div>
      <div className={s.stack}>
        <pre className={s.hl} ref={pre} aria-hidden="true">
          {pieces.map((p, i) => <span key={i} className={p.cls ? s[p.cls] : undefined}>{p.text}</span>)}
          {'\n'}
        </pre>
        <textarea
          ref={ta}
          className={s.ta}
          value={value}
          onChange={(e: any) => onChange(e.target.value)}
          onScroll={sync}
          onKeyDown={onKeyDown}
          readOnly={readOnly}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          aria-label={label}
        />
      </div>
    </div>
  );
}
