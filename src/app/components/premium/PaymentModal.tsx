'use client';

import { useState } from 'react';
import { FaTimes, FaCopy, FaCheck, FaWhatsapp, FaCloudUploadAlt } from 'react-icons/fa';
import { useSession } from 'next-auth/react';
import { toast } from 'react-toastify';

interface PaymentModalProps {
  moduloId: string;
  moduloNombre: string;
  onClose: () => void;
}


const ALIAS_MP = "jorge.edu.mar17";
const CBU = "0000003100124812489551";
const TITULAR = "Jorge Eduardo Martinez";
const MONTO = 20000;

export default function PaymentModal({ moduloId, moduloNombre, onClose }: PaymentModalProps) {
  const { data: session } = useSession();
  const [step, setStep] = useState<'info' | 'upload' | 'success'>('info');
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(false);

  const userEmail = session?.user?.email || '';
  const userName = session?.user?.name || '';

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

    if (!moduloId) {
      toast.error('Módulo no especificado');
      console.error('moduloId está vacío:', moduloId);
      return;
    }

    setLoading(true);
    setUploadProgress(true);

    try {
      console.log('📤 Datos del pago:', { moduloId, moduloNombre, userEmail, userName });

      // 1. Subir comprobante a Cloudinary usando tu endpoint
      const formData = new FormData();
      formData.append('file', comprobante);

      console.log('📤 Subiendo archivo a Cloudinary...');
      
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const uploadData = await uploadRes.json();
      console.log('📥 Respuesta upload:', uploadData);

      if (!uploadRes.ok) {
        throw new Error(uploadData.error || 'Error al subir el comprobante');
      }

      const comprobanteUrl = uploadData.url;
      console.log('✅ URL del comprobante:', comprobanteUrl);

      // 2. Crear solicitud con la URL de Cloudinary
      const payload = {
        modulo: moduloId,
        comprobante: comprobanteUrl,
        monto: MONTO,
      };

      console.log('📤 Enviando POST a /api/solicitudes:', payload);

      const res = await fetch('/api/solicitudes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      console.log('📥 Respuesta solicitudes:', data);

      if (!res.ok) {
        throw new Error(data.message || 'Error al crear la solicitud');
      }

      setUploadProgress(false);
      setStep('success');
      toast.success('¡Solicitud enviada! Te notificaremos cuando se apruebe.');
    } catch (err: any) {
      console.error('❌ Error en handleSubmit:', err);
      toast.error(err.message || 'Error al procesar la solicitud');
      setUploadProgress(false);
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsApp = () => {
    const mensaje = `Hola! Soy *${userName}* (${userEmail}).%0A%0A` +
      `Acabo de enviar el comprobante de pago para activar el módulo *${moduloNombre}*%0A%0A` +
      `💰 Monto: $${MONTO.toLocaleString('es-AR')}%0A` +
      `📧 Email: ${userEmail}%0A%0A` +
      `Adjunto el comprobante en la plataforma. ¿Podrían confirmarme la activación?`;
    
    window.open(`https://wa.me/5491154164530?text=${mensaje}`, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-slate-900/95 border border-slate-700/50 rounded-2xl p-6 w-full max-w-lg relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto" 
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <FaTimes className="w-4 h-4" />
        </button>

        {step === 'info' && (
          <>
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 flex items-center justify-center mx-auto mb-4 border border-blue-500/30">
                <FaCloudUploadAlt className="w-8 h-8 text-blue-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Activar {moduloNombre}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Tu espacio de trabajo en la nube. Guardá y recuperá tus proyectos desde cualquier lugar.
              </p>
            </div>

            <div className="bg-slate-950/50 border border-slate-700/50 rounded-xl p-4 mb-6">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">Incluye:</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li className="flex items-start gap-2">
                  <FaCheck className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  <span>50MB de almacenamiento en la nube</span>
                </li>
                <li className="flex items-start gap-2">
                  <FaCheck className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  <span>Acceso desde cualquier dispositivo</span>
                </li>
                <li className="flex items-start gap-2">
                  <FaCheck className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  <span>Historial de versiones</span>
                </li>
                <li className="flex items-start gap-2">
                  <FaCheck className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  <span>Vigencia: 1 semestre (6 meses)</span>
                </li>
              </ul>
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

                <div className="bg-gradient-to-r from-blue-600/20 to-indigo-600/20 border border-blue-500/30 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-blue-300 uppercase">Monto</p>
                  <p className="text-2xl font-bold text-white">${MONTO.toLocaleString('es-AR')}</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setStep('upload')}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-105"
            >
              Ya realicé el pago • Subir comprobante
            </button>

            <p className="text-[10px] text-slate-600 text-center mt-4">
              Los datos quedarán en revisión por 48hs hasta confirmar el pago
            </p>
          </>
        )}

        {step === 'upload' && (
          <>
            <div className="text-center mb-6">
              <h3 className="text-xl font-bold text-white mb-2">Subir comprobante</h3>
              <p className="text-sm text-slate-400">
                Adjuntá la captura o PDF de la transferencia
              </p>
            </div>

            <div className="mb-6">
              <label className="block w-full cursor-pointer">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                  comprobante 
                    ? 'border-emerald-500/50 bg-emerald-500/10' 
                    : 'border-slate-700 hover:border-blue-500/50 bg-slate-950/50'
                }`}>
                  {comprobante ? (
                    <>
                      <FaCheck className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                      <p className="text-sm text-emerald-300 font-medium">{comprobante.name}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {(comprobante.size / 1024).toFixed(1)} KB
                      </p>
                    </>
                  ) : (
                    <>
                      <FaCloudUploadAlt className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                      <p className="text-sm text-slate-400">
                        Hacé clic o arrastrá el archivo aquí
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        PNG, JPG o PDF • Máx 5MB
                      </p>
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
                className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploadProgress ? 'Subiendo...' : loading ? 'Enviando...' : 'Enviar solicitud'}
              </button>
            </div>
          </>
        )}

        {step === 'success' && (
          <div className="text-center py-8">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
              <FaCheck className="w-10 h-10 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-white mb-3">¡Solicitud enviada!</h3>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">
              Tu comprobante está en revisión. Te notificaremos por email cuando se active el módulo.
            </p>

            <div className="bg-slate-950/50 border border-slate-700/50 rounded-xl p-4 mb-6 text-left">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Próximos pasos:</p>
              <ol className="space-y-2 text-sm text-slate-400">
                <li className="flex items-start gap-2">
                  <span className="text-blue-400 font-bold">1.</span>
                  <span>Envianos el comprobante por WhatsApp para agilizar</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-400 font-bold">2.</span>
                  <span>Verificamos el pago (máx 48hs)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-400 font-bold">3.</span>
                  <span>Activamos tu módulo y te llega el acceso</span>
                </li>
              </ol>
            </div>

            <button
              onClick={handleWhatsApp}
              className="w-full rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:scale-105 flex items-center justify-center gap-2 mb-3"
            >
              <FaWhatsapp className="w-5 h-5" />
              Avisar por WhatsApp
            </button>

            <button
              onClick={onClose}
              className="w-full rounded-xl border border-slate-700 px-4 py-3 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-all"
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}