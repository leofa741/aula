'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FaShieldAlt, FaUsers, FaBookOpen, FaClipboardCheck, FaCog, FaArrowRight,
  FaUserGraduate, FaCalendarAlt, FaVideo, FaLightbulb, FaComments, FaEnvelope, FaTimes, FaInbox,
  FaMugHot, FaCopy, FaCheck, FaExternalLinkAlt, 
  FaSitemap
} from 'react-icons/fa';

const theme = {
  bg: 'bg-slate-950',
  bgCard: 'bg-slate-900/80',
  border: 'border-slate-700/50',
  textPrimary: 'text-white',
  textSecondary: 'text-slate-400',
  accent: 'text-violet-400',
  gradient: 'from-violet-500/20 via-fuchsia-500/20 to-cyan-500/20',
};

const formatDisplayDate = (dateString: string) => {
  return new Date(dateString).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  });
};

const getRelativeTime = (dateString: string) => {
  const eventDate = new Date(dateString);
  const now = new Date();
  const eventAR = eventDate.toLocaleString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  const nowAR = now.toLocaleString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  const eventDay = eventAR.split(' ')[0];
  const nowDay = nowAR.split(' ')[0];
  const eventTimeFull = eventAR.split(' ')[1];
  const nowTimeFull = nowAR.split(' ')[1];
  const timeStr = eventTimeFull.substring(0, 5);

  if (eventDay === nowDay) {
    const eventMinutes = parseInt(eventTimeFull.split(':')[0], 10) * 60 + parseInt(eventTimeFull.split(':')[1], 10);
    const nowMinutes = parseInt(nowTimeFull.split(':')[0], 10) * 60 + parseInt(nowTimeFull.split(':')[1], 10);
    const diff = eventMinutes - nowMinutes;
    if (diff < 0) return 'Finalizado';
    if (diff < 60) return `En menos de 1 hora (${timeStr})`;
    return `Hoy a las ${timeStr}`;
  }
  const d1 = new Date(eventDay + 'T00:00:00');
  const d2 = new Date(nowDay + 'T00:00:00');
  const diffDays = Math.round((d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return `Mañana a las ${timeStr}`;
  return formatDisplayDate(dateString);
};

function EventAlertCard({ event }: { event: any }) {
  const isClase = event.type === 'clase';
  const isReunion = event.type === 'reunion';
  const isExamen = event.type === 'examen';

  let borderColor = 'border-slate-700';
  let bgColor = 'bg-slate-800/50';
  let iconColor = 'text-slate-400';
  let dotColor = 'bg-slate-400';
  let Icon = FaCalendarAlt;

  if (isClase) {
    borderColor = 'border-violet-500/30'; bgColor = 'bg-violet-500/5'; iconColor = 'text-violet-400'; dotColor = 'bg-violet-400'; Icon = FaVideo;
  } else if (isReunion) {
    borderColor = 'border-emerald-500/30'; bgColor = 'bg-emerald-500/5'; iconColor = 'text-emerald-400'; dotColor = 'bg-emerald-400'; Icon = FaUsers;
  } else if (isExamen) {
    borderColor = 'border-rose-500/30'; bgColor = 'bg-rose-500/5'; iconColor = 'text-rose-400'; dotColor = 'bg-rose-400'; Icon = FaClipboardCheck;
  }

  return (
    <div className={`relative flex items-center gap-4 p-4 rounded-xl border ${borderColor} ${bgColor} backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-lg group`}>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-slate-900/50 ${iconColor}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-semibold text-white truncate">{event.title}</h4>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-1">
          <span className={`w-1.5 h-1.5 rounded-full ${dotColor} animate-pulse`}></span>
          {getRelativeTime(event.start)}
        </p>
      </div>
      <Link href="/aula/calendario" className="p-2 rounded-lg hover:bg-slate-700/50 text-slate-400 hover:text-white transition-colors" title="Ver calendario">
        <FaArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  );
}

interface ModuleCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  color: string;
  available: boolean;
}

function ModuleCard({ title, description, icon, href, color, available }: ModuleCardProps) {
  return (
    <Link
      href={available ? href : '#'}
      className={`group relative flex flex-col p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300 ${available
        ? `${theme.bgCard} ${theme.border} hover:border-violet-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-900/20`
        : 'bg-slate-900/40 border-slate-800 opacity-60 cursor-not-allowed'
        }`}
    >
      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
        {icon}
      </div>
      <h3 className="text-lg font-bold text-white mb-2 group-hover:text-violet-300 transition-colors">{title}</h3>
      <p className="text-sm text-slate-400 leading-relaxed mb-4 flex-grow">{description}</p>
      <div className="flex items-center gap-2 text-sm font-medium text-violet-400 group-hover:text-violet-300 transition-colors">
        {available ? 'Acceder al módulo' : 'Próximamente'}
        {available && <FaArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
      </div>
    </Link>
  );
}

export default function PanelGestionPage() {
  const { status, data: session } = useSession();
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [mounted, setMounted] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  
  const [latestForumPost, setLatestForumPost] = useState<any>(null);
  const [showForumAlert, setShowForumAlert] = useState(false);

  const [unreadSuggestionsCount, setUnreadSuggestionsCount] = useState(0);
  const [showSuggestionsAlert, setShowSuggestionsAlert] = useState(false);

  const [showCoffeeModal, setShowCoffeeModal] = useState(false);
  const [copiedAlias, setCopiedAlias] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const validateAccess = async () => {
      if (status === 'loading' || !mounted) return;
      if (status === 'unauthenticated') { router.push('/login'); return; }
      const token = session?.user?.token || localStorage.getItem('token');
      if (!token) { router.push('/login'); return; }
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const allowedRoles = ['superadmin', 'admin', 'profesor', 'alumno'];
        if (!allowedRoles.includes(payload.role)) { router.push('/'); return; }
        setIsAuthorized(true);
      } catch {
        router.push('/login');
      }
    };
    validateAccess();
  }, [status, session, router, mounted]);

  const userRole = session?.user?.role || 'alumno';

  useEffect(() => {
    const fetchUpcomingEvents = async () => {
      if (userRole === 'alumno') return;
      try {
        const res = await fetch('/api/calendar/events');
        if (res.ok) {
          const data = await res.json();
          const now = new Date();
          const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
          const filtered = data
            .filter((e: any) => {
              const startDate = new Date(e.start);
              return startDate >= now && startDate <= in48Hours;
            })
            .sort((a: any, b: any) => new Date(a.start).getTime() - new Date(b.start).getTime())
            .slice(0, 3);
          setUpcomingEvents(filtered);
        }
      } catch (error) {
        console.error('Error cargando próximos eventos:', error);
      }
    };
    if (isAuthorized) fetchUpcomingEvents();
  }, [isAuthorized, userRole]);

  useEffect(() => {
    const checkLatestForumPost = async () => {
      if (!isAuthorized || userRole !== 'alumno') return;
      try {
        const res = await fetch('/api/forum'); 
        if (res.ok) {
          const data = await res.json();
          const post = data.posts?.[0];
          if (post) {
            const hoursSincePost = (Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60);
            const dismissedPostId = localStorage.getItem('dismissed_forum_post_id');
            if (hoursSincePost < 24 && dismissedPostId !== post._id) {
              setLatestForumPost(post);
              setShowForumAlert(true);
            }
          }
        }
      } catch (error) {
        console.error('Error verificando novedades del foro:', error);
      }
    };
    checkLatestForumPost();
  }, [isAuthorized, userRole]);

  useEffect(() => {
    const checkUnreadSuggestions = async () => {
      if (!isAuthorized || userRole === 'alumno') return;
      try {
        const res = await fetch('/api/suggestions');
        if (res.ok) {
          const data = await res.json();
          const count = data.unreadCount || 0;
          setUnreadSuggestionsCount(count);
          if (count > 0) {
            setShowSuggestionsAlert(true);
          }
        }
      } catch (error) {
        console.error('Error verificando sugerencias pendientes:', error);
      }
    };
    checkUnreadSuggestions();
  }, [isAuthorized, userRole]);

  const dismissForumAlert = () => {
    if (latestForumPost) {
      localStorage.setItem('dismissed_forum_post_id', latestForumPost._id);
    }
    setShowForumAlert(false);
  };

  const handleCopyAlias = () => {
    const alias = "jorge.edu.mar17"; 
    navigator.clipboard.writeText(alias);
    setCopiedAlias(true);
    setTimeout(() => setCopiedAlias(false), 2000);
  };

  if (status === 'loading' || isAuthorized === null || !mounted) {
    return (
      <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}>
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-transparent border-t-violet-500 border-r-fuchsia-500" />
      </div>
    );
  }

  if (!isAuthorized) return null;

  const suggestionHref = userRole === 'alumno' ? '/aula/sugerencias' : '/admin/sugerencias';

 const allModules = [
  { title: "Gestión de Usuarios", description: "Administra alumnos, profesores y roles del sistema.", icon: <FaUsers className="w-6 h-6" />, href: "/admin", color: "from-violet-600 to-fuchsia-600", available: true, roles: ["admin", "superadmin"] },
  { title: "Cursos y Materias", description: "Crea y administra tus cursos y revisa a tus alumnos.", icon: <FaBookOpen className="w-6 h-6" />, href: "/aula/cursos", color: "from-emerald-600 to-teal-600", available: true, roles: ["admin", "superadmin", "profesor"] },
  { title: "Mis Cursos", description: "Accede a las clases en vivo, materiales y tareas.", icon: <FaUserGraduate className="w-6 h-6" />, href: "/aula/mis-cursos", color: "from-emerald-600 to-teal-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Calendario de Clases", description: "Visualiza y agenda clases, reuniones y fechas importantes.", icon: <FaCalendarAlt className="w-6 h-6" />, href: "/aula/calendario", color: "from-violet-600 to-fuchsia-600", available: true, roles: ["profesor", "admin", "superadmin"] },
  { title: "Catálogo de Cursos", description: "Explora los cursos disponibles e inscríbete.", icon: <FaBookOpen className="w-6 h-6" />, href: "/aula/cursos-disponibles", color: "from-blue-600 to-indigo-600", available: true, roles: ["alumno"] },
  { title: "Ide y Compilador en la Nube", description: "Escribe, compila y ejecuta código en tu navegador.", icon: <FaBookOpen className="w-6 h-6" />, href: "/aula/ide", color: "from-blue-600 to-indigo-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Editor Poo", description: "Arma clases y relaciones arrastrando piezas y mira el código generado.", icon: <FaBookOpen className="w-6 h-6" />, href: "/editor-poo", color: "from-blue-600 to-indigo-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Editor de Diagramas de Flujo", description: "Crea diagramas de flujo y genera código automáticamente.", icon: <FaBookOpen className="w-6 h-6" />, href: "/editor-flujo", color: "from-blue-600 to-indigo-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Editor de Casos de Uso", description: "Modela actores y casos de uso, documenta escenarios y exporta tu diagrama.", icon: <FaSitemap className="w-6 h-6" />, href: "/casos-de-uso", color: "from-blue-600 to-indigo-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Diagnóstico de Conocimientos", description: "Descubre qué sabes y por dónde empezar, sin nota.", icon: <FaClipboardCheck className="w-6 h-6" />, href: "/aula/diagnostico", color: "from-violet-600 to-fuchsia-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Resultados del Diagnóstico", description: "Mira cómo llegan tus alumnos y administra el banco de preguntas.", icon: <FaClipboardCheck className="w-6 h-6" />, href: "/aula/diagnostico/gestion", color: "from-emerald-600 to-teal-600", available: true, roles: ["profesor", "admin", "superadmin"] },
  { title: "Foro de Dudas", description: "Comparte dudas, ayuda a compañeros y aprende colaborativamente.", icon: <FaComments className="w-6 h-6" />, href: "/aula/foro", color: "from-cyan-600 to-blue-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Buzón de Sugerencias", description: userRole === 'alumno' ? "Envía tus comentarios y sugerencias al equipo docente." : "Revisa y gestiona las sugerencias enviadas por los alumnos.", icon: <FaLightbulb className="w-6 h-6" />, href: suggestionHref, color: "from-amber-500 to-orange-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
  { title: "Enviar Correos", description: "Envía mensajes a alumnos de tus cursos de forma individual o masiva.", icon: <FaEnvelope className="w-6 h-6" />, href: "/admin/enviar-correos", color: "from-rose-600 to-pink-600", available: true, roles: ["profesor", "admin", "superadmin"] },
  { title: "Tareas y Calificaciones", description: "Revisa entregas de alumnos y gestiona calificaciones.", icon: <FaClipboardCheck className="w-6 h-6" />, href: "/aula/tareas", color: "from-amber-500 to-orange-600", available: false, roles: ["alumno", "profesor", "admin", "superadmin"] }
];

  const visibleModules = allModules.filter(module => module.roles.includes(userRole));

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-0 right-0 w-96 h-96 bg-gradient-to-br ${theme.gradient} rounded-full blur-3xl opacity-30`} />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-gradient-to-tr from-cyan-500/20 via-violet-500/20 to-fuchsia-500/20 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/60 border border-slate-700/50 mt-40 mb-4">
              <FaShieldAlt className="text-violet-400 text-xs" />
              <span className="text-[10px] tracking-[0.2em] uppercase text-slate-400">
                Panel de {userRole === 'alumno' ? 'Estudiante' : 'Control'}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              Hola, {session?.user?.name || 'Usuario'}
            </h1>
            <p className="text-slate-400 mt-2 max-w-xl">
              {userRole === 'alumno' ? 'Selecciona un módulo para acceder a tus cursos.' : 'Selecciona un módulo para gestionar el Aula Virtual.'}
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
            {userRole === 'alumno' && (
              <button
                onClick={() => setShowCoffeeModal(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 hover:text-amber-300 transition-all text-sm font-medium group overflow-visible"
              >
                {/* ☕ EFECTO DE VAPOR ANIMADO */}
                <div className="relative inline-flex items-center justify-center w-5 h-5">
                  <style>{`
                    @keyframes steam {
                      0% { transform: translateY(0) scaleX(1); opacity: 0; }
                      50% { opacity: 0.8; }
                      100% { transform: translateY(-8px) scaleX(1.5); opacity: 0; }
                    }
                  `}</style>
                  <FaMugHot className="text-amber-400 group-hover:rotate-12 transition-transform duration-300 relative z-10" />
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                    <div className="w-1 h-2 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0s' }}></div>
                    <div className="w-1 h-3 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0.3s' }}></div>
                    <div className="w-1 h-2 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0.6s' }}></div>
                  </div>
                </div>
                Invitar un cafecito
              </button>
            )}
            
            <Link href="/" className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/50 text-slate-300 hover:text-white transition-all text-sm">
              Volver al sitio público
            </Link>
          </div>
        </div>

        {showSuggestionsAlert && unreadSuggestionsCount > 0 && userRole !== 'alumno' && (
          <div className="mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="relative flex items-start gap-4 p-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 backdrop-blur-sm">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                <FaInbox className="w-5 h-5 text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-amber-200 uppercase tracking-wide mb-1">Consultas Pendientes</h3>
                <p className="text-white font-medium mb-1">
                  Tienes <span className="text-amber-400 font-bold">{unreadSuggestionsCount}</span> nueva{unreadSuggestionsCount > 1 ? 's' : ''} sugerencia o consulta sin revisar.
                </p>
                <p className="text-xs text-slate-400">Revisarlas a tiempo mejora la experiencia de los estudiantes.</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Link href={suggestionHref} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition-all shadow-lg shadow-amber-900/20">
                  Ir a revisar <FaArrowRight className="w-3 h-3" />
                </Link>
                <button onClick={() => setShowSuggestionsAlert(false)} className="p-2 rounded-lg hover:bg-slate-800/50 text-slate-400 hover:text-white transition-colors" title="Cerrar aviso">
                  <FaTimes className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {showForumAlert && latestForumPost && userRole === 'alumno' && (
          <div className="mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="relative flex items-start gap-4 p-5 rounded-2xl border border-violet-500/30 bg-violet-500/10 backdrop-blur-sm">
              <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center flex-shrink-0">
                <FaComments className="w-5 h-5 text-violet-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-violet-200 uppercase tracking-wide mb-1">¡Nueva actividad en el Foro!</h3>
                <p className="text-white font-medium truncate mb-1">{latestForumPost.title}</p>
                <p className="text-xs text-slate-400">Por {latestForumPost.authorName} · {latestForumPost.courseTitle || 'Foro General'}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Link href="/aula/foro" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-all shadow-lg shadow-violet-900/20">
                  Ver ahora <FaArrowRight className="w-3 h-3" />
                </Link>
                <button onClick={dismissForumAlert} className="p-2 rounded-lg hover:bg-slate-800/50 text-slate-400 hover:text-white transition-colors" title="Cerrar aviso">
                  <FaTimes className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {upcomingEvents.length > 0 && userRole !== 'alumno' && (
          <div className="mb-10 animate-in fade-in slide-in-from-top-4 duration-500">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <FaCalendarAlt className="text-amber-400" />
              Próximos Eventos
              <span className="text-xs font-normal text-slate-400 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-700">
                {upcomingEvents.length} en las próximas 48hs
              </span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingEvents.map((event) => (
                <EventAlertCard key={event.id} event={event} />
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleModules.map((module, index) => (
            <ModuleCard key={index} {...module} />
          ))}
        </div>
      </div>

      {/* 🆕 MODAL: INVITAR UN CAFECITO (GENÉRICO) */}
      {showCoffeeModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowCoffeeModal(false)}>
          <div 
            className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full max-w-md relative animate-in fade-in zoom-in-95 duration-200`} 
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setShowCoffeeModal(false)}
              className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <FaTimes className="w-4 h-4" />
            </button>

            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
                <FaMugHot className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">¡Invitame un cafecito! ☕</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Si encontraste valor en las clases y querés apoyar el proyecto para que siga creciendo, podés hacerlo a través de Mercado Pago. ¡Cada aporte cuenta!
              </p>
            </div>

            <div className="bg-slate-950/50 border border-dashed border-slate-700 rounded-xl p-4 mb-6">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 text-center">Alias de Mercado Pago</p>
              <div className="flex items-center justify-between gap-3 bg-slate-900 rounded-lg p-3 border border-slate-800">
                <span className="text-lg font-mono font-bold text-amber-400 tracking-wide">jorge.edu.mar17</span>
                <button 
                  onClick={handleCopyAlias}
                  className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex-shrink-0"
                  title="Copiar alias"
                >
                  {copiedAlias ? <FaCheck className="w-4 h-4 text-emerald-400" /> : <FaCopy className="w-4 h-4" />}
                </button>
              </div>
              {copiedAlias && (
                <p className="text-xs text-emerald-400 text-center mt-2 animate-in fade-in">¡Copiado al portapapeles!</p>
              )}
            </div>

            {/* 🌐 LINK GENÉRICO A MERCADO PAGO */}
            <a 
              href="https://www.mercadopago.com.ar" 
              target="_blank" 
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold transition-all shadow-lg shadow-blue-900/20 text-sm"
            >
              Abrir Mercado Pago <FaExternalLinkAlt className="w-3 h-3" />
            </a>
            
            <p className="text-[10px] text-slate-600 text-center mt-4">
              Copiá el alias de arriba y pegalo en la sección "Ingresar" o "Transferir" de tu app o sitio de Mercado Pago.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}