// components/editor-flujo/codegen.ts
// Convierte el grafo (nodos + conexiones) en código estructurado.

export type Lang = 'c' | 'java' | 'python' | 'javascript';

export interface GNode { id: string; type?: string; data: any }
export interface GEdge { id: string; source: string; target: string; sourceHandle?: string | null }

export const LANG_EXT: Record<Lang, string> = { c: 'c', java: 'java', python: 'py', javascript: 'js' };
export const VTYPES = ['int', 'float', 'double', 'char', 'String'];

// Una instrucción simple del diagrama
export type Line = {
  t: 'line';
  kind: 'process' | 'read' | 'assign' | 'output' | 'comment';
  raw: string;        // process / output: texto escrito por el usuario
  tag?: string;       // 'init' | 'update' (para detectar el for)
  name?: string;      // read / assign: nombre de la variable
  vtype?: string;     // read / assign: tipo
  value?: string;     // assign: valor
  fmt?: string;       // output: d | f | s | c
  nl?: boolean;       // output: salto de línea
  declare?: boolean;  // assign: se declara en este mismo lugar
  cstyle?: 'block' | 'line'; // comment: /* ... */  o  // ...
  call?: boolean;     // llamada a una función propia (se dibuja como "proceso predefinido")
};

export type Stmt =
  | Line
  | { t: 'if'; cond: string; then: Stmt[]; else: Stmt[] }
  | { t: 'while'; cond: string; body: Stmt[] }
  | { t: 'dowhile'; cond: string; body: Stmt[] }
  | { t: 'for'; init: string; cond: string; update: string; body: Stmt[] }
  | { t: 'switch'; expr: string; cases: { label: string; body: Stmt[] }[]; def?: Stmt[] }
  | { t: 'return'; value: string };

// Una función definida por el usuario (aparte de main)
export interface FuncDef { name: string; ret: string; params: string; body: Stmt[] }

/* ───────────── Helpers de traducción ───────────── */

const TYPES = /^(int|float|double|char|long|String|boolean)\s+/;

// Aplica una transformación solo fuera de los textos entre comillas
const outsideStrings = (s: string, f: (x: string) => string) =>
  s
    .split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/)
    .map((part, i) => (i % 2 ? part : f(part)))
    .join('');

const toPy = (s: string) =>
  outsideStrings(s, (x) =>
    x
      .replace(/&&/g, ' and ')
      .replace(/\|\|/g, ' or ')
      .replace(/!(?!=)/g, 'not ')
      .replace(/\btrue\b/g, 'True')
      .replace(/\bfalse\b/g, 'False')
      .replace(/\b(\w+)\+\+/g, '$1 += 1')
      .replace(/\b(\w+)--/g, '$1 -= 1')
      .replace(/\s{2,}/g, ' ')
  ).trim();

// Sentencia sin ';' adaptada al lenguaje (para proceso, init y update del for)
function conv(raw: string, L: Lang) {
  let s = raw.trim().replace(/;$/, '');
  const m = s.match(TYPES);
  if (L === 'python') {
    if (m) s = s.slice(m[0].length);
    return toPy(s);
  }
  if (L === 'javascript' && m) s = s.replace(TYPES, 'let ');
  return s;
}

function readText(s: Line, L: Lang): string {
  const n = s.name || 'x';
  const t = s.vtype || 'int';
  if (L === 'c') {
    const f: Record<string, string> = { int: '"%d", &', float: '"%f", &', double: '"%lf", &', char: '" %c", &' };
    return f[t] ? `scanf(${f[t]}${n});` : `scanf("%99s", ${n});`;
  }
  if (L === 'java') {
    const m: Record<string, string> = {
      int: 'sc.nextInt()', float: 'sc.nextFloat()', double: 'sc.nextDouble()', char: 'sc.next().charAt(0)', String: 'sc.next()',
    };
    return `${n} = ${m[t] ?? 'sc.next()'};`;
  }
  if (L === 'python') {
    const m: Record<string, string> = {
      int: 'int(input())', float: 'float(input())', double: 'float(input())', char: 'input()[:1]', String: 'input()',
    };
    return `${n} = ${m[t] ?? 'input()'}`;
  }
  const m: Record<string, string> = {
    int: `parseInt(prompt("${n}"))`, float: `parseFloat(prompt("${n}"))`, double: `parseFloat(prompt("${n}"))`,
    char: `prompt("${n}")[0]`, String: `prompt("${n}")`,
  };
  return `${n} = ${m[t] ?? `prompt("${n}")`};`;
}

