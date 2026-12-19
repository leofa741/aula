// components/editor-flujo/nodes.tsx
'use client';

import { useEffect } from 'react';
import { Handle, Position, useReactFlow, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';

/*
  IMPORTANTE: los tipos de nodo NO se llaman "input", "output" ni "default",
  porque React Flow aplica a esos nombres un estilo propio (la caja blanca de fondo).
*/

const VTYPES = ['int', 'float', 'double', 'char', 'String'];

const hs: React.CSSProperties = { background: '#a78bfa', width: 10, height: 10, border: '2px solid #0f172a' };
const inputCls = 'nodrag min-w-0 bg-transparent text-center text-sm text-white outline-none placeholder:text-slate-500';
const selectCls = 'nodrag rounded bg-slate-800 px-1 py-0.5 text-[11px] text-slate-100 outline-none';
const badge = 'mb-1 text-center text-[9px] uppercase tracking-widest text-slate-400';

function useSet(id: string) {
  const { updateNodeData } = useReactFlow();
  return (patch: Record<string, unknown>) => updateNodeData(id, patch);
}

function Label({ id, value, placeholder = 'escribí aquí' }: { id: string; value?: string; placeholder?: string }) {
  const set = useSet(id);
  return (
    <input
      className={`${inputCls} w-full`}
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => set({ label: e.target.value })}
    />
  );
}

function TypeSelect({ id, value }: { id: string; value?: string }) {
  const set = useSet(id);
  return (
    <select className={selectCls} value={value ?? 'int'} onChange={(e) => set({ vtype: e.target.value })}>
      {VTYPES.map((t) => (
        <option key={t} value={t}>{t}</option>
      ))}
    </select>
  );
}

// tipo  nombre = valor
function AssignFields({ id, d }: { id: string; d: any }) {
  const set = useSet(id);
  return (
    <div className="flex items-center gap-1">
      <TypeSelect id={id} value={d.vtype} />
      <input className={`${inputCls} w-14`} value={d.name ?? ''} placeholder="var" onChange={(e) => set({ name: e.target.value })} />
      <span className="text-slate-400">=</span>
      <input className={`${inputCls} flex-1`} value={d.value ?? ''} placeholder="valor" onChange={(e) => set({ value: e.target.value })} />
    </div>
  );
}

// tipo  nombre   (lee del teclado)
function ReadFields({ id, d }: { id: string; d: any }) {
  const set = useSet(id);
  return (
    <div className="flex items-center gap-1">
      <TypeSelect id={id} value={d.vtype} />
      <input className={`${inputCls} flex-1`} value={d.name ?? ''} placeholder="variable" onChange={(e) => set({ name: e.target.value })} />
    </div>
  );
}

// valor a mostrar + formato + salto de línea
function OutputFields({ id, d }: { id: string; d: any }) {
  const set = useSet(id);
  return (
    <>
      <Label id={id} value={d.label} placeholder='variable o "texto"' />
      <div className="nodrag mt-1 flex items-center justify-center gap-2 text-[10px] text-slate-400">
        <select className={selectCls} value={d.fmt ?? 'd'} onChange={(e) => set({ fmt: e.target.value })}>
          <option value="d">Entero</option>
          <option value="f">Decimal</option>
          <option value="s">Texto</option>
          <option value="c">Carácter</option>
        </select>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={d.nl !== false} onChange={(e) => set({ nl: e.target.checked })} />
          salto
        </label>
      </div>
    </>
  );
}

function InHandles() {
  return (
    <>
      <Handle id="t" type="target" position={Position.Top} style={hs} />
      <Handle id="l" type="target" position={Position.Left} style={hs} />
    </>
  );
}

function OutHandles({ bottom }: { bottom?: string }) {
  return (
    <>
      <Handle id="b" type="source" position={Position.Bottom} style={bottom ? { ...hs, bottom } : hs} />
      <Handle id="r" type="source" position={Position.Right} style={hs} />
    </>
  );
}

/* ───────────── Nodos ───────────── */

export function StartNode() {
  return (
    <div className="rounded-full border-2 border-emerald-400 bg-emerald-500/10 px-6 py-2 text-sm font-semibold text-emerald-200">
      Inicio
      <Handle id="b" type="source" position={Position.Bottom} style={hs} />
    </div>
  );
}

export function EndNode() {
  return (
    <div className="rounded-full border-2 border-rose-400 bg-rose-500/10 px-6 py-2 text-sm font-semibold text-rose-200">
      Fin
      <InHandles />
    </div>
  );
}

