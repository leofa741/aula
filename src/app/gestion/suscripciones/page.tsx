'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { FaArrowLeft, FaCheckCircle, FaExclamationTriangle, FaTimesCircle } from 'react-icons/fa';
import { toast } from 'react-toastify';
import Link from 'next/link';

interface Suscripcion {
  _id: string;
  email: string;
  modulos: string[];
  fechaInicio: string;
  fechaVencimiento: string;
  activa: boolean;
  diasRestantes: number;
  estado: 'activa' | 'por_vencer' | 'vencida';
}

export default function SuscripcionesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [suscripciones, setSuscripciones] = useState<Suscripcion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<'todas' | 'activas' | 'por_vencer' | 'vencidas'>('todas');

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    if (status === 'authenticated' && !['admin', 'superadmin', 'profesor'].includes(session?.user?.role)) {
      router.push('/gestion');
    }
  }, [status, session, router]);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchSuscripciones();
    }
  }, [status]);

  const fetchSuscripciones = async () => {
    try {
      const res = await fetch('/api/premium/suscripciones');
      const data = await res.json();
      setSuscripciones(data);
    } catch (err) {
      toast.error('Error al cargar suscripciones');
    } finally {
      setLoading(false);
    }
  };

  const filtradas = suscripciones.filter(s => {
    if (filtro === 'todas') return true;
    if (filtro === 'activas') return s.estado === 'activa';
    if (filtro === 'por_vencer') return s.estado === 'por_vencer';
    if (filtro === 'vencidas') return s.estado === 'vencida';
    return true;
  });

  const getEstadoIcon = (estado: string) => {
    switch (estado) {
      case 'activa': return <FaCheckCircle className="w-4 h-4 text-emerald-400" />;
      case 'por_vencer': return <FaExclamationTriangle className="w-4 h-4 text-amber-400" />;
      case 'vencida': return <FaTimesCircle className="w-4 h-4 text-red-400" />;
      default: return null;
    }
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'activa': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'por_vencer': return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'vencida': return 'bg-red-500/20 text-red-300 border-red-500/30';
      default: return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="w-10 h-10 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 pt-20 px-4 pb-10">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8 mt-40">
            <Link href="/gestion" className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
              <FaArrowLeft className="w-4 h-4" />
                Volver a Gestión
            </Link>
          <h1 className="text-3xl font-bold text-white mb-2">Suscripciones </h1>
          <p className="text-slate-400">Gestioná las suscripciones activas de los alumnos</p>
        </div>

        {/* Filtros */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {(['todas', 'activas', 'por_vencer', 'vencidas'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                filtro === f
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {f === 'todas' ? 'Todas' : 
               f === 'activas' ? 'Activas' : 
               f === 'por_vencer' ? 'Por vencer' : 'Vencidas'}
            </button>
          ))}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
            <p className="text-xs text-emerald-400 uppercase tracking-wider mb-1">Activas</p>
            <p className="text-2xl font-bold text-white">
              {suscripciones.filter(s => s.estado === 'activa').length}
            </p>
          </div>
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
            <p className="text-xs text-amber-400 uppercase tracking-wider mb-1">Por vencer</p>
            <p className="text-2xl font-bold text-white">
              {suscripciones.filter(s => s.estado === 'por_vencer').length}
            </p>
          </div>
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
            <p className="text-xs text-red-400 uppercase tracking-wider mb-1">Vencidas</p>
            <p className="text-2xl font-bold text-white">
              {suscripciones.filter(s => s.estado === 'vencida').length}
            </p>
          </div>
        </div>

        {/* Tabla */}
        <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-950/50 border-b border-slate-700/50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Alumno</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Módulos</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Inicio</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Vencimiento</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Días</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {filtradas.map((sus) => (
                  <tr key={sus._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-white">{sus.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {sus.modulos.map((m) => (
                          <span key={m} className="px-2 py-0.5 rounded bg-slate-800 text-xs text-slate-300">
                            {m.replace('-', ' ')}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs text-slate-400">
                        {new Date(sus.fechaInicio).toLocaleDateString('es-AR')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-medium ${
                        sus.estado === 'vencida' ? 'text-red-400' : 
                        sus.estado === 'por_vencer' ? 'text-amber-400' : 'text-slate-300'
                      }`}>
                        {new Date(sus.fechaVencimiento).toLocaleDateString('es-AR')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-bold ${
                        sus.diasRestantes <= 0 ? 'text-red-400' : 
                        sus.diasRestantes <= 30 ? 'text-amber-400' : 'text-emerald-400'
                      }`}>
                        {sus.diasRestantes > 0 ? `${sus.diasRestantes}d` : 'Vencido'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${getEstadoColor(sus.estado)}`}>
                        {getEstadoIcon(sus.estado)}
                        {sus.estado === 'activa' ? 'Activa' : 
                         sus.estado === 'por_vencer' ? 'Por vencer' : 'Vencida'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtradas.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-500">No hay suscripciones con este filtro</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}