function assignText(s: Line, L: Lang): string {
  const n = s.name || 'x';
  const t = s.vtype || 'int';
  const v = (s.value ?? '').trim();
  if (L === 'python') return v ? `${n} = ${toPy(v)}` : '';
  if (L === 'javascript') return s.declare ? `let ${n}${v ? ` = ${v}` : ''};` : v ? `${n} = ${v};` : '';
  if (L === 'java') return s.declare ? `${t} ${n}${v ? ` = ${v}` : ''};` : v ? `${n} = ${v};` : '';
  // C
  if (t === 'String') {
    if (s.declare) return `char ${n}[100]${v ? ` = ${v}` : ''};`;
    return v ? `strcpy(${n}, ${v});` : '';
  }
  return s.declare ? `${t} ${n}${v ? ` = ${v}` : ''};` : v ? `${n} = ${v};` : '';
}

function outText(s: Line, L: Lang): string {
  const e = (s.raw || '""').replace(/;$/, '');
  const nl = s.nl !== false;
  const semi = L === 'python' ? '' : ';';
  // Si el usuario ya escribió la instrucción completa, se respeta
  if (/^(printf|System\.|print\(|console\.)/.test(e)) return e + semi;
  const isStr = /^".*"$/.test(e);
  const fmt = ({ d: '%d', f: '%f', s: '%s', c: '%c' } as Record<string, string>)[s.fmt || 'd'] ?? '%d';
  if (L === 'c') {
    if (isStr) return `printf(${nl ? e.slice(0, -1) + '\\n"' : e});`;
    return `printf("${fmt}${nl ? '\\n' : ''}", ${e});`;
  }
  if (L === 'java') return nl ? `System.out.println(${e});` : `System.out.print(${e});`;
  if (L === 'python') return `print(${toPy(e)}${nl ? '' : ', end=""'})`;
  return nl ? `console.log(${e});` : `process.stdout.write(String(${e}));`;
}

// Los comentarios de bloque se conservan tal cual los escribió el usuario
function commentText(s: Line, L: Lang): string[] {
  const txt = s.raw;
  if (!txt.trim()) return [];
  if (L === 'python') return txt.split('\n').map((l) => (l.trim() ? '# ' + l.trim() : '#'));
  if (s.cstyle === 'line') return txt.split('\n').map((l) => (l.trim() ? '// ' + l.trim() : '//'));
  if (!txt.includes('\n')) return [`/* ${txt.trim()} */`];
  return [/^\s/.test(txt) ? `/*${txt}*/` : `/*\n${txt}\n*/`];
}

function lineText(s: Line, L: Lang): string[] {
  const semi = L === 'python' ? '' : ';';
  switch (s.kind) {
    case 'read': return [readText(s, L)];
    case 'assign': { const t = assignText(s, L); return t ? [t] : []; }
    case 'output': return [outText(s, L)];
    case 'comment': return commentText(s, L);
    default:
      return s.raw
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => conv(x, L) + semi);
  }
}

/* ───────────── Render del árbol a texto ───────────── */