export function ProcessNode({ id, data }: NodeProps) {
  const d = data as any;
  const border = d.tag === 'init' ? 'border-cyan-400' : d.tag === 'update' ? 'border-amber-400' : 'border-violet-500';
  return (
    <div className={`w-44 rounded-lg border-2 ${border} bg-slate-900 px-3 py-2 shadow-lg`}>
      {d.tag && <div className={badge}>{d.tag === 'init' ? 'Inicialización' : 'Actualización'}</div>}
      <Label id={id} value={d.label} placeholder="ej: suma = suma + i" />
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Rectángulo para declarar / asignar una variable con tipo y valor
export function VariableNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="w-56 rounded-lg border-2 border-cyan-400 bg-slate-900 px-3 py-2 shadow-lg">
      <div className={badge}>Variable</div>
      <AssignFields id={id} d={d} />
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Paralelogramo: tú eliges qué hace (leer del teclado / asignar un valor / código libre)
export function EntradaNode({ id, data }: NodeProps) {
  const d = data as any;
  const set = useSet(id);
  const mode = d.mode ?? 'teclado';
  return (
    <div className="relative w-[260px]">
      <div className="border-2 border-sky-400 bg-slate-900 px-5 py-2 shadow-lg" style={{ transform: 'skewX(-14deg)' }}>
        <div style={{ transform: 'skewX(14deg)' }}>
          <div className={badge}>Entrada</div>
          <select className={`${selectCls} mb-1 w-full`} value={mode} onChange={(e) => set({ mode: e.target.value })}>
            <option value="teclado">Leer del teclado</option>
            <option value="valor">Asignar un valor</option>
            <option value="libre">Código libre</option>
          </select>
          {mode === 'teclado' && <ReadFields id={id} d={d} />}
          {mode === 'valor' && <AssignFields id={id} d={d} />}
          {mode === 'libre' && <Label id={id} value={d.label} placeholder="código a ejecutar" />}
        </div>
      </div>
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Paralelogramo de salida
export function SalidaNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative w-[240px]">
      <div className="border-2 border-teal-400 bg-slate-900 px-5 py-2 shadow-lg" style={{ transform: 'skewX(-14deg)' }}>
        <div style={{ transform: 'skewX(14deg)' }}>
          <div className={badge}>Salida</div>
          <OutputFields id={id} d={d} />
        </div>
      </div>
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Documento: hoja con la base ondulada
export function DocumentoNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative h-[116px] w-[240px]">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 60" preserveAspectRatio="none">
        <path
          d="M2,2 H98 V48 C82,40 68,40 50,48 C32,56 18,56 2,48 Z"
          fill="#0f172a"
          stroke="#fbbf24"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="absolute inset-x-5 bottom-8 top-2 flex flex-col justify-center">
        <div className={badge}>Documento</div>
        <OutputFields id={id} d={d} />
      </div>
      <InHandles />
      <OutHandles bottom="14%" />
    </div>
  );
}

export function DecisionNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative h-28 w-48">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon
          points="50,2 98,50 50,98 2,50"
          fill="#0f172a"
          stroke="#f472b6"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center px-10">
        <Label id={id} value={d.label} placeholder="condición" />
      </div>
      <InHandles />
      <Handle id="yes" type="source" position={Position.Bottom} style={hs} />
      <Handle id="no" type="source" position={Position.Right} style={hs} />
    </div>
  );
}

export function SwitchNode({ id, data }: NodeProps) {
  const d = data as any;
  const cases: string[] = d.cases ?? [];
  const { updateNodeData, setEdges } = useReactFlow();
  const updateInternals = useUpdateNodeInternals();

  useEffect(() => {
    updateInternals(id);
  }, [cases.length, id, updateInternals]);

  const setCase = (i: number, v: string) => updateNodeData(id, { cases: cases.map((c, j) => (j === i ? v : c)) });
  const addCase = () => updateNodeData(id, { cases: [...cases, String(cases.length + 1)] });
  const removeCase = () => {
    if (!cases.length) return;
    const last = `case-${cases.length - 1}`;
    setEdges((es) => es.filter((e) => !(e.source === id && e.sourceHandle === last)));
    updateNodeData(id, { cases: cases.slice(0, -1) });
  };

  return (
    <div
      className="relative rounded-xl border-2 border-amber-400 bg-slate-900 shadow-lg"
      style={{ width: Math.max(224, (cases.length + 1) * 60) }}
    >
      <div className="px-3 pt-2 text-center text-[9px] uppercase tracking-widest text-amber-300">Switch</div>
      <div className="px-3 pb-2">
        <Label id={id} value={d.label} placeholder="expresión" />
      </div>

      {cases.map((c, i) => (
        <div key={i} className="flex items-center gap-2 border-t border-slate-700 px-3 py-1.5">
          <span className="text-xs text-slate-400">case</span>
          <input
            className={`${inputCls} w-full !text-left`}
            value={c}
            onChange={(e) => setCase(i, e.target.value)}
          />
        </div>
      ))}

      <div className="nodrag flex justify-center gap-2 border-t border-slate-700 px-3 py-1.5">
        <button onClick={addCase} className="rounded bg-slate-800 px-2 text-xs text-slate-200 hover:bg-slate-700">
          + case
        </button>
        <button onClick={removeCase} className="rounded bg-slate-800 px-2 text-xs text-slate-200 hover:bg-slate-700">
          − case
        </button>
      </div>

      {/* Salidas: una por case + default, sobre el borde inferior */}
      <div className="flex border-t border-slate-700">
        {cases.map((c, i) => (
          <div key={i} className="relative flex-1 truncate py-1 text-center text-[10px] text-amber-200">
            {c || '·'}
            <Handle id={`case-${i}`} type="source" position={Position.Bottom} style={hs} />
          </div>
        ))}
        <div className="relative flex-1 py-1 text-center text-[10px] text-slate-400">
          default
          <Handle id="default" type="source" position={Position.Bottom} style={hs} />
        </div>
      </div>
      <InHandles />
    </div>
  );
}

