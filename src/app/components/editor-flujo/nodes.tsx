// components/editor-flujo/nodes.tsx
'use client';

import { useEffect } from 'react';
import { Handle, Position, useReactFlow, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';

const hs: React.CSSProperties = { background: '#a78bfa', width: 10, height: 10, border: '2px solid #0f172a' };

function Label({ id, value, placeholder = 'escribí aquí' }: { id: string; value?: string; placeholder?: string }) {
  const { updateNodeData } = useReactFlow();
  return (
    <input
      className="nodrag w-full bg-transparent text-center text-sm text-white outline-none placeholder:text-slate-500"
      value={value ?? ''}
      placeholder={placeholder}
      onChange={(e) => updateNodeData(id, { label: e.target.value })}
    />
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

function OutHandles() {
  return (
    <>
      <Handle id="b" type="source" position={Position.Bottom} style={hs} />
      <Handle id="r" type="source" position={Position.Right} style={hs} />
    </>
  );
}

const badge = 'mb-1 text-center text-[9px] uppercase tracking-widest text-slate-400';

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
  const border =
    d.tag === 'init' ? 'border-cyan-400' : d.tag === 'update' ? 'border-amber-400' : 'border-violet-500';
  return (
    <div className={`w-44 rounded-lg border-2 ${border} bg-slate-900 px-3 py-2 shadow-lg`}>
      {d.tag && <div className={badge}>{d.tag === 'init' ? 'Inicialización' : 'Actualización'}</div>}
      <Label id={id} value={d.label} placeholder="ej: i = 0" />
      <InHandles />
      <OutHandles />
    </div>
  );
}

function IONode({ id, data, kind }: { id: string; data: any; kind: 'input' | 'output' }) {
  const color = kind === 'input' ? 'border-sky-400' : 'border-teal-400';
  return (
    <div className="relative w-48">
      <div className={`border-2 ${color} bg-slate-900 px-3 py-2 shadow-lg`} style={{ transform: 'skewX(-14deg)' }}>
        <div style={{ transform: 'skewX(14deg)' }}>
          <div className={badge}>{kind === 'input' ? 'Entrada' : 'Salida'}</div>
          <Label id={id} value={data.label} placeholder={kind === 'input' ? 'variable' : 'valor o "texto"'} />
        </div>
      </div>
      <InHandles />
      <OutHandles />
    </div>
  );
}
export const InputNode = ({ id, data }: NodeProps) => <IONode id={id} data={data} kind="input" />;
export const OutputNode = ({ id, data }: NodeProps) => <IONode id={id} data={data} kind="output" />;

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
      <span className="pointer-events-none absolute -bottom-5 left-1/2 ml-3 text-[10px] text-emerald-300">Sí</span>
      <span className="pointer-events-none absolute -right-5 top-1/2 -mt-5 text-[10px] text-rose-300">No</span>
    </div>
  );
}
// ✅ NUEVO: Nodo Documento (hoja con borde inferior ondulado)
export function DocumentNode({ id, data }: NodeProps) {
  const d = data as any;
  return (
    <div className="relative w-48">
      {/* SVG con forma de documento (onda abajo) */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 200 100"
        preserveAspectRatio="none"
        style={{ overflow: 'visible' }}
      >
        <path
          d="M 0,0 L 200,0 L 200,85 Q 175,95 150,85 Q 125,75 100,85 Q 75,95 50,85 Q 25,75 0,85 Z"
          fill="#0f172a"
          stroke="#06b6d4"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="relative px-3 pt-2 pb-4">
        <div className={badge}>Documento</div>
        <Label id={id} value={d.label} placeholder='ej: "factura.pdf"' />
      </div>
      <InHandles />
      <OutHandles />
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
    <div className="relative w-56 rounded-xl border-2 border-amber-400 bg-slate-900 shadow-lg">
      <div className="px-3 pt-2 text-center text-[9px] uppercase tracking-widest text-amber-300">Switch</div>
      <div className="px-3 pb-2">
        <Label id={id} value={d.label} placeholder="expresión" />
      </div>

      {cases.map((c, i) => (
        <div key={i} className="relative flex items-center gap-2 border-t border-slate-700 px-3 py-1.5">
          <span className="text-xs text-slate-400">case</span>
          <input
            className="nodrag w-full bg-transparent text-sm text-white outline-none"
            value={c}
            onChange={(e) => setCase(i, e.target.value)}
          />
          <Handle id={`case-${i}`} type="source" position={Position.Right} style={hs} />
        </div>
      ))}

      <div className="relative flex items-center border-t border-slate-700 px-3 py-1.5">
        <span className="text-xs text-slate-400">default</span>
        <Handle id="default" type="source" position={Position.Right} style={hs} />
      </div>

      <div className="nodrag flex justify-center gap-2 border-t border-slate-700 px-3 py-1.5">
        <button onClick={addCase} className="rounded bg-slate-800 px-2 text-xs text-slate-200 hover:bg-slate-700">
          + case
        </button>
        <button onClick={removeCase} className="rounded bg-slate-800 px-2 text-xs text-slate-200 hover:bg-slate-700">
          − case
        </button>
      </div>
      <InHandles />
    </div>
  );
}

export const nodeTypes = {
  start: StartNode,
  end: EndNode,
  process: ProcessNode,
  input: InputNode,
  output: OutputNode,
  decision: DecisionNode,
  switch: SwitchNode,
  document: DocumentNode, // ✅ NUEVO
};
