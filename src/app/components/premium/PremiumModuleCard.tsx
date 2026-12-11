'use client';

import { useState, useEffect } from 'react';
import { FaLock, FaRocket, FaWhatsapp } from 'react-icons/fa';
import PaymentModal from './PaymentModal';

interface PremiumModuleCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
  moduloId: string;
  href: string;
  userRole: string;
  /** Monto, textos y nota opcionales (por defecto los del módulo de almacenamiento) */
  monto?: number;
  descripcion?: string;
  incluye?: string[];
  nota?: string;
}

export default function PremiumModuleCard({
  title,
  desc,
  icon,
  color,
  moduloId,
  href,
  userRole,
  monto,
  descripcion,
  incluye,
  nota,
}: PremiumModuleCardProps) {
  const [showPayment, setShowPayment] = useState(false);
  const [tieneAcceso, setTieneAcceso] = useState(false);
  const [loading, setLoading] = useState(true);

  // Verificar acceso al montar
  useEffect(() => {
    const checkAccess = async () => {
      // Staff tiene acceso libre
      if (['admin', 'superadmin', 'profesor'].includes(userRole)) {
        setTieneAcceso(true);
        setLoading(false);
        return;
      }
      

      try {
        const res = await fetch(`/api/premium/check?modulo=${moduloId}`);
        const data = await res.json();
        setTieneAcceso(data.tieneAcceso);
      } catch (err) {
        console.error('Error verificando acceso:', err);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [moduloId, userRole]);

  if (loading) {
    return (
      <div className={`group relative flex flex-col p-6 rounded-2xl border border-slate-700/50 bg-slate-900/40 backdrop-blur-sm animate-pulse`}>
        <div className="h-12 w-12 rounded-xl bg-slate-800 mb-4" />
        <div className="h-5 w-3/4 bg-slate-800 rounded mb-2" />
        <div className="h-4 w-full bg-slate-800 rounded mb-4" />
        <div className="h-10 w-full bg-slate-800 rounded" />
      </div>
    );
  }

  // Si tiene acceso (staff o alumno con suscripción activa)
  if (tieneAcceso) {
    return (
      <a
        href={href}
        className={`group relative flex flex-col p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300 bg-slate-900/80 border-slate-700/50 hover:border-violet-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-900/20 text-left w-full`}
      >
        <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-10 group-hover:opacity-20 transition-opacity rounded-2xl`} />
        <div className="relative">
          <div className={`inline-flex items-center gap-2 rounded-lg bg-gradient-to-r ${color} px-3 py-1.5 text-white mb-4 shadow-lg`}>
            {icon}
            <span className="text-sm font-semibold">{title}</span>
          </div>
          <p className="text-slate-300 text-sm mb-4">{desc}</p>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
            <FaRocket className="w-3 h-3" />
            <span>{['admin', 'superadmin', 'profesor'].includes(userRole) ? 'Acceso libre (Staff)' : 'Acceso habilitado'}</span>
          </div>
        </div>
      </a>
    );
  }

  // Alumno sin acceso → mostrar card bloqueada
  return (
    <>
      <div className="group relative flex flex-col p-6 rounded-2xl border border-slate-700/50 bg-slate-900/40 backdrop-blur-sm">
        <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-5 rounded-2xl`} />
        
        {/* Badge Premium */}
        <div className="absolute top-4 right-4">
          <div className="flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-500/30 px-3 py-1">
            <FaLock className="w-3 h-3 text-amber-400" />
            <span className="text-xs font-medium text-amber-300">Premium</span>
          </div>
        </div>

        <div className="relative">
          <div className={`inline-flex items-center gap-2 rounded-lg bg-gradient-to-r ${color} px-3 py-1.5 text-white mb-4 opacity-60 shadow-lg`}>
            {icon}
            <span className="text-sm font-semibold">{title}</span>
          </div>
          <p className="text-slate-400 text-sm mb-4">{desc}</p>
          
          <button
            onClick={() => setShowPayment(true)}
            className={`w-full rounded-xl bg-gradient-to-r ${color} px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl`}
          >
            Activar módulo • ${(monto ?? 20000).toLocaleString('es-AR')}/semestre
          </button>
          
          <p className="mt-3 text-[10px] text-slate-500 text-center">
            {nota ?? 'Incluye 50MB de almacenamiento en la nube'}
          </p>
        </div>
      </div>
      

      {showPayment && (
        <PaymentModal
          moduloId={moduloId}
          moduloNombre={title}
          monto={monto}
          descripcion={descripcion}
          incluye={incluye}
          onClose={() => setShowPayment(false)}
        />
      )}
    </>
  );
}