// Llamada a una función propia: "proceso predefinido" (rectángulo con barras laterales)
export function CallNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative w-56 rounded-lg border-2 border-orange-400 bg-slate-900 px-6 py-2 shadow-lg">
      <span className="absolute inset-y-0 left-3 w-px bg-orange-400" />
      <span className="absolute inset-y-0 right-3 w-px bg-orange-400" />
      <div className={badge}>Llamada a función</div>
      <Label id={id} value={d.label} placeholder="ej: suma(a, b)" />
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Inicio de una función: tipo, nombre y parámetros
export function FuncionNode({ id, data }: NodeProps) {
  const d = data as any;
  const set = useSet(id);
  return (
    <div className="w-[330px] rounded-2xl border-2 border-indigo-400 bg-indigo-500/10 px-4 py-2 shadow-lg">
      <div className={badge}>Función</div>
      <div className="flex items-center gap-1">
        <input className={`${inputCls} w-14`} value={d.ret ?? ''} placeholder="tipo" onChange={(e) => set({ ret: e.target.value })} />
        <input className={`${inputCls} w-24 font-semibold`} value={d.name ?? ''} placeholder="nombre" onChange={(e) => set({ name: e.target.value })} />
        <span className="text-slate-400">(</span>
        <input className={`${inputCls} flex-1`} value={d.params ?? ''} placeholder="int a, int b" onChange={(e) => set({ params: e.target.value })} />
        <span className="text-slate-400">)</span>
      </div>
      <Handle id="b" type="source" position={Position.Bottom} style={hs} />
    </div>
  );
}

// Fin de una función con valor devuelto
export function RetornoNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="flex w-[150px] items-center gap-2 rounded-full border-2 border-rose-400 bg-rose-500/10 px-4 py-2">
      <span className="text-sm font-semibold text-rose-200">return</span>
      <Label id={id} value={d.label} placeholder="valor" />
      <InHandles />
    </div>
  );
}

// Comentario / nota: símbolo con la llave { } de la anotación
export function ComentarioNode({ id, data }: NodeProps) {
  const d = data as any;
  const set = useSet(id);
  const text: string = d.label ?? '';
  const rows = Math.min(12, Math.max(2, text.split('\n').length));
  return (
    <div className="relative w-[260px] rounded-md border border-dashed border-amber-400/50 bg-slate-900/70 py-2 pl-7 pr-3 shadow-lg">
      <svg className="absolute left-1 top-1 w-3" style={{ height: 'calc(100% - 8px)' }} viewBox="0 0 10 100" preserveAspectRatio="none">
        <path d="M10,1 C3,1 6,48 0,50 C6,52 3,99 10,99" fill="none" stroke="#fbbf24" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[9px] uppercase tracking-widest text-amber-300">Comentario</span>
        <select className={selectCls} value={d.style ?? 'block'} onChange={(e) => set({ style: e.target.value })}>
          <option value="block">/* … */</option>
          <option value="line">// …</option>
        </select>
      </div>
      <textarea
        className="nodrag nowheel w-full resize-none bg-transparent font-mono text-[11px] leading-snug text-amber-100 outline-none placeholder:text-slate-500"
        rows={rows}
        value={text}
        placeholder="Escribí una nota o código comentado…"
        spellCheck={false}
        onChange={(e) => set({ label: e.target.value })}
      />
      <InHandles />
      <OutHandles />
    </div>
  );
}

// Conector dentro de la página: dos círculos con la misma letra continúan el diagrama
export function ConectorNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 border-teal-400 bg-slate-900 shadow-lg">
      <Label id={id} value={d.label} placeholder="A" />
      <InHandles />
      <OutHandles />
    </div>
  );
}

export const nodeTypes = {
  start: StartNode,
  end: EndNode,
  process: ProcessNode,
  comentario: ComentarioNode,
  conector: ConectorNode,
  call: CallNode,
  funcion: FuncionNode,
  retorno: RetornoNode,
  variable: VariableNode,
  entrada: EntradaNode,
  salida: SalidaNode,
  documento: DocumentoNode,
  decision: DecisionNode,
  switch: SwitchNode,
};