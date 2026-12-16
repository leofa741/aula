import type { Body, CsMember, CsModel, CsParam, CsType, SyntaxIssue, Tok } from './types';

/* ────────────────────────────── Tokenizador ────────────────────────────── */

const OPS = new Set(['=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '->', '::']);
const isIdStart = (c: string) => /[\p{L}_]/u.test(c);
const isIdChar = (c: string) => /[\p{L}\p{N}_]/u.test(c);

export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  const n = src.length;
  let i = 0, line = 1;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; }
      i += 2; continue;
    }
    if (c === '"' || ((c === '$' || c === '@') && /^[$@]{1,2}"/.test(src.slice(i, i + 3)))) {
      const start = line; let verbatim = false;
      while (src[i] !== '"') { if (src[i] === '@') verbatim = true; i++; }
      if (src.startsWith('"""', i)) {
        i += 3;
        while (i < n && !src.startsWith('"""', i)) { if (src[i] === '\n') line++; i++; }
        i += 3;
      } else {
        i++;
        while (i < n) {
          if (verbatim) { if (src[i] === '"' && src[i + 1] === '"') { i += 2; continue; } if (src[i] === '"') break; }
          else { if (src[i] === '\\') { i += 2; continue; } if (src[i] === '"' || src[i] === '\n') break; }
          if (src[i] === '\n') line++;
          i++;
        }
        i++;
      }
      out.push({ t: 'str', v: '""', line: start });
      continue;
    }
    if (c === "'") {
      i++;
      while (i < n && src[i] !== "'" && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
      i++;
      out.push({ t: 'str', v: "''", line }); continue;
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] ?? ''))) {
      let j = i;
      while (j < n && /[\w.]/.test(src[j])) { if (src[j] === '.' && !/\d/.test(src[j + 1] ?? '')) break; j++; }
      out.push({ t: 'num', v: src.slice(i, j), line }); i = j; continue;
    }
    if (isIdStart(c) || (c === '@' && isIdStart(src[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < n && isIdChar(src[j])) j++;
      out.push({ t: 'id', v: src.slice(i, j).replace(/^@/, ''), line }); i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (OPS.has(two)) { out.push({ t: 'p', v: two, line }); i += 2; continue; }
    out.push({ t: 'p', v: c, line }); i++;
  }
  return out;
}

/* ───────────────────────── Balance de llaves/paréntesis ───────────────────────── */

const CLOSE_OF: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
const NAME_OF: Record<string, string> = { '{': 'una llave { ', '(': 'un paréntesis (', '[': 'un corchete [' };

function checkBalance(toks: Tok[], pair: Map<number, number>): SyntaxIssue[] {
  const issues: SyntaxIssue[] = [];
  const stack: number[] = [];
  toks.forEach((t, idx) => {
    if (t.t !== 'p') return;
    if (CLOSE_OF[t.v]) { stack.push(idx); return; }
    if (t.v === '}' || t.v === ')' || t.v === ']') {
      const top = stack[stack.length - 1];
      if (top === undefined) { issues.push({ id: `extra-${t.line}-${t.v}`, line: t.line, msg: `Sobra un "${t.v}" en la línea ${t.line}: no hay nada abierto que cerrar.` }); return; }
      const open = toks[top];
      if (CLOSE_OF[open.v] === t.v) { pair.set(top, idx); pair.set(idx, top); stack.pop(); return; }
      issues.push({ id: `mismatch-${t.line}`, line: t.line, msg: `El "${t.v}" de la línea ${t.line} no corresponde: se esperaba cerrar "${open.v}" abierto en la línea ${open.line}.` });
      stack.pop();
    }
  });
  for (const idx of stack) issues.push({ id: `open-${toks[idx].line}-${toks[idx].v}`, line: toks[idx].line, msg: `Falta cerrar ${NAME_OF[toks[idx].v].trim()} "${toks[idx].v}" abierto en la línea ${toks[idx].line}.` });
  return issues;
}

/* ─────────────────────────────── Análisis de cuerpos ─────────────────────────────── */

const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '++', '--']);
const HEADER = new Set(['if', 'for', 'foreach', 'while', 'else', 'do', 'switch', 'lock', 'using', 'fixed', 'case', 'default', 'try', 'finally', 'catch', 'unsafe', 'checked']);
const NO_END = new Set(['else', 'do', 'try', 'finally', 'checked', 'unsafe']);

