// components/editor-flujo/parser.ts
// Lee código estilo C (C, C++, Java, JavaScript) y lo convierte en el árbol de instrucciones
// que usan el generador de código y el armado automático del diagrama.

import type { FuncDef, Line, Stmt } from './codegen';

/* ───────────── Utilidades de texto ───────────── */

function skipQuoted(s: string, i: number): number {
  const q = s[i];
  i++;
  while (i < s.length && s[i] !== q) {
    if (s[i] === '\\') i++;
    i++;
  }
  return i; // índice de la comilla de cierre
}

function matchClose(s: string, open: number): number {
  const o = s[open];
  const c = o === '(' ? ')' : o === '{' ? '}' : ']';
  let d = 0;
  for (let i = open; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' || ch === "'") { i = skipQuoted(s, i); continue; }
    if (ch === o) d++;
    else if (ch === c) { d--; if (d === 0) return i; }
  }
  return -1;
}

function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let d = 0;
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' || ch === "'") {
      const j = skipQuoted(s, i);
      cur += s.slice(i, j + 1);
      i = j;
      continue;
    }
    if ('([{'.includes(ch)) d++;
    if (')]}'.includes(ch)) d--;
    if (d === 0 && s.startsWith(sep, i)) {
      out.push(cur);
      cur = '';
      i += sep.length - 1;
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

// Marca que reemplaza a cada comentario mientras se analiza el código
const MK = '\u0001';
const MKRE = /\u0001\d+\u0001/g;
interface Cmt { text: string; style: 'block' | 'line' }

function extractComments(src0: string): { code: string; comments: Cmt[] } {
  const src = src0.replace(/\r\n?/g, '\n');
  const comments: Cmt[] = [];
  let out = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '"' || c === "'") {
      const j = skipQuoted(src, i);
      out += src.slice(i, j + 1);
      i = j;
      continue;
    }
    if (c === '/' && n === '/') {
      let j = i + 2;
      while (j < src.length && src[j] !== '\n') j++;
      comments.push({ text: src.slice(i + 2, j).trim(), style: 'line' });
      out += `${MK}${comments.length - 1}${MK}\n`;
      i = j;
      continue;
    }
    if (c === '/' && n === '*') {
      const e = src.indexOf('*/', i + 2);
      comments.push({ text: src.slice(i + 2, e < 0 ? src.length : e), style: 'block' });
      out += `${MK}${comments.length - 1}${MK}`;
      i = e < 0 ? src.length : e + 1;
      continue;
    }
    out += c;
  }
  return { code: out, comments };
}

/* ───────────── Tipos ───────────── */

const normType = (t: string): string | null => {
  const k = t.toLowerCase().replace(/\s+/g, ' ');
  if (['int', 'long', 'long long', 'short', 'size_t', 'integer'].includes(k)) return 'int';
  if (k === 'float') return 'float';
  if (k === 'double') return 'double';
  if (k === 'char') return 'char';
  if (k === 'string') return 'String';
  return null;
};

const guessType = (v: string) =>
  /^-?\d+$/.test(v) ? 'int' : /^-?\d*\.\d+f?$/.test(v) ? 'double' : /^".*"$/.test(v) ? 'String' : /^'.*'$/.test(v) ? 'char' : 'int';

const specType = (spec: string): string | undefined =>
  ({ d: 'int', i: 'int', u: 'int', f: 'float', lf: 'double', c: 'char', s: 'String' } as Record<string, string>)[spec];

const cleanRet = (r: string) =>
  r
    .replace(/\b(public|private|protected|static|final|extern|inline|function|async|const|unsigned|signed)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

interface FnInfo { ret: string; params: string }
interface RawFn { name: string; ret: string; params: string; body: string; full: string }

/* ───────────── Búsqueda de funciones (nivel superior) ───────────── */

function scanTop(code: string, out: RawFn[], globals: string[]) {
  let segStart = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '"' || c === "'") { i = skipQuoted(code, i); continue; }
    if (c === '{') {
      const header = code.slice(segStart, i).replace(MKRE, '').trim();
      const e = matchClose(code, i);
      const end = e < 0 ? code.length - 1 : e;
      const isType = /\b(class|interface|namespace|enum|struct|union)\b/.test(header) && !/\)\s*$/.test(header);
      if (isType) {
        if (/\b(class|interface|namespace)\b/.test(header)) scanTop(code.slice(i + 1, end), out, globals);
      } else {
        const m = header.match(/^([\s\S]*?)\b([A-Za-z_]\w*)\s*\(([\s\S]*)\)\s*(?:throws[\w\s,.]+)?$/);
        if (m && !['if', 'while', 'for', 'switch', 'catch'].includes(m[2])) {
          out.push({ name: m[2], ret: m[1], params: m[3].trim(), body: code.slice(i + 1, end), full: code.slice(segStart, end + 1) });
        }
      }
      i = end;
      segStart = i + 1;
      continue;
    }
    if (c === ';') {
      const seg = code.slice(segStart, i).replace(MKRE, '').trim();
      if (seg && !seg.includes('(')) globals.push(seg);
      segStart = i + 1;
    }
  }
}