function render(stmts: Stmt[], L: Lang, ind: number): string[] {
  const py = L === 'python';
  const p = '    '.repeat(ind);
  const o: string[] = [];
  const blk = (b: Stmt[], i: number) => {
    const r = render(b, L, i);
    if (!r.length && py) r.push('    '.repeat(i) + 'pass');
    return r;
  };

  for (const s of stmts) {
    switch (s.t) {
      case 'line':
        lineText(s, L).forEach((l) => o.push(p + l));
        break;

      case 'if':
        if (py) {
          o.push(`${p}if ${toPy(s.cond)}:`, ...blk(s.then, ind + 1));
          if (s.else.length) o.push(`${p}else:`, ...blk(s.else, ind + 1));
        } else {
          o.push(`${p}if (${s.cond}) {`, ...render(s.then, L, ind + 1));
          if (s.else.length) o.push(`${p}} else {`, ...render(s.else, L, ind + 1));
          o.push(`${p}}`);
        }
        break;

      case 'while':
        if (py) o.push(`${p}while ${toPy(s.cond)}:`, ...blk(s.body, ind + 1));
        else o.push(`${p}while (${s.cond}) {`, ...render(s.body, L, ind + 1), `${p}}`);
        break;

      case 'dowhile':
        if (py) {
          o.push(`${p}while True:`, ...blk(s.body, ind + 1), `${p}    if not (${toPy(s.cond)}):`, `${p}        break`);
        } else {
          o.push(`${p}do {`, ...render(s.body, L, ind + 1), `${p}} while (${s.cond});`);
        }
        break;

      case 'for':
        if (py) {
          o.push(
            `${p}${conv(s.init, L)}`,
            `${p}while ${toPy(s.cond)}:`,
            ...render(s.body, L, ind + 1),
            `${p}    ${conv(s.update, L)}`
          );
        } else {
          o.push(
            `${p}for (${conv(s.init, L)}; ${s.cond}; ${conv(s.update, L)}) {`,
            ...render(s.body, L, ind + 1),
            `${p}}`
          );
        }
        break;

      case 'return':
        o.push(`${p}return${s.value ? ' ' + (py ? toPy(s.value) : s.value) : ''}${py ? '' : ';'}`);
        break;

      case 'switch':
        if (py) {
          s.cases.forEach((c, i) =>
            o.push(`${p}${i ? 'elif' : 'if'} ${toPy(s.expr)} == ${c.label}:`, ...blk(c.body, ind + 1))
          );
          if (s.def) {
            if (s.cases.length) o.push(`${p}else:`, ...blk(s.def, ind + 1));
            else o.push(...render(s.def, L, ind));
          }
        } else {
          o.push(`${p}switch (${s.expr}) {`);
          s.cases.forEach((c) => {
            o.push(`${p}    case ${c.label}:`, ...render(c.body, L, ind + 2), `${p}        break;`);
          });
          if (s.def) o.push(`${p}    default:`, ...render(s.def, L, ind + 2), `${p}        break;`);
          o.push(`${p}}`);
        }
        break;
    }
  }
  return o;
}

/* ───────────── Declaración de variables ───────────── */

// Decide qué variables se declaran "en el lugar" (asignaciones del nivel principal)
// y cuáles arriba de todo (leídas por teclado, asignadas dentro de ciclos, etc.)
function planDeclarations(body: Stmt[], known: string[] = []) {
  const seen = new Set<string>(known);
  const implicit = new Set<string>();
  const top = new Map<string, string>();
  let usesString = false;
  let usesInput = false;

  const scanRaw = (raw: string) =>
    raw.split(';').forEach((part) => {
      const pm = part.trim().match(/^(?:int|float|double|char|long|String|boolean)\s*\*+\s*([A-Za-z_]\w*)/);
      if (pm) { seen.add(pm[1]); return; }
      const m = part.trim().match(/^(?:(int|float|double|char|long|String|boolean)\s+)?([A-Za-z_]\w*)\s*=(?!=)/);
      if (!m) return;
      if (m[1]) { seen.add(m[2]); return; }
      if (!seen.has(m[2])) { seen.add(m[2]); implicit.add(m[2]); top.set(m[2], 'int'); }
    });

  const mark = (s: Line, inlineOk: boolean) => {
    const n = s.name || 'x';
    const t = s.vtype || 'int';
    if (t === 'String') usesString = true;
    if (!seen.has(n)) {
      seen.add(n);
      if (inlineOk) s.declare = true;
      else top.set(n, t);
    } else if (implicit.has(n)) {
      top.set(n, t);
      implicit.delete(n);
    }
  };

  const visit = (ss: Stmt[], depth: number) =>
    ss.forEach((s) => {
      switch (s.t) {
        case 'line':
          if (s.kind === 'read') { usesInput = true; mark(s, false); }
          else if (s.kind === 'assign') mark(s, depth === 0);
          else if (s.kind === 'process') scanRaw(s.raw);
          break;
        case 'if': visit(s.then, depth + 1); visit(s.else, depth + 1); break;
        case 'while': case 'dowhile': visit(s.body, depth + 1); break;
        case 'for': scanRaw(s.init); scanRaw(s.update); visit(s.body, depth + 1); break;
        case 'switch': s.cases.forEach((c) => visit(c.body, depth + 1)); visit(s.def ?? [], depth + 1); break;
      }
    });
  visit(body, 0);
  return { top, usesString, usesInput };
}