export function analyze(tokens: Tok[], startLine: number, endLine: number): Body {
  const b: Body = {
    ids: new Set(), calls: [], baseCalls: [], news: [], ifs: 0, elseIfs: 0, loops: 0, foreachs: 0, throws: 0, returns: 0,
    statements: 0, lines: Math.max(1, endLine - startLine + 1), hasSwitch: false, typeChecks: false, assigned: new Set(), ops: new Set(), tokens,
  };
  let paren = 0;
  tokens.forEach((t, k) => {
    const nx = tokens[k + 1], pv = tokens[k - 1];
    if (t.t === 'id') {
      b.ids.add(t.v);
      if (nx?.v === '(' && pv?.v !== 'new') b.calls.push(t.v);
      if (pv?.v === '.' && tokens[k - 2]?.v === 'base' && nx?.v === '(') b.baseCalls.push(t.v);
      if (t.v === 'if') b.ifs++;
      if (t.v === 'else' && nx?.v === 'if') b.elseIfs++;
      if (t.v === 'for' || t.v === 'while' || t.v === 'do') b.loops++;
      if (t.v === 'foreach') { b.loops++; b.foreachs++; }
      if (t.v === 'throw') b.throws++;
      if (t.v === 'return') b.returns++;
      if (t.v === 'switch') b.hasSwitch = true;
      if (t.v === 'is' || t.v === 'GetType' || t.v === 'typeof' || (t.v === 'as' && pv?.t !== 'p')) b.typeChecks = true;
      if (t.v === 'new' && nx?.t === 'id') b.news.push(nx.v);
      if (nx && nx.t === 'p' && ASSIGN.has(nx.v)) b.assigned.add(t.v);
    } else if (t.t === 'p') {
      b.ops.add(t.v);
      if (t.v === '(' || t.v === '[') paren++;
      if (t.v === ')' || t.v === ']') paren--;
      if (t.v === ';' && paren <= 0) b.statements++;
      if ((t.v === '++' || t.v === '--') && nx?.t === 'id') b.assigned.add(nx.v);
    }
  });
  return b;
}

/** Busca líneas de un bloque que parecen no terminar en ";". */
export function missingSemicolons(tokens: Tok[]): number[] {
  const lines: number[] = [];
  let pd = 0;
  const stmtWords = ['return', 'throw', 'break', 'continue', 'var'];
  const isBlockBrace = (k: number): boolean => {
    const p = tokens[k - 1];
    if (!p) return true;
    if (['{', '}', ';', 'else', 'try', 'finally', 'do', '=>'].includes(p.v)) return true;
    if (p.v === ')') {
      let d = 0, j = k - 1;
      for (; j >= 0; j--) { if (tokens[j].v === ')') d++; if (tokens[j].v === '(') { d--; if (d === 0) break; } }
      const q = tokens[j - 1];
      if (!q) return true;
      if (q.t === 'id' && HEADER.has(q.v)) return true;
      if (q.t === 'id' && tokens[j - 2]?.v === 'new') return false;
      return true;
    }
    return false;
  };
  const braces: boolean[] = [];
  tokens.forEach((t, k) => {
    if (t.t === 'p' && t.v === '{') braces.push(isBlockBrace(k));
    if (t.t === 'p' && t.v === '}') braces.pop();
    if (t.t === 'p' && (t.v === '(' || t.v === '[')) pd++;
    if (t.t === 'p' && (t.v === ')' || t.v === ']')) pd--;
    const nx = tokens[k + 1];
    if (pd > 0 || (nx && nx.line <= t.line)) return;
    const endsLikeValue = t.t === 'num' || t.t === 'str' || (t.t === 'id' && !NO_END.has(t.v)) || t.v === ')' || t.v === ']' || t.v === '++' || t.v === '--';
    if (!endsLikeValue) return;
    let s = k, d = t.v === ')' || t.v === ']' ? 1 : 0;
    while (s > 0) {
      const p = tokens[s - 1];
      if (p.t === 'p' && (p.v === ')' || p.v === ']')) d++;
      if (p.t === 'p' && (p.v === '(' || p.v === '[')) d--;
      if (d <= 0 && p.t === 'p' && (p.v === ';' || p.v === '{' || p.v === '}')) break;
      s--;
    }
    const start = tokens[s];
    if (!start || start.t !== 'id' || HEADER.has(start.v)) return;
    const a = tokens[s + 1];
    const startsStmt = stmtWords.includes(start.v) || (a && (a.t === 'id' || ['=', '.', '(', '+=', '-=', '*=', '/=', '++', '--', '<'].includes(a.v)));
    if (!startsStmt) return;
    // fin del cuerpo: la última sentencia también necesita ";"
    if (!nx) { if (k === tokens.length - 1 && k > s) lines.push(t.line); return; }
    const top = braces[braces.length - 1];
    if (nx.t === 'id') lines.push(t.line);
    else if (nx.v === '}' && top !== false) lines.push(t.line);
  });
  return [...new Set(lines)];
}

