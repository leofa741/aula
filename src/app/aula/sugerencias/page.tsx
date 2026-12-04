'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaArrowLeft, FaSpinner, FaLightbulb, FaCheckCircle, FaClock, FaCheck, FaChalkboardTeacher, FaCalendarAlt, FaBug, FaBook } from 'react-icons/fa';
import Swal from 'sweetalert2';

const theme = { bg: 'bg-slate-950', bgCard: 'bg-slate-900/80', border: 'border-slate-700/50', textPrimary: 'text-white', textSecondary: 'text-slate-400' };

interface Suggestion {
  _id: string;
  category: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const categories = [
  { id: 'clases', label: 'Clases Personalizadas', icon: FaChalkboardTeacher, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
  { id: 'sugerencia', label: 'Sugerencia General', icon: FaLightbulb, color: 'text-violet-400', bg: 'bg-violet-500/10', border: 'border-violet-500/30' },
  { id: 'horarios', label: 'Consulta de Horarios', icon: FaCalendarAlt, color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30' },
  { id: 'falla', label: 'Reporte de Falla', icon: FaBug, color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30' },
  { id: 'academica', label: 'Duda Académica', icon: FaBook, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
];

export default function StudentSuggestionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  
  const [category, setCategory] = useState('sugerencia');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mySuggestions, setMySuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const fetchMySuggestions = async () => {
    try {
      const res = await fetch('/api/suggestions');
      if (res.ok) {
        const data = await res.json();
        setMySuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error('Error cargando mis sugerencias:', error);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetchMySuggestions();
    }
  }, [status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, message }),
      });

      if (res.ok) {
        setMessage('');
        await fetchMySuggestions();
        
        Swal.fire({
          icon: 'success',
          title: '¡Mensaje enviado!',
          text: 'El equipo docente revisará tu solicitud pronto.',
          background: '#0f172a', color: '#f1f5f9', confirmButtonColor: '#10b981', timer: 3000, showConfirmButton: false
        });
      } else {
        throw new Error('Error al enviar');
      }
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo enviar el mensaje', background: '#0f172a', color: '#f1f5f9', confirmButtonColor: '#ef4444' });
    } finally {
      setSubmitting(false);
    }
  };

  const getCategoryInfo = (id: string) => categories.find(c => c.id === id) || categories[1];

  if (status === 'loading') {
    return <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}><FaSpinner className="animate-spin text-4xl text-violet-500" /></div>;
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-yellow-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-4 mb-8 mt-20">
          <button onClick={() => router.push('/gestion')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <FaArrowLeft />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <FaLightbulb className="text-amber-400" /> Centro de Consultas y Sugerencias
            </h1>
            <p className="text-slate-400 text-sm mt-1">Selecciona el motivo y detalla tu mensaje. Estamos para ayudarte.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Formulario de Envío */}
          <div className="lg:col-span-1">
            <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 shadow-xl sticky top-6`}>
              <h2 className="text-lg font-semibold text-white mb-4">1. Selecciona el motivo</h2>
              
              {/* Selector de Categorías */}
              <div className="grid grid-cols-1 gap-2 mb-6">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${
                      category === cat.id 
                        ? `${cat.bg} ${cat.border} ring-1 ring-offset-1 ring-offset-slate-900 ring-${cat.color.split('-')[1]}-500` 
                        : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <cat.icon className={`w-5 h-5 ${category === cat.id ? cat.color : 'text-slate-500'}`} />
                    <span className={`text-sm font-medium ${category === cat.id ? 'text-white' : 'text-slate-400'}`}>
                      {cat.label}
                    </span>
                    {category === cat.id && <FaCheckCircle className={`w-4 h-4 ml-auto ${cat.color}`} />}
                  </button>
                ))}
              </div>

              {/* ⚠️ AVISO ESPECIAL PARA CLASES PERSONALIZADAS */}
              {category === 'clases' && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 animate-in fade-in slide-in-from-top-2">
                  <h3 className="font-bold text-amber-300 mb-2 flex items-center gap-2">
                    <FaChalkboardTeacher /> Clases Personalizadas
                  </h3>
                  <p className="text-sm text-amber-100/80 mb-3 leading-relaxed">
                    Si bien todo el material publicado es gratuito, algunos estudiantes pueden necesitar un acompañamiento más cercano para resolver dudas específicas, reforzar conceptos o trabajar dificultades particulares.
                  </p>
                  <p className="text-sm text-amber-100/80 mb-3">
                    Por ese motivo, quienes lo deseen podrán solicitar clases personalizadas e individuales de manera voluntaria.
                  </p>
                  <div className="text-xl font-bold text-white mb-3">$15.000 por hora</div>
                  <ul className="text-xs text-amber-200 space-y-1.5">
                    <li className="flex items-start gap-2">
                      <FaCheck className="w-3 h-3 mt-0.5 flex-shrink-0" /> Contratación totalmente opcional.
                    </li>
                    <li className="flex items-start gap-2">
                      <FaCheck className="w-3 h-3 mt-0.5 flex-shrink-0" /> El acceso a los cursos, materiales y actividades gratuitas no depende ni requiere la contratación de clases particulares.
                    </li>
                  </ul>
                </div>
              )}

              <h2 className="text-lg font-semibold text-white mb-4">2. Detalla tu mensaje</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                    rows={6}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-colors resize-none text-sm"
                    placeholder={
                      category === 'clases' ? "Indica el tema que necesitas reforzar y tu disponibilidad horaria..." :
                      category === 'falla' ? "Describe el error, en qué sección ocurre y qué navegador usas..." :
                      "Escribe tu mensaje aquí..."
                    }
                  />
                </div>
                
                <button
                  type="submit"
                  disabled={submitting || !message.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-semibold hover:shadow-lg hover:shadow-amber-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  {submitting ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                  {submitting ? 'Enviando...' : 'Enviar Consulta'}
                </button>
              </form>
            </div>
          </div>

          {/* Historial de Sugerencias */}
          <div className="lg:col-span-2">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <FaClock className="text-slate-400" /> Mis Consultas Enviadas
            </h2>
            
            {loadingSuggestions ? (
              <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
                <FaSpinner className="animate-spin text-2xl text-amber-500 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">Cargando historial...</p>
              </div>
            ) : mySuggestions.length === 0 ? (
              <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
                <FaLightbulb className="mx-auto text-3xl text-slate-600 mb-3" />
                <p className="text-slate-400 text-sm">Aún no has enviado ninguna consulta o sugerencia.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {mySuggestions.map((sug) => {
                  const catInfo = getCategoryInfo(sug.category);
                  return (
                    <div key={sug._id} className={`${theme.bgCard} border ${sug.isRead ? 'border-slate-700' : catInfo.border} rounded-xl p-5 transition-all hover:shadow-lg`}>
                      <div className="flex justify-between items-start mb-3 flex-wrap gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${catInfo.bg} ${catInfo.color} ${catInfo.border}`}>
                          <catInfo.icon className="w-3 h-3" /> {catInfo.label}
                        </span>
                        
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-500">
                            {new Date(sug.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {sug.isRead ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                              <FaCheck className="w-3 h-3" /> Respondida
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-medium animate-pulse">
                              <FaClock className="w-3 h-3" /> Pendiente
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-950/50 border border-slate-800 rounded-lg p-4">
                        {sug.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}