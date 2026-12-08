'use client';

import { useEffect, useState } from 'react';
import { FaCheckCircle, FaExclamationTriangle, FaTimesCircle } from 'react-icons/fa';

export default function MiSuscripcionCard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSuscripcion = async () => {
      try {
        const res = await fetch('/api/premium/mi-suscripcion');
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error('Error cargando suscripción:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSuscripcion();
  }, []);

  if (loading) {
    return (
      <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl p-6 animate-pulse">
        <div className="h-6 w-48 bg-slate-800 rounded mb-3" />
        <div className="h-4 w-32 bg-slate-800 rounded" />
      </div>
    );
  }

  if (!data || !data.activa) {
    return (
      <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-3">
          <FaTimesCircle className="w-6 h-6 text-slate-500" />
          <h3 className="text-lg font-bold text-white">Suscripción Premium</h3>
        </div>
        <p className="text-sm text-slate-400">
          No tenés módulos premium activos. Activá Casos de Uso o Entidad-Relación con persistencia desde el Laboratorio.
        </p>
      </div>
    );
  }

  const diasRestantes = data.diasRestantes;
  const estaPorVencer = diasRestantes <= 30;
  const vencido = diasRestantes <= 0;

  return (
    <div className={`bg-slate-900/80 border rounded-2xl p-6 ${
      vencido ? 'border-red-500/50' : estaPorVencer ? 'border-amber-500/50' : 'border-emerald-500/50'
    }`}>
      <div className="flex items-center gap-3 mb-4">
        {vencido ? (
          <FaTimesCircle className="w-6 h-6 text-red-400" />
        ) : estaPorVencer ? (
          <FaExclamationTriangle className="w-6 h-6 text-amber-400" />
        ) : (
          <FaCheckCircle className="w-6 h-6 text-emerald-400" />
        )}
        <h3 className="text-lg font-bold text-white">Suscripción Premium Activa</h3>
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Módulos activos</p>
          <div className="flex flex-wrap gap-2">
            {data.modulos.map((mod: string) => (
              <span key={mod} className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-xs font-medium text-emerald-300">
                {mod.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-700/50">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Inicio</p>
            <p className="text-sm font-medium text-white">
              {new Date(data.fechaInicio).toLocaleDateString('es-AR')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Vencimiento</p>
            <p className={`text-sm font-bold ${
              vencido ? 'text-red-400' : estaPorVencer ? 'text-amber-400' : 'text-emerald-400'
            }`}>
              {new Date(data.fechaVencimiento).toLocaleDateString('es-AR')}
            </p>
          </div>
        </div>

        <div className={`mt-4 p-3 rounded-lg ${
          vencido ? 'bg-red-500/10 border border-red-500/30' : 
          estaPorVencer ? 'bg-amber-500/10 border border-amber-500/30' : 
          'bg-emerald-500/10 border border-emerald-500/30'
        }`}>
          <p className={`text-sm font-medium ${
            vencido ? 'text-red-300' : estaPorVencer ? 'text-amber-300' : 'text-emerald-300'
          }`}>
            {vencido 
              ? '⚠️ Tu suscripción ha vencido. Renová para mantener el acceso.'
              : estaPorVencer 
                ? `⚠️ Tu suscripción vence en ${diasRestantes} días. Considerá renovarla.`
                : `✅ Tu suscripción está activa. Quedan ${diasRestantes} días.`
            }
          </p>
        </div>
      </div>
    </div>
  );
}