const JAVA_DEF: Record<string, string> = { int: '0', float: '0f', double: '0.0', char: "'\\0'", String: '""' };

function declLines(top: Map<string, string>, L: Lang, ind: number): string[] {
  const p = '    '.repeat(ind);
  if (!top.size || L === 'python') return [];
  if (L === 'javascript') return [`${p}let ${[...top.keys()].join(', ')};`];
  const byType = new Map<string, string[]>();
  top.forEach((t, n) => {
    if (!byType.has(t)) byType.set(t, []);
    byType.get(t)!.push(n);
  });
  const out: string[] = [];
  byType.forEach((names, t) => {
    if (L === 'c' && t === 'String') names.forEach((n) => out.push(`${p}char ${n}[100];`));
    else if (L === 'java') out.push(`${p}${t} ${names.map((n) => `${n} = ${JAVA_DEF[t] ?? '0'}`).join(', ')};`);
    else out.push(`${p}${t} ${names.join(', ')};`);
  });
  return out;
}

/* ───────────── Nodo → instrucción ───────────── */

// Tipos de nodo que representan una instrucción simple
const LINE_TYPES = new Set(['comentario', 'process', 'call', 'variable', 'entrada', 'salida', 'documento']);

function nodeToLine(n: GNode): Line {
  const d = n.data ?? {};
  const label = String(d.label ?? '').trim();
  const name = String(d.name ?? '').trim() || 'x';
  const vtype = String(d.vtype ?? 'int');
  const value = String(d.value ?? '').trim();

  switch (n.type) {
    case 'comentario':
      return { t: 'line', kind: 'comment', raw: String(d.label ?? ''), cstyle: d.style === 'line' ? 'line' : 'block' };
    case 'variable':
      return { t: 'line', kind: 'assign', raw: '', name, vtype, value };
    case 'entrada': {
      const mode = d.mode ?? 'teclado';
      if (mode === 'valor') return { t: 'line', kind: 'assign', raw: '', name, vtype, value };
      if (mode === 'libre') return { t: 'line', kind: 'process', raw: label };
      return { t: 'line', kind: 'read', raw: '', name, vtype };
    }
    case 'salida':
    case 'documento':
      return { t: 'line', kind: 'output', raw: label, fmt: d.fmt ?? 'd', nl: d.nl !== false };
    default:
      return { t: 'line', kind: 'process', raw: label, tag: d.tag };
  }
}

/* ───────────── Generador principal ───────────── */

// Dos conectores con la misma letra: lo que llega al que no tiene salida continúa en el que sí la tiene
function withConnectors(nodes: GNode[], edges: GEdge[]): GEdge[] {
  const cons = nodes.filter((n) => n.type === 'conector');
  if (!cons.length) return edges;
  const hasOut = new Set(edges.map((e) => e.source));
  const hasIn = new Set(edges.map((e) => e.target));
  const lab = (n: GNode) => String(n.data?.label ?? '').trim();
  const extra: GEdge[] = [];
  for (const a of cons) {
    if (hasOut.has(a.id) || !hasIn.has(a.id) || !lab(a)) continue;
    for (const b of cons) {
      if (b.id === a.id || lab(b) !== lab(a) || !hasOut.has(b.id)) continue;
      extra.push({ id: `virt-${a.id}-${b.id}`, source: a.id, target: b.id, sourceHandle: 'b' });
    }
  }
  return [...edges, ...extra];
}