/* ───────────── Parser ───────────── */

class Parser {
  s: string;
  i = 0;
  sw = 0; // profundidad de switch (para ignorar los break)
  warnings: string[];
  types = new Map<string, string>(); // tipo de cada variable declarada
  fns: Map<string, FnInfo>;           // funciones definidas por el usuario
  tmp = new Map<string, number>();    // contador de variables temporales por función
  comments: Cmt[];

  constructor(s: string, warnings: string[], fns: Map<string, FnInfo>, comments: Cmt[]) {
    this.s = s;
    this.warnings = warnings;
    this.fns = fns;
    this.comments = comments;
  }

  /* ───────── Llamadas a funciones propias ───────── */

  // ¿el texto es exactamente una llamada a una función propia?  f(a, b)
  callOnly(t: string): boolean {
    const s = t.trim();
    const m = /^([A-Za-z_]\w*)\s*\(/.exec(s);
    if (!m || !this.fns.has(m[1])) return false;
    return matchClose(s, s.indexOf('(')) === s.length - 1;
  }

  // Saca las llamadas que están dentro de otra expresión y las convierte en pasos previos:
  //   printf("%d", suma(1, 2))   →   [int res_suma = suma(1, 2)]  +  printf("%d", res_suma)
  hoist(t: string): { pre: Stmt[]; text: string } {
    const pre: Stmt[] = [];
    let out = '';
    let i = 0;
    while (i < t.length) {
      const c = t[i];
      if (c === '"' || c === "'") {
        const j = skipQuoted(t, i);
        out += t.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      const m = /^[A-Za-z_]\w*/.exec(t.slice(i));
      if (m && (i === 0 || !/[\w.]/.test(t[i - 1]))) {
        const name = m[0];
        let k = i + name.length;
        while (k < t.length && /\s/.test(t[k])) k++;
        const f = this.fns.get(name);
        if (f && t[k] === '(') {
          const e = matchClose(t, k);
          const rt = cleanRet(f.ret);
          if (e > 0 && rt && rt !== 'void' && !rt.includes('*')) {
            const inner = this.hoist(t.slice(k + 1, e)); // llamadas dentro de los argumentos
            pre.push(...inner.pre);
            const n = (this.tmp.get(name) ?? 0) + 1;
            this.tmp.set(name, n);
            const tmpName = `res_${name}${n > 1 ? n : ''}`;
            pre.push({ t: 'line', kind: 'process', raw: `${rt} ${tmpName} = ${name}(${inner.text})`, call: true });
            this.types.set(tmpName, normType(rt) ?? 'int');
            out += tmpName;
            i = e + 1;
            continue;
          }
        }
      }
      out += c;
      i++;
    }
    return { pre, text: out };
  }

  // Espacios y comentarios (los comentarios que quedan "en medio" de una instrucción se descartan)
  ws() {
    for (;;) {
      while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
      if (this.s[this.i] !== MK) return;
      const e = this.s.indexOf(MK, this.i + 1);
      this.i = e < 0 ? this.s.length : e + 1;
    }
  }

  wsPlain() {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
  }

  word(): string {
    const re = /[A-Za-z_]\w*/y;
    re.lastIndex = this.i;
    const m = re.exec(this.s);
    return m ? m[0] : '';
  }

  nextIs(w: string, ch: string) {
    let j = this.i + w.length;
    while (j < this.s.length && /\s/.test(this.s[j])) j++;
    return this.s[j] === ch;
  }

  paren(): string {
    this.ws();
    if (this.s[this.i] !== '(') return '';
    const e = matchClose(this.s, this.i);
    if (e < 0) {
      const r = this.s.slice(this.i + 1).replace(MKRE, '');
      this.i = this.s.length;
      return r;
    }
    const inner = this.s.slice(this.i + 1, e).replace(MKRE, '');
    this.i = e + 1;
    return inner;
  }

  readStmt(): string {
    let d = 0;
    const st = this.i;
    for (; this.i < this.s.length; this.i++) {
      const ch = this.s[this.i];
      if (ch === '"' || ch === "'") { this.i = skipQuoted(this.s, this.i); continue; }
      if ('([{'.includes(ch)) d++;
      else if (')]}'.includes(ch)) { if (d === 0) break; d--; }
      else if (ch === ';' && d === 0) {
        const t = this.s.slice(st, this.i).replace(MKRE, '');
        this.i++;
        return t;
      }
    }
    return this.s.slice(st, this.i).replace(MKRE, '');
  }

  readUntil(ch: string): string {
    const st = this.i;
    for (; this.i < this.s.length; this.i++) {
      const c = this.s[this.i];
      if (c === '"' || c === "'") { this.i = skipQuoted(this.s, this.i); continue; }
      if (c === ch) break;
    }
    const r = this.s.slice(st, this.i).replace(MKRE, '');
    if (this.s[this.i] === ch) this.i++;
    return r;
  }

  block(stopAtCase = false): Stmt[] {
    const out: Stmt[] = [];
    let lastEnd = 0;
    for (;;) {
      this.wsPlain();
      if (this.i >= this.s.length) break;
      const c = this.s[this.i];
      if (c === MK) {
        const start = this.i;
        const e = this.s.indexOf(MK, this.i + 1);
        const cm = this.comments[Number(this.s.slice(this.i + 1, e))];
        this.i = e < 0 ? this.s.length : e + 1;
        if (cm) {
          const prev = out[out.length - 1];
          // varios // seguidos se unen en un solo comentario
          if (cm.style === 'line' && prev && prev.t === 'line' && prev.kind === 'comment' && prev.cstyle === 'line' && /^\s*$/.test(this.s.slice(lastEnd, start))) {
            prev.raw += '\n' + cm.text;
          } else {
            out.push({ t: 'line', kind: 'comment', raw: cm.text, cstyle: cm.style });
          }
          lastEnd = this.i;
        }
        continue;
      }
      if (c === '}') break;
      if (c === ';') { this.i++; continue; }
      if (c === '{') {
        this.i++;
        out.push(...this.block());
        this.ws();
        if (this.s[this.i] === '}') this.i++;
        continue;
      }
      const w = this.word();
      if (stopAtCase && (w === 'case' || w === 'default')) break;
      const before = this.i;
      out.push(...this.statement(w));
      if (this.i === before) this.i++; // seguro contra bucles infinitos
    }
    return out;
  }

  body(): Stmt[] {
    this.ws();
    if (this.s[this.i] === '{') {
      this.i++;
      const b = this.block();
      this.ws();
      if (this.s[this.i] === '}') this.i++;
      return b;
    }
    if (this.i >= this.s.length) return [];
    const before = this.i;
    const r = this.statement(this.word());
    if (this.i === before) this.i++;
    return r;
  }

  recordInit(init: string) {
    const m = init.trim().match(/^(?:const\s+)?(int|long|short|float|double|char)\s+(\w+)/);
    if (m) this.types.set(m[2], normType(m[1]) ?? 'int');
  }

  cleanInit(init: string): string {
    const t = init.trim();
    const m = t.match(/^(?:let|const|var)\s+(\w+)\s*=\s*([\s\S]+)$/);
    return m ? `${guessType(m[2].trim())} ${m[1]} = ${m[2].trim()}` : t;
  }

  statement(w: string): Stmt[] {
    if (w === 'for' && this.nextIs(w, '(')) {
      this.i += 3;
      const p = this.paren();
      const parts = splitTop(p, ';');
      const bodyStmts = this.body();
      if (parts.length < 3) {
        this.warnings.push('Un for-each no se puede dibujar tal cual; se mostró como un proceso.');
        return [{ t: 'line', kind: 'process', raw: `for (${p.trim()})` }, ...bodyStmts];
      }
      const init = this.cleanInit(parts[0]);
      this.recordInit(init);
      return [{ t: 'for', init, cond: parts[1].trim() || 'true', update: parts[2].trim(), body: bodyStmts }];
    }

    if (w === 'while' && this.nextIs(w, '(')) {
      this.i += 5;
      const cond = this.paren().trim();
      return [{ t: 'while', cond: cond || 'true', body: this.body() }];
    }

    if (w === 'do') {
      this.i += 2;
      const b = this.body();
      this.ws();
      if (this.word() === 'while') {
        this.i += 5;
        const cond = this.paren().trim();
        this.ws();
        if (this.s[this.i] === ';') this.i++;
        return [{ t: 'dowhile', cond: cond || 'true', body: b }];
      }
      this.warnings.push('Se encontró un "do" sin su "while".');
      return b;
    }

    if (w === 'if' && this.nextIs(w, '(')) {
      this.i += 2;
      const h = this.hoist(this.paren().trim());
      const then = this.body();
      const save = this.i;
      this.ws();
      let els: Stmt[] = [];
      if (this.word() === 'else') {
        this.i += 4;
        els = this.body();
      } else {
        this.i = save;
      }
      return [...h.pre, { t: 'if', cond: h.text, then, else: els }];
    }

    if (w === 'switch' && this.nextIs(w, '(')) {
      this.i += 6;
      const hx = this.hoist(this.paren().trim());
      const expr = hx.text;
      this.ws();
      if (this.s[this.i] === '{') this.i++;
      this.sw++;
      const cases: { label: string; body: Stmt[] }[] = [];
      let def: Stmt[] | undefined;
      for (;;) {
        this.ws();
        const k = this.word();
        if (k === 'case') {
          this.i += 4;
          const label = this.readUntil(':').trim();
          cases.push({ label, body: this.block(true) });
        } else if (k === 'default') {
          this.i += 7;
          this.ws();
          if (this.s[this.i] === ':') this.i++;
          def = this.block(true);
        } else break;
      }
      this.ws();
      if (this.s[this.i] === '}') this.i++;
      this.sw--;
      if (cases.some((c) => c.body.length === 0)) {
        this.warnings.push('Hay "case" sin instrucciones (caída libre): se dibujan como casos vacíos.');
      }
      return [...hx.pre, { t: 'switch', expr, cases, def }];
    }

    if (w === 'return') {
      const txt = this.readStmt().replace(/^return\b/, '').trim();
      if (!txt) return [{ t: 'return', value: '' }];
      const h = this.hoist(txt);
      return [...h.pre, { t: 'return', value: h.text }];
    }

    if (w === 'break' || w === 'continue') {
      this.readStmt();
      if (w === 'continue' || this.sw === 0) {
        this.warnings.push(`"${w}" dentro de ciclos no se puede dibujar todavía y se ignoró.`);
      }
      return [];
    }

    if (w === 'else') {
      // else suelto (código mal formado): seguimos
      this.i += 4;
      return this.body();
    }

    return this.simple(this.readStmt());
  }

  /* ───────── Instrucciones simples ───────── */

  out(raw: string, fmt: string | undefined, nl: boolean): Line {
    const r = raw.trim();
    let f = fmt;
    if (!f && /^[A-Za-z_]\w*$/.test(r)) {
      const ty = this.types.get(r);
      f = ty === 'float' || ty === 'double' ? 'f' : ty === 'char' ? 'c' : ty === 'String' ? 's' : 'd';
    }
    return { t: 'line', kind: 'output', raw: r, fmt: f ?? 'd', nl };
  }

  printf(t: string): Line {
    const inner = t.slice(t.indexOf('(') + 1, t.lastIndexOf(')'));
    const args = splitTop(inner, ',').map((a) => a.trim());
    const f = args[0] ?? '';
    if (/^".*"$/.test(f)) {
      const body = f.slice(1, -1);
      const nl = /\\n$/.test(body);
      const text = body.replace(/(\\n)+$/, '');
      if (args.length === 1) return this.out(`"${text}"`, 's', nl);
      const spec = text.match(/^%[-0-9.]*l?([a-z])$/);
      if (args.length === 2 && spec) {
        const m: Record<string, string> = { d: 'd', i: 'd', u: 'd', f: 'f', s: 's', c: 'c' };
        return this.out(args[1], m[spec[1]] ?? 'd', nl);
      }
    }
    // Formato más complejo: se conserva el printf completo
    return { t: 'line', kind: 'output', raw: t.trim(), fmt: 'd', nl: true };
  }

  simple(raw: string): Stmt[] {
    const t = raw.trim();
    if (!t) return [];
    if (this.fns.size) {
      // f(a, b);   o   x = f(a, b);   →   un solo nodo de llamada
      const noLet = t.replace(/^(let|const|var)\s+/, '');
      if (this.callOnly(t)) return [{ t: 'line', kind: 'process', raw: t, call: true }];
      const lm = t.match(/^((?:[A-Za-z_]\w*[\s*]+)*[A-Za-z_]\w*\s*[-+*\/%]?=(?!=)\s*)([\s\S]+)$/);
      if (lm && this.callOnly(lm[2])) {
        const dm = t.match(/^(int|float|double|char)\s+(\w+)/);
        if (dm) this.types.set(dm[2], normType(dm[1]) ?? 'int');
        return [{ t: 'line', kind: 'process', raw: noLet, call: true }];
      }
      // llamada dentro de otra instrucción: se separa en un paso previo
      const h = this.hoist(t);
      if (h.pre.length) return [...h.pre, ...this.classify(h.text)];
    }
    return this.classify(t);
  }

  classify(raw: string): Stmt[] {
    let t = raw.trim();
    if (!t) return [];
    if (/^(return|using|namespace|import|package|Scanner|BufferedReader|typedef|struct|public|private)\b/.test(t)) return [];

    let m: RegExpMatchArray | null;

    // ── Entrada ──
    if (/^f?scanf\s*\(/.test(t)) {
      const inner = t.slice(t.indexOf('(') + 1, t.lastIndexOf(')'));
      const args = splitTop(inner, ',').map((a) => a.trim());
      const specs = args[0].match(/%[0-9]*l?[a-z]/g) ?? [];
      return args.slice(1).filter(Boolean).map((a, idx): Stmt => {
        const name = a.replace(/^&/, '');
        const spec = (specs[idx] ?? '').replace(/^%[0-9]*/, '');
        const vtype = specType(spec) ?? this.types.get(name) ?? 'int';
        this.types.set(name, vtype);
        return { t: 'line', kind: 'read', raw: '', name, vtype };
      });
    }
    if (/^(?:std::)?cin\s*>>/.test(t)) {
      return t
        .replace(/^(?:std::)?cin/, '')
        .split('>>')
        .map((x) => x.trim())
        .filter(Boolean)
        .map((name): Stmt => ({ t: 'line', kind: 'read', raw: '', name, vtype: this.types.get(name) ?? 'int' }));
    }
    if ((m = t.match(/^(?:[A-Za-z_][\w:<>]*\s+)?([A-Za-z_]\w*)\s*=\s*[\w.]*\.next(Int|Long|Double|Float|Line|Boolean)?\s*\(\s*\)(\.charAt\(0\))?$/))) {
      const kind = m[2] ?? '';
      const vtype = m[3] ? 'char' : kind === 'Int' || kind === 'Long' ? 'int' : kind === 'Double' ? 'double' : kind === 'Float' ? 'float' : 'String';
      this.types.set(m[1], vtype);
      return [{ t: 'line', kind: 'read', raw: '', name: m[1], vtype }];
    }
    if ((m = t.match(/^(?:(?:let|const|var)\s+)?([A-Za-z_]\w*)\s*=\s*(parseInt|parseFloat|Number)?\s*\(?\s*prompt\s*\(/))) {
      const vtype = m[2] === 'parseInt' ? 'int' : m[2] ? 'float' : 'String';
      this.types.set(m[1], vtype);
      return [{ t: 'line', kind: 'read', raw: '', name: m[1], vtype }];
    }

    // ── Salida ──
    if (/^(?:std::)?printf\s*\(/.test(t)) return [this.printf(t)];
    if ((m = t.match(/^(?:std::)?puts\s*\(\s*("[\s\S]*")\s*\)$/))) return [this.out(m[1], 's', true)];
    if ((m = t.match(/^System\.out\.(print|println)\s*\(([\s\S]*)\)$/))) return [this.out(m[2] || '""', undefined, m[1] === 'println')];
    if ((m = t.match(/^console\.log\s*\(([\s\S]*)\)$/))) return [this.out(m[1] || '""', undefined, true)];
    if (/^(?:std::)?cout\s*<</.test(t)) {
      const parts = t
        .replace(/^(?:std::)?cout\s*/, '')
        .split('<<')
        .map((x) => x.trim())
        .filter(Boolean);
      const nl = parts.some((p) => /^(std::)?endl$/.test(p) || p === '"\\n"');
      const vals = parts.filter((p) => !/^(std::)?endl$/.test(p) && p !== '"\\n"');
      return vals.map((v, idx) => this.out(v, undefined, nl && idx === vals.length - 1));
    }

    // ── Declaraciones ──
    const d = this.decl(t);
    if (d) return d;

    // ── Cualquier otra instrucción ──
    t = t.replace(/^(let|const|var)\s+/, '');
    return [{ t: 'line', kind: 'process', raw: t }];
  }

  decl(t: string): Stmt[] | null {
    const t2 = t.replace(/^(?:(?:const|final|static|unsigned|signed|register|volatile)\s+)+/, '');
    const m = t2.match(/^(int|long\s+long|long|short|float|double|char|String|string|boolean|bool|auto|var|let|const|size_t)\b\s*([\s\S]*)$/);
    if (!m) return null;
    const kw = m[1];
    const base = normType(kw);
    const out: Stmt[] = [];

    for (const piece of splitTop(m[2], ',')) {
      const mm = piece.trim().match(/^\*?\s*([A-Za-z_]\w*)\s*(\[[^\]]*\])?\s*(?:=\s*([\s\S]+))?$/);
      if (!mm) return [{ t: 'line', kind: 'process', raw: t2 }];
      const name = mm[1];
      const arr = mm[2];
      const val = mm[3]?.trim();
      const vtype = base ?? (val ? guessType(val) : 'int');
      this.types.set(name, vtype);
      if (/^\s*\*/.test(piece)) {
        // puntero: se muestra como un proceso (int *p  /  int *p = &x)
        out.push({ t: 'line', kind: 'process', raw: `${kw} *${name}${val !== undefined ? ` = ${val}` : ''}` });
        continue;
      }
      if (arr) {
        if (val) out.push({ t: 'line', kind: 'process', raw: `${kw} ${piece.trim()}` });
        continue;
      }
      if (val === undefined) continue; // declaración sin valor: no genera nodo
      if (val.startsWith('{') || /^(true|false)$/.test(val) || kw === 'bool' || kw === 'boolean') {
        out.push({ t: 'line', kind: 'process', raw: `${name} = ${val}` });
        continue;
      }
      out.push({ t: 'line', kind: 'assign', raw: '', name, vtype, value: val });
    }
    return out;
  }
}

/* ───────────── API ───────────── */

export interface ParsedProgram {
  main: Stmt[];
  functions: FuncDef[];
  warnings: string[];
}

export function parseCode(src: string): ParsedProgram {
  const warnings: string[] = [];
  const { code: noCmt, comments } = extractComments(src);
  const code = noCmt.replace(/^\s*#.*$/gm, '');

  // 1) Todas las funciones definidas (main incluida)
  const defs: RawFn[] = [];
  const globals: string[] = [];
  scanTop(code, defs, globals);

  const fns = new Map<string, FnInfo>();
  defs.filter((d) => d.name !== 'main').forEach((d) => fns.set(d.name, { ret: cleanRet(d.ret), params: d.params }));

  // 2) main (o, si no hay main, todo lo que quede fuera de las funciones)
  const mainDef = defs.find((d) => d.name === 'main');
  let mainSrc = code;
  if (mainDef) mainSrc = mainDef.body;
  else defs.forEach((d) => { mainSrc = mainSrc.replace(d.full, ''); });

  const realGlobals = globals.filter((g) => !/^(import|package|using)\b/.test(g));
  if (mainDef && realGlobals.length) {
    warnings.push('Las variables globales no se dibujan: solo se dibuja el contenido de las funciones.');
  }

  const main = new Parser(mainSrc, warnings, fns, comments).block();
  const last = main[main.length - 1];
  if (last && last.t === 'return' && /^0?$/.test(last.value.trim())) main.pop(); // "return 0;" final de main

  // 3) Cada función con su propio cuerpo
  const functions: FuncDef[] = defs
    .filter((d) => d.name !== 'main')
    .map((d) => {
      const p = new Parser(d.body, warnings, fns, comments);
      const params = /^void$/.test(d.params.trim()) ? '' : d.params.trim();
      params.split(',').forEach((pa) => {
        const mm = pa.trim().match(/^(.*?)\s*\**\s*([A-Za-z_]\w*)\s*(?:\[\s*\])?$/);
        if (mm) p.types.set(mm[2], normType(mm[1].replace(/\b(const|unsigned|signed)\b/g, '').trim()) ?? 'int');
      });
      return { name: d.name, ret: cleanRet(d.ret) || 'void', params, body: p.block() };
    });

  return { main, functions, warnings: [...new Set(warnings)] };
}