export interface Piece { text: string; cls: '' | 'kw' | 'ty' | 'str' | 'cm' | 'num' | 'fn' }

const KW = new Set('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while var record init get set value partial async await yield required where'.split(' '));
const RE = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|([$@]{0,2}"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(\b\d[\d_]*(?:\.\d+)?[mMfFdDlLuU]*\b)|([\p{L}_][\p{L}\p{N}_]*)|([\s\S])/gu;

/** Resaltado de sintaxis liviano para C# (sin dependencias). */
export function highlight(code: string): Piece[] {
  const out: Piece[] = [];
  const push = (text: string, cls: Piece['cls']) => { const l = out[out.length - 1]; if (l && l.cls === cls) l.text += text; else out.push({ text, cls }); };
  let m: RegExpExecArray | null;
  RE.lastIndex = 0;
  while ((m = RE.exec(code))) {
    if (m[1]) push(m[1], 'cm');
    else if (m[2]) push(m[2], 'str');
    else if (m[3]) push(m[3], 'num');
    else if (m[4]) {
      const w = m[4];
      const after = code.slice(RE.lastIndex).match(/^\s*\(/);
      push(w, KW.has(w) ? 'kw' : /^[A-Z]/.test(w) ? (after ? 'fn' : 'ty') : after ? 'fn' : '');
    } else push(m[5], '');
  }
  return out;
}
