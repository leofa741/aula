'use client';

import { useState } from 'react';
import { FaTimes, FaCopy, FaCheck, FaWhatsapp, FaCloudUploadAlt, FaLock } from 'react-icons/fa';
import { useSession } from 'next-auth/react';
import { toast } from 'react-toastify';

interface DiagramaPaymentModalProps {
  onClose: () => void;
  onSuccess: () => void; // Se ejecuta cuando la solicitud se envía correctamente
}

// ⚠️ CONFIGURACIÓN: Reemplaza estos valores con tus datos reales
const ALIAS_MP = "tu.alias.aqui"; // Ej: "jorge.edu.mar17"
const CBU = "0000000000000000000000"; // Tu CBU real
const TITULAR = "Nombre del Titular de la Cuenta";
const MONTO = 5000; // Monto del pack en ARS
const MODULO_ID = "pack-diagramas-5";
const MODULO_NOMBRE = "Pack de 5 Descargas de Diagramas";
const WHATSAPP_NUMBER = "5491154164530"; // Tu número de WhatsApp con código de país (sin el +)

export default function DiagramaPaymentModal({ onClose, onSuccess }: DiagramaPaymentModalProps) {
  const { data: session } = useSession();
  const [step, setStep] = useState<'info' | 'upload' | 'success'>('info');
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const userEmail = session?.user?.email || 'No identificado';
  const userName = session?.user?.name || 'Alumno';

  const handleCopyAlias = () => {
    navigator.clipboard.writeText(ALIAS_MP);
    setCopiedAlias(true);
    setTimeout(() => setCopiedAlias(false), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('El archivo no debe superar 5MB');
        return;
      }
      setComprobante(file);
    }
  };

  const handleSubmit = async () => {
    if (!comprobante) {
      toast.error('Por favor subí el comprobante de pago');
      return;
    }

    setLoading(true);
    try {
      // 1. Subir comprobante a tu endpoint de subida (ej: Cloudinary)
      const formData = new FormData();
      formData.append('file', comprobante);

      const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok) {
        throw new Error(uploadData.error || 'Error al subir el comprobante');
      }

      // 2. Crear la solicitud en la base de datos
      const payload = {
        modulo: MODULO_ID,
        comprobante: uploadData.url,
        monto: MONTO,
      };

      const res = await fetch('/api/solicitudes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error al crear la solicitud');

      // 3. Éxito
      onSuccess(); // Avisamos al padre que refresque los créditos
      setStep('success');
      toast.success('¡Solicitud enviada! Te notificaremos cuando se apruebe.');
    } catch (err: any) {
      console.error('Error en handleSubmit:', err);
      toast.error(err.message || 'Error al procesar la solicitud');
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsApp = () => {
    const mensaje = `Hola! Soy *${userName}* (${userEmail}).%0A%0A` +
      `Acabo de enviar el comprobante de pago para activar el *${MODULO_NOMBRE}*%0A%0A` +
      `💰 Monto: $${MONTO.toLocaleString('es-AR')}%0A` +
      `📧 Email: ${userEmail}%0A%0A` +
      `Adjunté el comprobante en la plataforma. ¿Podrían confirmarme la activación?`;
    
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${mensaje}`, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={onClose}>
      <div 
        className="bg-slate-900/95 border border-slate-700/50 rounded-2xl p-6 w-full max-w-lg relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto shadow-2xl" 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botón Cerrar */}
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <FaTimes className="w-4 h-4" />
        </button>

        {/* PASO 1: INFORMACIÓN DE PAGO */}
        {step === 'info' && (
          <>
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center mx-auto mb-4 border border-violet-500/30">
                <FaLock className="w-8 h-8 text-violet-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Desbloquear Descargas</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Adquirí un pack de 5 descargas. Cada vez que generes un diagrama desde código, se descontará 1 crédito. Los diagramas armados a mano siguen siendo gratuitos.
              </p>
            </div>

            <div className="bg-slate-950/50 border border-dashed border-slate-700 rounded-xl p-4 mb-6">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-3 text-center">Datos para la transferencia</p>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 bg-slate-900 rounded-lg p-3 border border-slate-800">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Alias Mercado Pago</p>
                    <p className="text-sm font-mono font-bold text-amber-400">{ALIAS_MP}</p>
                  </div>
                  <button 
                    onClick={handleCopyAlias}
                    className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                  >
                    {copiedAlias ? <FaCheck className="w-4 h-4 text-emerald-400" /> : <FaCopy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="bg-slate-900 rounded-lg p-3 border border-slate-800">
                  <p className="text-[10px] text-slate-500 uppercase">CBU</p>
                  <p className="text-sm font-mono text-slate-300">{CBU}</p>
                  <p className="text-[10px] text-slate-500 mt-1">Titular: {TITULAR}</p>
                </div>
                <div className="bg-gradient-to-r from-violet-600/20 to-fuchsia-600/20 border border-violet-500/30 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-violet-300 uppercase">Monto del Pack (5 unidades)</p>
                  <p className="text-2xl font-bold text-white">${MONTO.toLocaleString('es-AR')}</p>
                </div>
              </div>
            </div>

            <button 
              onClick={() => setStep('upload')} 
              className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              Ya realicé el pago • Subir comprobante
            </button>
          </>
        )}

        {/* PASO 2: SUBIR COMPROBANTE */}
        {step === 'upload' && (
          <>
            <div className="text-center mb-6">
              <h3 className="text-xl font-bold text-white mb-2">Subir comprobante</h3>
              <p className="text-sm text-slate-400">Adjuntá la captura o PDF de la transferencia</p>
            </div>

            <div className="mb-6">
              <label className="block w-full cursor-pointer">
                <input type="file" accept="image/*,.pdf" onChange={handleFileUpload} className="hidden" />
                <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  comprobante 
                    ? 'border-emerald-500/50 bg-emerald-500/10' 
                    : 'border-slate-700 hover:border-violet-500/50 bg-slate-950/50'
                }`}>
                  {comprobante ? (
                    <>
                      <FaCheck className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                      <p className="text-sm text-emerald-300 font-medium">{comprobante.name}</p>
                      <p className="text-xs text-slate-500 mt-1">{(comprobante.size / 1024).toFixed(1)} KB</p>
                    </>
                  ) : (
                    <>
                      <FaCloudUploadAlt className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                      <p className="text-sm text-slate-400">Hacé clic o arrastrá el archivo aquí</p>
                      <p className="text-xs text-slate-600 mt-1">PNG, JPG o PDF • Máx 5MB</p>
                    </>
                  )}
                </div>
              </label>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setStep('info')} 
                className="flex-1 rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-all"
              >
                Volver
              </button>
              <button 
                onClick={handleSubmit} 
                disabled={!comprobante || loading} 
                className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Enviando...' : 'Enviar solicitud'}
              </button>
            </div>
          </>
        )}

        {/* PASO 3: ÉXITO */}
        {step === 'success' && (
          <div className="text-center py-4">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
              <FaCheck className="w-10 h-10 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-white mb-3">¡Solicitud enviada!</h3>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">
              Tu comprobante está en revisión. Una vez aprobado por el administrador, tus 5 créditos se activarán automáticamente.
            </p>

            <button 
              onClick={handleWhatsApp} 
              className="w-full rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 mb-3"
            >
              <FaWhatsapp className="w-5 h-5" /> Avisar por WhatsApp para agilizar
            </button>

            <button 
              onClick={onClose} 
              className="w-full rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-all"
            >
              Cerrar y seguir trabajando
            </button>
          </div>
        )}
      </div>
    </div>
  );
}