/* ─────────────────────────────────── Parser ─────────────────────────────────── */

const MODS = new Set(['public', 'private', 'protected', 'internal', 'static', 'abstract', 'sealed', 'partial', 'virtual', 'override', 'readonly', 'async', 'new', 'const', 'extern', 'unsafe', 'required', 'volatile', 'file']);
const TYPE_KW = new Set(['class', 'interface', 'struct', 'record', 'enum']);
const ACCESS = ['public', 'private', 'protected', 'internal'];

export function parseCSharp(src: string): CsModel {
  const toks = tokenize(src);
  const pair = new Map<number, number>();
  const syntax: SyntaxIssue[] = checkBalance(toks, pair);
  const n = toks.length;
  let i = 0;
  const seen = new Set<string>();
  const issue = (line: number, msg: string, id: string) => { if (!seen.has(id)) { seen.add(id); syntax.push({ line, msg, id }); } };

  const isP = (v: string, k = i) => toks[k]?.t === 'p' && toks[k].v === v;
  const isId = (v: string, k = i) => toks[k]?.t === 'id' && toks[k].v === v;
  const close = (open: number) => pair.get(open) ?? n - 1;
  const lineAt = (k: number) => toks[Math.min(k, n - 1)]?.line ?? 1;

  const skipAttrs = () => { while (isP('[')) i = close(i) + 1; };
  const skipAngle = () => {
    let d = 0;
    while (i < n) {
      if (isP('<')) d++;
      else if (isP('>')) { d--; if (d === 0) { i++; return; } }
      else if (isP('{') || isP(';') || isP('(') && d === 0) return;
      i++;
    }
  };
  const typeRef = (): string | null => {
    const s = i;
    if (isP('(')) i = close(i) + 1;
    else if (toks[i]?.t === 'id') { i++; while (isP('.') && toks[i + 1]?.t === 'id') i += 2; }
    else return null;
    if (isP('<')) skipAngle();
    while (isP('?') || isP('[')) { if (isP('[')) i = close(i) + 1; else i++; }
    return toks.slice(s, i).map((t) => t.v).join('');
  };
  const params = (open: number): CsParam[] => {
    const end = close(open);
    const parts: Tok[][] = [[]];
    let d = 0, ang = 0;
    for (let k = open + 1; k < end; k++) {
      const t = toks[k];
      if (t.t === 'p') {
        if (t.v === '(' || t.v === '[' || t.v === '{') d++;
        if (t.v === ')' || t.v === ']' || t.v === '}') d--;
        if (t.v === '<') ang++;
        if (t.v === '>') ang--;
        if (t.v === ',' && d === 0 && ang <= 0) { parts.push([]); continue; }
      }
      parts[parts.length - 1].push(t);
    }
    const out: CsParam[] = [];
    for (let part of parts) {
      if (!part.length) continue;
      const eq = part.findIndex((t) => t.v === '=');
      if (eq >= 0) part = part.slice(0, eq);
      // quitar atributos y modificadores
      while (part[0]?.v === '[') { let d2 = 0, k = 0; for (; k < part.length; k++) { if (part[k].v === '[') d2++; if (part[k].v === ']') { d2--; if (!d2) break; } } part = part.slice(k + 1); }
      part = part.filter((t) => !['this', 'ref', 'out', 'in', 'params', 'scoped'].includes(t.v));
      if (part.length >= 2 && part[part.length - 1].t === 'id') out.push({ type: part.slice(0, -1).map((t) => t.v).join(''), name: part[part.length - 1].v });
      else if (part.length === 1) out.push({ type: '', name: part[0].v });
    }
    return out;
  };
  const body = (): Body | undefined => {
    if (!isP('{')) return undefined;
    const o = i, c = close(o);
    const inner = toks.slice(o + 1, c);
    i = c + 1;
    return analyze(inner, toks[o].line, toks[c]?.line ?? toks[o].line);
  };
  const exprBody = (): Body => {
    const s = i + 1; let d = 0;
    i++;
    while (i < n && !(d === 0 && isP(';'))) { if (isP('(') || isP('[') || isP('{')) d++; if (isP(')') || isP(']') || isP('}')) { if (d === 0) break; d--; } i++; }
    const inner = toks.slice(s, i);
    if (isP(';')) i++;
    const l = inner[0]?.line ?? lineAt(s);
    const b = analyze(inner, l, inner[inner.length - 1]?.line ?? l);
    if (!b.returns) b.returns = 1;
    b.expr = true;
    return b;
  };
  const recover = () => {
    // salta hasta el próximo ; o bloque, sin comerse la llave que cierra la clase
    while (i < n) {
      if (isP(';')) { i++; return; }
      if (isP('{')) { i = close(i) + 1; return; }
      if (isP('}')) return;
      i++;
    }
  };

  function parseMembers(t: CsType, endIdx: number) {
    while (i < endIdx && i < n) {
      if (isP(';')) { i++; continue; }
      const mstart = i, line = toks[i].line;
      skipAttrs();
      const mods: string[] = [];
      while (toks[i]?.t === 'id' && MODS.has(toks[i].v) && !(toks[i].v === 'new' && isP('(', i + 1))) { mods.push(toks[i].v); i++; }
      if (i >= endIdx) break;
      // tipos anidados
      if (toks[i]?.t === 'id' && TYPE_KW.has(toks[i].v) && toks[i + 1]?.t === 'id') {
        i = mstart;
        const nt = parseTypeDecl();
        if (nt) t.nested.push(nt);
        continue;
      }
      if (isId('event') || isId('delegate')) { recover(); continue; }
      if (isP('~')) { i++; while (i < n && !isP('{') && !isP(';')) i++; if (isP('{')) i = close(i) + 1; else i++; continue; }
      // constructor
      if (toks[i]?.t === 'id' && isP('(', i + 1)) {
        const name = toks[i].v;
        const open = i + 1;
        const ps = params(open);
        i = close(open) + 1;
        if (name === t.name) {
          let chain: 'base' | 'this' | undefined;
          if (isP(':') && (isId('base', i + 1) || isId('this', i + 1))) { chain = toks[i + 1].v as 'base' | 'this'; i += 2; if (isP('(')) i = close(i) + 1; }
          const b = body();
          if (!b && isP(';')) i++;
          const endLine = lineAt(i - 1);
          t.members.push({ kind: 'ctor', name, type: '', mods, params: ps, line, endLine, body: b, hasBody: !!b, exprBody: false, chain });
        } else {
          // método sin tipo de retorno
          const b = body();
          if (!b) { if (isP('=>')) exprBody(); else if (isP(';')) i++; }
          t.members.push({ kind: 'method', name, type: '', mods, params: ps, line, endLine: lineAt(i - 1), body: b, hasBody: !!b, exprBody: false, missingType: true });
        }
        continue;
      }
      const type = typeRef();
      if (!type) { issue(line, `No entiendo lo que hay en la línea ${line}.`, `unk-${line}`); if (i === mstart) i++; recover(); continue; }
      let name = '';
      if (toks[i]?.t === 'id') {
        name = toks[i].v; i++;
        while (isP('.') && toks[i + 1]?.t === 'id') { name += '.' + toks[i + 1].v; i += 2; }
        if (isP('<')) skipAngle();
      } else {
        issue(line, `En la línea ${line} falta el nombre después del tipo "${type}".`, `noname-${line}`);
        recover(); continue;
      }
      if (name === 'operator') { while (i < n && !isP('(')) i++; }
      // método
      if (isP('(')) {
        const ps = params(i);
        i = close(i) + 1;
        if (isId('where')) while (i < n && !isP('{') && !isP(';') && !isP('=>')) i++;
        let b: Body | undefined, ex = false;
        if (isP('{')) b = body();
        else if (isP('=>')) { b = exprBody(); ex = true; }
        else if (isP(';')) i++;
        else issue(lineAt(i - 1), `Falta un ";" al final de la línea ${lineAt(i - 1)} (la declaración del método ${name}).`, `semi-${lineAt(i - 1)}`);
        t.members.push({ kind: 'method', name, type, mods, params: ps, line, endLine: lineAt(i - 1), body: b, hasBody: !!b, exprBody: ex });
        continue;
      }
      // propiedad
      if (isP('{')) {
        const o = i, c = close(o);
        i++;
        const m: CsMember = { kind: 'property', name, type, mods, params: [], line, endLine: line, hasBody: false, exprBody: false };
        while (i < c) {
          skipAttrs();
          const am: string[] = [];
          while (toks[i]?.t === 'id' && ACCESS.includes(toks[i].v)) { am.push(toks[i].v); i++; }
          const kw = toks[i]?.v;
          if (kw !== 'get' && kw !== 'set' && kw !== 'init') { i++; continue; }
          i++;
          let auto = false;
          if (isP(';')) { auto = true; i++; }
          else if (isP('{')) { const b = body(); if (b && kw === 'get') m.body = b; }
          else if (isP('=>')) { const b = exprBody(); if (kw === 'get') m.body = b; }
          if (kw === 'get') m.get = { mods: am, auto };
          else m.set = { mods: am, auto, init: kw === 'init' };
        }
        i = c + 1;
        if (isP('=')) { m.hasInit = true; while (i < n && !isP(';')) { if (isP('{') || isP('(')) i = close(i); i++; } i++; }
        m.endLine = lineAt(i - 1);
        m.hasBody = !!m.body;
        t.members.push(m);
        continue;
      }
      if (isP('=>')) {
        const b = exprBody();
        t.members.push({ kind: 'property', name, type, mods, params: [], line, endLine: lineAt(i - 1), body: b, hasBody: true, exprBody: true, get: { mods: [], auto: false } });
        continue;
      }
      // campo(s)
      if (isP('=') || isP(';') || isP(',')) {
        const names = [name];
        let hasInit = false, d = 0;
        let broke = false;
        while (i < n) {
          const tk = toks[i];
          if (d === 0 && isP(';')) { i++; break; }
          if (d === 0 && tk.line > line && tk.t === 'id' && MODS.has(tk.v) && !isP('=', i - 1) && !isP(',', i - 1) && !isP('(', i - 1)) { issue(toks[i - 1].line, `Falta un ";" al final de la línea ${toks[i - 1].line}.`, `semi-${toks[i - 1].line}`); broke = true; break; }
          if (d === 0 && isP('}')) { issue(toks[i - 1].line, `Falta un ";" al final de la línea ${toks[i - 1].line}.`, `semi-${toks[i - 1].line}`); broke = true; break; }
          if (isP('(') || isP('[') || isP('{')) d++;
          if (isP(')') || isP(']') || isP('}')) d--;
          if (d === 0 && isP('=')) hasInit = true;
          if (d === 0 && isP(',') && !hasInit && toks[i + 1]?.t === 'id') names.push(toks[i + 1].v);
          i++;
        }
        void broke;
        for (const nm of names) t.members.push({ kind: 'field', name: nm, type, mods, params: [], line, endLine: lineAt(i - 1), hasBody: false, exprBody: false, hasInit });
        continue;
      }
      if (toks[i] && toks[i].line > toks[i - 1].line) { issue(toks[i - 1].line, `Falta un ";" al final de la línea ${toks[i - 1].line}.`, `semi-${toks[i - 1].line}`); t.members.push({ kind: 'field', name, type, mods, params: [], line, endLine: toks[i - 1].line, hasBody: false, exprBody: false }); continue; }
      issue(line, `No entiendo la declaración de la línea ${line}: después de "${type} ${name}" esperaba "(", "{", "=" o ";".`, `bad-${line}`);
      recover();
    }
  }

  function parseTypeDecl(): CsType | null {
    const start = i, line = toks[i]?.line ?? 1;
    skipAttrs();
    const mods: string[] = [];
    while (toks[i]?.t === 'id' && MODS.has(toks[i].v)) { mods.push(toks[i].v); i++; }
    if (!(toks[i]?.t === 'id' && TYPE_KW.has(toks[i].v))) { i = start; return null; }
    const kind = toks[i].v as CsType['kind'];
    i++;
    if (kind === 'record' && (isId('class') || isId('struct'))) i++;
    if (toks[i]?.t !== 'id') { issue(line, `En la línea ${line} falta el nombre de la ${kind === 'interface' ? 'interfaz' : 'clase'}.`, `noclassname-${line}`); recover(); return { kind, name: '', mods, bases: [], members: [], line, nested: [], generic: false }; }
    const name = toks[i].v; i++;
    let generic = false;
    if (isP('<')) { generic = true; skipAngle(); }
    const t: CsType = { kind, name, mods, bases: [], members: [], line, nested: [], generic };
    if (kind === 'record' && isP('(')) {
      for (const p of params(i)) t.members.push({ kind: 'property', name: p.name, type: p.type, mods: ['public'], params: [], line, endLine: line, hasBody: false, exprBody: false, get: { mods: [], auto: true }, set: { mods: [], auto: true, init: true } });
      i = close(i) + 1;
    }
    if (isP(':')) {
      i++;
      let cur: string[] = [], d = 0;
      while (i < n && !isP('{') && !isP(';') && !isId('where')) {
        if (isP('<') || isP('(')) d++;
        if (isP('>') || isP(')')) d--;
        if (isP(',') && d <= 0) { if (cur.length) t.bases.push(cur.join('')); cur = []; } else cur.push(toks[i].v);
        i++;
      }
      if (cur.length) t.bases.push(cur.join(''));
    }
    if (isId('where')) while (i < n && !isP('{') && !isP(';')) i++;
    if (isP('{')) {
      const o = i, c = close(o);
      i = o + 1;
      if (kind === 'enum') i = c + 1;
      else { parseMembers(t, c); i = c + 1; }
    } else if (isP(';')) i++;
    else issue(lineAt(i - 1), `Después de "${kind} ${name}" falta la llave de apertura "{" (línea ${lineAt(i - 1)}).`, `nobrace-${line}`);
    return t;
  }

  const types: CsType[] = [];
  function parseUnit(inNs: boolean) {
    while (i < n) {
      if (isP('}')) { if (inNs) { i++; return; } i++; continue; }
      if (isId('using')) { while (i < n && !isP(';')) i++; i++; continue; }
      if (isId('namespace')) {
        i++;
        while (i < n && !isP('{') && !isP(';')) i++;
        if (isP('{')) { i++; parseUnit(true); } else i++;
        continue;
      }
      const t = parseTypeDecl();
      if (t) { types.push(t); continue; }
      // sentencias de nivel superior u otra cosa: se saltan
      const before = i;
      recover();
      if (i === before) i++;
    }
  }
  parseUnit(false);

  // puntos y comas faltantes dentro de cuerpos
  const flat = (ts: CsType[]): CsType[] => ts.flatMap((t) => [t, ...flat(t.nested)]);
  let semis = 0;
  for (const t of flat(types)) for (const m of t.members) if (m.body && !m.body.expr && semis < 3) for (const ln of missingSemicolons(m.body.tokens)) { if (semis < 3) { issue(ln, `Falta un ";" al final de la línea ${ln}.`, `semi-${ln}`); semis++; } }

  syntax.sort((a, b) => a.line - b.line);
  return { types: flat(types), syntax, empty: toks.length === 0 };
}

export const accessOf = (m: CsMember, typeKind: CsType['kind']): 'public' | 'private' | 'protected' | 'internal' => {
  const a = m.mods.find((x) => ACCESS.includes(x));
  if (a === 'public' || a === 'private' || a === 'protected' || a === 'internal') return a;
  if (m.mods.includes('protected') && m.mods.includes('internal')) return 'protected';
  return typeKind === 'interface' ? 'public' : 'private';
};