export function generateCode(nodes: GNode[], edgesIn: GEdge[], lang: Lang) {
  const edges = withConnectors(nodes, edgesIn);
  const warnings: string[] = [];
  const start = nodes.find((n) => n.type === 'start');
  const fnNodes = nodes.filter((n) => n.type === 'funcion');
  if (!start && !fnNodes.length) return { code: '// Agregá un nodo "Inicio" para generar código', warnings };
  const roots = [...(start ? [start] : []), ...fnNodes];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map<string, GEdge[]>();
  edges.forEach((e) => {
    if (!out.has(e.source)) out.set(e.source, []);
    out.get(e.source)!.push(e);
  });

  // 1) Detectar aristas de retorno (las que cierran un ciclo)
  const back = new Set<string>();
  const state = new Map<string, number>();
  const dfs = (id: string) => {
    state.set(id, 1);
    for (const e of out.get(id) ?? []) {
      const st = state.get(e.target);
      if (st === 1) back.add(e.id);
      else if (!st) dfs(e.target);
    }
    state.set(id, 2);
  };
  roots.forEach((r) => { if (!state.get(r.id)) dfs(r.id); });

  const backIn = new Map<string, GEdge[]>();
  edges.forEach((e) => {
    if (back.has(e.id)) {
      if (!backIn.has(e.target)) backIn.set(e.target, []);
      backIn.get(e.target)!.push(e);
    }
  });

  const nextOf = (id: string, handle?: string) => {
    const es = out.get(id) ?? [];
    return (handle ? es.find((x) => x.sourceHandle === handle) : es[0])?.target;
  };

  // Nodos alcanzables sin seguir aristas de retorno (BFS)
  const forwardOrder = (from: string) => {
    const seen = new Set([from]);
    const q = [from];
    const order: string[] = [];
    while (q.length) {
      const c = q.shift()!;
      order.push(c);
      for (const e of out.get(c) ?? []) {
        if (back.has(e.id) || seen.has(e.target)) continue;
        seen.add(e.target);
        q.push(e.target);
      }
    }
    return order;
  };

  const reaches = (from: string, to: string) => {
    const seen = new Set<string>();
    const st = [from];
    while (st.length) {
      const c = st.pop()!;
      if (c === to) return true;
      if (seen.has(c)) continue;
      seen.add(c);
      (out.get(c) ?? []).forEach((e) => st.push(e.target));
    }
    return false;
  };

  // Primer nodo donde se vuelven a juntar varias ramas
  const findMerge = (ts: (string | undefined)[]) => {
    const t = ts.filter(Boolean) as string[];
    if (t.length < 2) return undefined;
    const orders = t.map(forwardOrder);
    const sets = orders.map((o) => new Set(o));
    return orders[0].find((n) => sets.every((s) => s.has(n)));
  };

  // 2) Recorrido estructurado
  const handled = new Set<string>();

  const walk = (startId: string | undefined, stop: Set<string>): Stmt[] => {
    const res: Stmt[] = [];
    const seen = new Set<string>();
    let cur = startId;

    while (cur && !stop.has(cur)) {
      if (seen.has(cur)) {
        warnings.push('Hay un ciclo que no se pudo interpretar (usá una Decisión como condición del ciclo).');
        break;
      }
      seen.add(cur);
      const n = byId.get(cur);
      if (!n) break;
      const label = String(n.data?.label ?? '').trim();

      if (LINE_TYPES.has(n.type ?? '')) {
        // ¿Es el inicio de un DO-WHILE? (una decisión vuelve a este nodo)
        const dw = (backIn.get(cur) ?? []).find((e) => byId.get(e.source)?.type === 'decision');
        if (dw && !handled.has(cur)) {
          handled.add(cur);
          const d = byId.get(dw.source)!;
          const dl = String(d.data?.label ?? '').trim() || 'true';
          const body = walk(cur, new Set([...stop, d.id]));
          const exit = (out.get(d.id) ?? []).find((e) => e.id !== dw.id)?.target;
          res.push({ t: 'dowhile', cond: dw.sourceHandle === 'no' ? `!(${dl})` : dl, body });
          cur = exit;
          continue;
        }
        res.push(nodeToLine(n));
        cur = nextOf(cur);
        continue;
      }

      switch (n.type) {
        case 'start':
        case 'funcion':
        case 'conector':
          cur = nextOf(cur);
          break;

        case 'end':
          return res;

        case 'retorno':
          res.push({ t: 'return', value: label });
          return res;

        case 'decision': {
          const yes = nextOf(cur, 'yes');
          const no = nextOf(cur, 'no');
          const cond = label || 'true';

          // ¿Es la condición de un WHILE / FOR?
          if ((backIn.get(cur) ?? []).length > 0) {
            const bodyIsYes = yes ? reaches(yes, cur) : false;
            const bodyIsNo = !bodyIsYes && no ? reaches(no, cur) : false;
            if (bodyIsYes || bodyIsNo) {
              const bodyStart = bodyIsYes ? yes : no;
              const exit = bodyIsYes ? no : yes;
              const body = walk(bodyStart, new Set([...stop, cur]));
              const c = bodyIsYes ? cond : `!(${cond})`;

              // FOR = nodo "Inicialización" justo antes + nodo "Actualización" al final del cuerpo
              const last = body[body.length - 1];
              const prev = res[res.length - 1];
              if (last?.t === 'line' && last.tag === 'update' && prev?.t === 'line' && prev.tag === 'init') {
                body.pop();
                res.pop();
                res.push({ t: 'for', init: prev.raw, cond: c, update: last.raw, body });
              } else {
                res.push({ t: 'while', cond: c, body });
              }
              cur = exit;
              break;
            }
          }

          // IF / ELSE normal
          if (!yes || !no) warnings.push(`La decisión "${cond}" no tiene conectadas las salidas Sí y No.`);
          const merge = findMerge([yes, no]);
          const st2 = new Set(stop);
          if (merge) st2.add(merge);
          res.push({ t: 'if', cond, then: walk(yes, st2), else: walk(no, st2) });
          cur = merge;
          break;
        }

        case 'switch': {
          const cases: string[] = n.data?.cases ?? [];
          const targets = [...cases.map((_, i) => nextOf(cur!, `case-${i}`)), nextOf(cur, 'default')];
          const merge = findMerge(targets);
          const st = new Set(stop);
          if (merge) st.add(merge);
          const cs = cases.map((c, i) => ({ label: c, body: walk(targets[i], st) }));
          const def = targets[cases.length] ? walk(targets[cases.length], st) : undefined;
          res.push({ t: 'switch', expr: label || 'x', cases: cs, def });
          cur = merge;
          break;
        }

        default:
          cur = nextOf(cur);
      }
    }
    return res;
  };

  const body: Stmt[] = start ? walk(start.id, new Set()) : [];
  const funcs: FuncDef[] = fnNodes.map((f) => ({
    name: String(f.data?.name ?? '').trim() || 'funcion',
    ret: String(f.data?.ret ?? 'void').trim() || 'void',
    params: String(f.data?.params ?? '').trim(),
    body: walk(f.id, new Set()),
  }));

  const reachable = new Set(roots.flatMap((r) => forwardOrder(r.id)));
  const loose = nodes.filter((n) => !reachable.has(n.id)).length;
  if (loose) warnings.push(`${loose} nodo(s) no están conectados a un Inicio o a una Función y se ignoran.`);

  // 3) Declaración de variables (main y cada función por separado)
  const mainPlan = planDeclarations(body);
  const plans = funcs.map((f) => planDeclarations(f.body, paramNames(f.params)));
  const usesString = mainPlan.usesString || plans.some((p) => p.usesString);
  const usesInput = mainPlan.usesInput || plans.some((p) => p.usesInput);

  // 4) Armar el programa completo
  const lines: string[] = [];

  if (lang === 'c') {
    const mainLines = [...declLines(mainPlan.top, lang, 1), ...render(body, lang, 1)];
    const fnLines = funcs.map((f, i) => funcLines(f, plans[i], lang));
    const all = [...mainLines, ...fnLines.flat()].join('\n');
    lines.push('#include <stdio.h>');
    if (/\b(rand|srand|malloc|free|atoi|exit)\s*\(/.test(all)) lines.push('#include <stdlib.h>');
    if (usesString || /\b(strcpy|strlen|strcmp|strcat)\s*\(/.test(all)) lines.push('#include <string.h>');
    if (/\btime\s*\(/.test(all)) lines.push('#include <time.h>');
    if (/\b(sqrt|pow|sin|cos|fabs|floor|ceil)\s*\(/.test(all)) lines.push('#include <math.h>');
    lines.push('');
    if (funcs.length) lines.push(...funcs.map((f) => `${f.ret} ${f.name}(${f.params});`), '');
    lines.push('int main() {', ...mainLines, '    return 0;', '}');
    fnLines.forEach((fl) => lines.push('', ...fl));
  } else if (lang === 'java') {
    lines.push(...(usesInput ? ['import java.util.Scanner;', ''] : []), 'public class Main {');
    if (usesInput && funcs.length) lines.push('    static Scanner sc = new Scanner(System.in);', '');
    lines.push('    public static void main(String[] args) {');
    if (usesInput && !funcs.length) lines.push('        Scanner sc = new Scanner(System.in);');
    lines.push(...declLines(mainPlan.top, lang, 2), ...render(body, lang, 2), '    }');
    funcs.forEach((f, i) => lines.push('', ...funcLines(f, plans[i], lang)));
    lines.push('}');
  } else if (lang === 'python') {
    funcs.forEach((f, i) => lines.push(...funcLines(f, plans[i], lang), ''));
    lines.push(...render(body, lang, 0));
  } else {
    funcs.forEach((f, i) => lines.push(...funcLines(f, plans[i], lang), ''));
    lines.push(...declLines(mainPlan.top, lang, 0), ...render(body, lang, 0));
  }

  return { code: lines.join('\n'), warnings };
}

/* ───────────── Funciones ───────────── */

// "int cual, int *z"  →  ["cual", "z"]
function paramNames(raw: string): string[] {
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.match(/([A-Za-z_]\w*)\s*(?:\[\s*\])?\s*$/)?.[1] ?? p);
}

// Java no tiene punteros: se quitan los * y &
function javaParams(raw: string): string {
  return raw
    .split(',')
    .map((p) => p.replace(/[*&]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(', ');
}

function funcLines(f: FuncDef, plan: ReturnType<typeof planDeclarations>, L: Lang): string[] {
  const names = paramNames(f.params);
  if (L === 'python') {
    const b = render(f.body, L, 1);
    if (!b.length) b.push('    pass');
    return [`def ${f.name}(${names.join(', ')}):`, ...b];
  }
  if (L === 'javascript') {
    return [`function ${f.name}(${names.join(', ')}) {`, ...declLines(plan.top, L, 1), ...render(f.body, L, 1), '}'];
  }
  if (L === 'java') {
    const ret = f.ret.replace(/\*/g, '').trim() || 'void';
    return [
      `    static ${ret} ${f.name}(${javaParams(f.params)}) {`,
      ...declLines(plan.top, L, 2),
      ...render(f.body, L, 2),
      '    }',
    ];
  }
  return [`${f.ret} ${f.name}(${f.params}) {`, ...declLines(plan.top, L, 1), ...render(f.body, L, 1), '}'];
}