'use client';

import { useEffect, useState } from 'react';
import { FaCheckCircle, FaExclamationTriangle, FaTimesCircle } from 'react-icons/fa';

interface Detalle { modulo: string; nombre: string; desde: string | null; hasta: string | null; diasRestantes: number; activo: boolean; estado: 'activa' | 'por_vencer' | 'vencida' }

const fecha = (d: string | null) => (d ? new Date(d).toLocaleDateString('es-AR') : '—');
const tone = {
  activa: { border: 'border-emerald-500/50', text: 'text-emerald-400', chip: 'bg-emerald-500/10 border-emerald-500/30', icon: <FaCheckCircle className="w-4 h-4 text-emerald-400" /> },
  por_vencer: { border: 'border-amber-500/50', text: 'text-amber-400', chip: 'bg-amber-500/10 border-amber-500/30', icon: <FaExclamationTriangle className="w-4 h-4 text-amber-400" /> },
  vencida: { border: 'border-red-500/50', text: 'text-red-400', chip: 'bg-red-500/10 border-red-500/30', icon: <FaTimesCircle className="w-4 h-4 text-red-400" /> },
} as const;

export default function MiSuscripcionCard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/premium/mi-suscripcion', { cache: 'no-store' });
        setData(await res.json());
      } catch (err) {
        console.error('Error cargando suscripción:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl p-6 animate-pulse">
        <div className="h-6 w-48 bg-slate-800 rounded mb-3" />
        <div className="h-4 w-32 bg-slate-800 rounded" />
      </div>
    );
  }

  const detalle: Detalle[] = Array.isArray(data?.detalle) ? data.detalle : [];
  if (!detalle.length) {
    return (
      <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-3">
          <FaTimesCircle className="w-6 h-6 text-slate-500" />
          <h3 className="text-lg font-bold text-white">Suscripción</h3>
        </div>
        <p className="text-sm text-slate-400">No tenés módulos activos. Activalos desde el Laboratorio.</p>
      </div>
    );
  }

  const worst = detalle.some((d) => d.estado === 'vencida') && !data.activa ? 'vencida' : detalle.some((d) => d.estado === 'por_vencer') ? 'por_vencer' : data.activa ? 'activa' : 'vencida';
  const sorted = [...detalle].sort((a, b) => Number(b.activo) - Number(a.activo) || a.diasRestantes - b.diasRestantes);

  return (
    <div className={`bg-slate-900/80 border rounded-2xl p-6 ${tone[worst].border}`}>
      <div className="flex items-center gap-3 mb-4">
        {worst === 'vencida' ? <FaTimesCircle className="w-6 h-6 text-red-400" /> : worst === 'por_vencer' ? <FaExclamationTriangle className="w-6 h-6 text-amber-400" /> : <FaCheckCircle className="w-6 h-6 text-emerald-400" />}
        <h3 className="text-lg font-bold text-white">{data.activa ? 'Suscripción activa' : 'Suscripción vencida'}</h3>
      </div>

      <div className="space-y-3">
        {sorted.map((d) => {
          const t = tone[d.estado];
          return (
            <div key={d.modulo} className={`rounded-xl border p-3 ${t.chip}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">{t.icon}{d.nombre}</span>
                <span className={`text-xs font-bold ${t.text}`}>
                  {d.estado === 'vencida' ? 'Vencido' : d.diasRestantes === 1 ? 'Queda 1 día' : `Quedan ${d.diasRestantes} días`}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><p className="text-slate-500 uppercase tracking-wider">Inicio</p><p className="text-slate-200 font-medium">{fecha(d.desde)}</p></div>
                <div><p className="text-slate-500 uppercase tracking-wider">Vencimiento</p><p className={`font-bold ${t.text}`}>{fecha(d.hasta)}</p></div>
              </div>
              {d.estado !== 'activa' && <p className={`mt-2 text-xs ${t.text}`}>{d.estado === 'vencida' ? 'Renová para recuperar el acceso.' : 'Ya podés renovarlo desde el Laboratorio.'}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
