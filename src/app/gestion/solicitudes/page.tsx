'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { FaCheck, FaTimes, FaWhatsapp, FaEye, FaArrowLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';
import Link from 'next/link';


interface Solicitud {
    _id: string;
    email: string;
    nombre: string;
    modulo: string;
    estado: string;
    comprobante: string;
    monto: number;
    fechaSolicitud: string;
    fechaPago?: string;        // ← Agregá
    fechaVencimiento?: string; // ← Agregá
}

export default function SolicitudesPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (status === 'unauthenticated') router.push('/login');
        if (status === 'authenticated' && !['admin', 'superadmin', 'profesor'].includes(session?.user?.role)) {
            router.push('/gestion');
        }
    }, [status, session, router]);

    useEffect(() => {
        if (status === 'authenticated') {
            fetchSolicitudes();
        }
    }, [status]);

    const fetchSolicitudes = async () => {
        try {
            const res = await fetch('/api/solicitudes');
            const data = await res.json();
            setSolicitudes(data);
        } catch (err) {
            toast.error('Error al cargar solicitudes');
        } finally {
            setLoading(false);
        }
    };

    const handleAprobar = async (id: string, email: string, nombre: string, modulo: string) => {
        try {
            const res = await fetch(`/api/solicitudes/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ estado: 'aprobado' }),
            });

            if (!res.ok) throw new Error('Error al aprobar');

            toast.success('Módulo activado correctamente');
            fetchSolicitudes();

            const mensaje = `Hola ${nombre}! ✅%0A%0ATu solicitud para el módulo *${modulo}* fue aprobada.%0A%0AYa podés acceder desde el panel de gestión.%0A%0AVigencia: 6 meses desde hoy.%0A%0A¡Gracias por tu pago!`;
            window.open(`https://wa.me/5491154164530?text=${mensaje}`, '_blank');
        } catch (err) {
            toast.error('Error al aprobar la solicitud');
        }
    };

    const handleRechazar = async (id: string) => {
        try {
            const res = await fetch(`/api/solicitudes/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ estado: 'rechazado' }),
            });

            if (!res.ok) throw new Error('Error al rechazar');

            toast.success('Solicitud rechazada');
            fetchSolicitudes();
        } catch (err) {
            toast.error('Error al rechazar la solicitud');
        }
    };

    const getEstadoColor = (estado: string) => {
        switch (estado) {
            case 'pendiente': return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
            case 'aprobado': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
            case 'rechazado': return 'bg-red-500/20 text-red-300 border-red-500/30';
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
                    <h1 className="text-3xl font-bold text-white mb-2">Solicitudes de Módulos Premium</h1>
                    <p className="text-slate-400">Gestioná las solicitudes de activación de módulos pagos</p>
                </div>

                <div className="bg-slate-900/80 border border-slate-700/50 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-950/50 border-b border-slate-700/50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Alumno</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Módulo</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Monto</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Estado</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Fecha</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Fecha de Pago</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Fecha de Vencimiento</th>
                                    <th className="px-6 py-4 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700/50">
                                {solicitudes.map((sol) => (
                                    <tr key={sol._id} className="hover:bg-slate-800/30 transition-colors">
                                        {/* 1. Alumno */}
                                        <td className="px-6 py-4">
                                            <div>
                                                <p className="text-sm font-medium text-white">{sol.nombre}</p>
                                                <p className="text-xs text-slate-400">{sol.email}</p>
                                            </div>
                                        </td>

                                        {/* 2. Módulo */}
                                        <td className="px-6 py-4">
                                            <span className="text-sm text-slate-300 capitalize">
                                                {sol.modulo.replace('-', ' ')}
                                            </span>
                                        </td>

                                        {/* 3. Monto */}
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-semibold text-emerald-400">
                                                ${sol.monto.toLocaleString('es-AR')}
                                            </span>
                                        </td>

                                        {/* 4. Estado */}
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${getEstadoColor(sol.estado)}`}>
                                                {sol.estado}
                                            </span>
                                        </td>

                                        {/* 5. Fecha de solicitud */}
                                        <td className="px-6 py-4">
                                            <span className="text-xs text-slate-400">
                                                {new Date(sol.fechaSolicitud).toLocaleDateString('es-AR')}
                                            </span>
                                        </td>

                                        {/* 6. Fecha de pago */}
                                        <td className="px-6 py-4">
                                            <span className="text-xs text-slate-400">
                                                {sol.fechaPago ? new Date(sol.fechaPago).toLocaleDateString('es-AR') : '—'}
                                            </span>
                                        </td>

                                        {/* 7. Fecha de vencimiento */}
                                        <td className="px-6 py-4">
                                            <span className={`text-xs font-medium ${sol.fechaVencimiento && new Date(sol.fechaVencimiento) < new Date()
                                                    ? 'text-red-400'
                                                    : 'text-slate-300'
                                                }`}>
                                                {sol.fechaVencimiento ? new Date(sol.fechaVencimiento).toLocaleDateString('es-AR') : '—'}
                                            </span>
                                        </td>

                                        {/* 8. Acciones */}
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                {sol.comprobante && (
                                                    <a
                                                        href={sol.comprobante}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                                                        title="Ver comprobante"
                                                    >
                                                        <FaEye className="w-4 h-4" />
                                                    </a>
                                                )}

                                                {sol.estado === 'pendiente' && (
                                                    <>
                                                        <button
                                                            onClick={() => handleAprobar(sol._id, sol.email, sol.nombre, sol.modulo)}
                                                            className="p-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 transition-colors"
                                                            title="Aprobar"
                                                        >
                                                            <FaCheck className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleRechazar(sol._id)}
                                                            className="p-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-400 transition-colors"
                                                            title="Rechazar"
                                                        >
                                                            <FaTimes className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}

                                                <a
                                                    href={`https://wa.me/5491154164530?text=Hola ${sol.nombre} (${sol.email}) - Módulo: ${sol.modulo} - Estado: ${sol.estado}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2 rounded-lg bg-green-600/20 hover:bg-green-600/30 text-green-400 transition-colors"
                                                    title="Contactar por WhatsApp"
                                                >
                                                    <FaWhatsapp className="w-4 h-4" />
                                                </a>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {solicitudes.length === 0 && (
                        <div className="text-center py-12">
                            <p className="text-slate-500">No hay solicitudes pendientes</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}