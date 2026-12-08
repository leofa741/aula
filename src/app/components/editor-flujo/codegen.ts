// components/editor-flujo/codegen.ts
// Convierte el grafo (nodos + conexiones) en código estructurado.


export type Lang = 'c' | 'java' | 'python' | 'javascript';

export interface GNode { id: string; type?: string; data: any }
export interface GEdge { id: string; source: string; target: string; sourceHandle?: string | null }

type Line = { t: 'line'; kind: string; raw: string; tag?: string };
type Stmt =
  | Line
  | { t: 'if'; cond: string; then: Stmt[]; else: Stmt[] }
  | { t: 'while'; cond: string; body: Stmt[] }
  | { t: 'dowhile'; cond: string; body: Stmt[] }
  | { t: 'for'; init: string; cond: string; update: string; body: Stmt[] }
  | { t: 'switch'; expr: string; cases: { label: string; body: Stmt[] }[]; def?: Stmt[] };

export const LANG_EXT: Record<Lang, string> = { c: 'c', java: 'java', python: 'py', javascript: 'js' };

/* ───────────── Helpers de traducción ───────────── */

const TYPES = /^(int|float|double|char|long|String|boolean)\s+/;

const toPy = (s: string) =>
  s
    .replace(/&&/g, ' and ')
    .replace(/\|\|/g, ' or ')
    .replace(/!(?!=)/g, 'not ')
    .replace(/\btrue\b/g, 'True')
    .replace(/\bfalse\b/g, 'False')
    .replace(/\b(\w+)\+\+/g, '$1 += 1')
    .replace(/\b(\w+)--/g, '$1 -= 1')
    .replace(/\s{2,}/g, ' ')
    .trim();

// Sentencia sin ';' adaptada al lenguaje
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

function lineText(s: Line, L: Lang): string[] {
  const semi = L === 'python' ? '' : ';';
  const raw = s.raw;

  if (s.kind === 'input') {
    const v = raw || 'x';
    if (L === 'c') return [`scanf("%d", &${v});`];
    if (L === 'java') return [`${v} = sc.nextInt();`];
    if (L === 'python') return [`${v} = int(input())`];
    return [`${v} = parseInt(prompt("${v}"));`];
  }

  if (s.kind === 'output') {
    const e = (raw || '""').replace(/;$/, '');
    // Si el usuario ya escribió la instrucción completa, se respeta
    if (/^(printf|System\.|print\(|console\.)/.test(e)) return [e + semi];
    const isStr = /^".*"$/.test(e);
    if (L === 'c') return [isStr ? `printf(${e.slice(0, -1)}\\n");` : `printf("%d\\n", ${e});`];
    if (L === 'java') return [`System.out.println(${e});`];
    if (L === 'python') return [`print(${toPy(e)})`];
    return [`console.log(${e});`];
  }

    // ✅ Si es documento, lo renderizamos como comentario o salida especial
  if (s.tag === 'document') {
    const doc = raw || 'documento';
    if (L === 'python') return [`# 📄 Generar documento: ${doc}`];
    if (L === 'javascript') return [`// 📄 Generar documento: ${doc}`];
    return [`/* 📄 Generar documento: ${doc} */`];
  }


  // proceso: permite varias sentencias separadas por ';'
  return raw
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => conv(x, L) + semi);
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
          o.push(
            `${p}while True:`,
            ...blk(s.body, ind + 1),
            `${p}    if not (${toPy(s.cond)}):`,
            `${p}        break`
          );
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


/* ───────────── Generador principal ───────────── */

export function generateCode(nodes: GNode[], edges: GEdge[], lang: Lang) {
  const warnings: string[] = [];
  const start = nodes.find((n) => n.type === 'start');
  if (!start) return { code: '// Agregá un nodo "Inicio" para generar código', warnings };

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
  dfs(start.id);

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

      switch (n.type) {
        case 'start':
          cur = nextOf(cur);
          break;

        case 'end':
          return res;

        case 'process':
        case 'input':
        case 'output': {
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
            break;
          }
          res.push({ t: 'line', kind: n.type!, raw: label, tag: n.data?.tag });
          cur = nextOf(cur);
          break;
        }
        // ✅ NUEVO: Nodo Documento
        case 'document': {
          // En la mayoría de lenguajes, un "documento" se traduce como una salida especial
          // o como un comentario. Lo tratamos como output pero con marca especial.
          res.push({ t: 'line', kind: 'output', raw: label, tag: 'document' });
          cur = nextOf(cur);
          break;
        }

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

  const body = walk(start.id, new Set());

  const reachable = new Set(forwardOrder(start.id));
  const loose = nodes.filter((n) => !reachable.has(n.id)).length;
  if (loose) warnings.push(`${loose} nodo(s) no están conectados al Inicio y se ignoran.`);

  // 3) Declaración automática de variables (tipo int)
  const implicit = new Set<string>();
  const declared = new Set<string>();
  let usesInput = false;
  const scan = (raw: string) => {
    const m = raw.trim().match(/^(?:(int|float|double|char|long|String|boolean)\s+)?([A-Za-z_]\w*)\s*=(?!=)/);
    if (m) (m[1] ? declared : implicit).add(m[2]);
  };
  const collect = (ss: Stmt[]) =>
    ss.forEach((s) => {
      switch (s.t) {
        case 'line':
          if (s.kind === 'input') { usesInput = true; implicit.add(s.raw || 'x'); }
          else if (s.kind === 'process') s.raw.split(';').forEach(scan);
          break;
        case 'if': collect(s.then); collect(s.else); break;
        case 'while': case 'dowhile': collect(s.body); break;
        case 'for': scan(s.init); scan(s.update); collect(s.body); break;
        case 'switch': s.cases.forEach((c) => collect(c.body)); collect(s.def ?? []); break;
      }
    });
  collect(body);
  const vars = [...implicit].filter((v) => !declared.has(v));

  // 4) Armar el programa completo
  const lines: string[] = [];
  const decl = (ind: number) => {
    const p = '    '.repeat(ind);
    if (!vars.length) return [];
    if (lang === 'c' || lang === 'java') return [`${p}int ${vars.join(', ')};`];
    if (lang === 'javascript') return [`${p}let ${vars.join(', ')};`];
    return [];
  };

  if (lang === 'c') {
    lines.push('#include <stdio.h>', '', 'int main() {', ...decl(1), ...render(body, lang, 1), '    return 0;', '}');
  } else if (lang === 'java') {
    if (usesInput) lines.push('import java.util.Scanner;', '');
    lines.push('public class Main {', '    public static void main(String[] args) {');
    if (usesInput) lines.push('        Scanner sc = new Scanner(System.in);');
    lines.push(...decl(2), ...render(body, lang, 2), '    }', '}');
  } else {
    lines.push(...decl(0), ...render(body, lang, 0));
  }

  return { code: lines.join('\n'), warnings };
}
