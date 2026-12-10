'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaBookOpen, FaSpinner, FaChalkboardTeacher, FaLock, FaArrowLeft, FaWhatsapp, FaGraduationCap } from 'react-icons/fa';

const theme = {
  bg: 'bg-slate-950',
  bgCard: 'bg-slate-900/80',
  border: 'border-slate-700/50',
  textPrimary: 'text-white',
  textSecondary: 'text-slate-400',
};

interface Course {
  _id: string;
  title: string;
  slug: string;
  description: string;
  image: string;
  professor: { name: string };
}

export default function MisCursosPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  // ⚠️ Reemplaza con tu número de WhatsApp (formato internacional sin +)
  const WHATSAPP_NUMBER = '5491154164530';

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    const fetchMyCourses = async () => {
      try {
        const res = await fetch('/api/courses/student');
        if (res.ok) {
          const data = await res.json();
          setCourses(data.courses || []);
        }
      } catch (error) {
        console.error('Error cargando mis cursos:', error);
      } finally {
        setLoading(false);
      }
    };

    if (status === 'authenticated') fetchMyCourses();
  }, [status]);

  // Función para solicitar clase personalizada
  const handleRequestPersonalClass = (courseTitle: string) => {
    const studentName = session?.user?.name || 'Estudiante';
    const studentEmail = session?.user?.email || '';
    
    const message = `¡Hola! 👋\n\nSoy ${studentName}${studentEmail ? ` (${studentEmail})` : ''}.\n\nMe gustaría solicitar una clase personalizada para el curso:\n📚 *${courseTitle}*\n\n¿Podrían brindarme más información sobre disponibilidad y horarios?\n\n¡Gracias!`;
    
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
    
    window.open(whatsappUrl, '_blank');
  };

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}>
        <FaSpinner className="animate-spin text-4xl text-violet-500" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-emerald-500/10 via-violet-500/10 to-fuchsia-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8 mt-40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <a href="/gestion" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/50 text-slate-300 hover:text-white transition-all text-sm mb-4 sm:mb-0">
            <FaArrowLeft /> Volver a Gestión
          </a>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent flex items-center gap-3">
            <FaBookOpen className="text-emerald-400" />
            Mis Cursos
          </h1>
          <p className="text-slate-400 mt-2 text-sm">Bienvenido, {session?.user?.name}. Aquí tienes acceso a tus clases y materiales.</p>
        </div>

        {/* Leyenda informativa sobre clases personalizadas */}
        <div className="mb-8 bg-gradient-to-br from-violet-900/20 to-fuchsia-900/20 border border-violet-500/30 rounded-2xl p-6 backdrop-blur-sm">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
                <FaGraduationCap className="text-white text-xl" />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                Clases Personalizadas
                <span className="px-2 py-0.5 text-xs bg-violet-500/20 text-violet-300 rounded-full border border-violet-500/30">
                  Opcional
                </span>
              </h3>
              <p className="text-slate-300 text-sm mb-3 leading-relaxed">
                Si bien todo el material publicado es gratuito, algunos estudiantes pueden necesitar un acompañamiento más cercano para resolver dudas específicas, reforzar conceptos o trabajar dificultades particulares.
              </p>
              <p className="text-slate-300 text-sm mb-3 leading-relaxed">
                Por ese motivo, quienes lo deseen podrán solicitar <span className="text-violet-300 font-medium">clases personalizadas e individuales</span> de manera voluntaria.
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-violet-500/20">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-emerald-400">$15.000</span>
                  <span className="text-slate-400 text-sm">por hora</span>
                </div>
                <div className="text-xs text-slate-400">
                  💡 Contratación totalmente opcional. El acceso a los cursos, materiales y actividades gratuitas no depende ni requiere la contratación de clases particulares.
                </div>
              </div>
            </div>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
            <FaLock className="mx-auto text-5xl text-slate-700 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No estás inscrito en ningún curso</h3>
            <p className="text-slate-400">Contacta al administrador para que te asigne un curso o explora el catálogo.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => (
              <div key={course._id} className={`${theme.bgCard} border ${theme.border} rounded-2xl overflow-hidden hover:border-emerald-500/50 transition-all duration-300 group flex flex-col`}>
                <div className="relative h-40 bg-slate-800 overflow-hidden">
                  <img src={course.image} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 to-transparent opacity-80" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="text-lg font-bold text-white line-clamp-1">{course.title}</h3>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-4">
                    <FaChalkboardTeacher className="text-violet-400" />
                    <span className="truncate">Prof. {course.professor?.name || 'Sin asignar'}</span>
                  </div>

                  {/* Barra de progreso simulada */}
                  <div className="mb-6">
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span>Progreso del curso</span>
                      <span>0%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2">
                      <div className="bg-emerald-500 h-2 rounded-full" style={{ width: '0%' }}></div>
                    </div>
                  </div>

                  {/* Botones de acción */}
                  <div className="mt-auto space-y-3">
                    <button 
                      onClick={() => router.push(`/aula/mis-cursos/${course._id}`)}
                      className="w-full py-2.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/20"
                    >
                      <FaBookOpen className="w-4 h-4" />
                      Ver Contenido del Curso
                    </button>
                    
                    {/* Botón para solicitar clase personalizada */}
                    <button 
                      onClick={() => handleRequestPersonalClass(course.title)}
                      className="w-full py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 shadow-lg shadow-violet-900/20 border border-violet-500/30"
                    >
                      <FaWhatsapp className="w-4 h-4" />
                      Solicitar Clase Personalizada
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}