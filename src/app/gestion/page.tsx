'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FaShieldAlt, FaUsers, FaBookOpen, FaClipboardCheck, FaCog, FaArrowRight,
  FaUserGraduate, FaCalendarAlt, FaVideo, FaLightbulb, FaComments, FaEnvelope, FaTimes, FaInbox,
  FaSitemap, FaProjectDiagram, FaDatabase, FaTools, FaChartLine, // ✅ Agregado FaChartLine
  FaCalculator,
  FaPuzzlePiece
} from 'react-icons/fa';
import CoffeeModal from '../components/coffebutton/CoffeeModal';
import CoffeeButton from '../components/coffebutton/CoffeeButton';
import PremiumModuleCard from '../components/premium/PremiumModuleCard';
import MiSuscripcionCard from '../components/premium/MiSuscripcionCard';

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
  isLabTrigger?: boolean;
  isTrackerTrigger?: boolean;
  onTrack?: (title: string, href: string) => void;
  // ✅ Nuevas props opcionales para destacar módulos
  badge?: string;
  features?: string[];
}





function ModuleCard({ title, description, icon, href, color, available, onTrack, badge, features }: ModuleCardProps) {
  return (
    <Link
      href={available ? href : '#'}
      onClick={(e) => {
        if (available && onTrack) {
          onTrack(title, href);
        }
      }}
      className={`group relative flex flex-col p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300 ${available
        ? 'bg-slate-900/80 border-slate-700/50 hover:border-violet-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-900/20'
        : 'bg-slate-900/40 border-slate-800 opacity-60 cursor-not-allowed'
        }`}
    >
      {/* ✅ Badge animado (ej: "IA") en la esquina superior derecha */}
      {badge && available && (
        <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 backdrop-blur-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          <span className="text-[10px] font-bold text-violet-300 uppercase tracking-wider">{badge}</span>
        </div>
      )}

      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
        {icon}
      </div>

      <h3 className="text-lg font-bold text-white mb-2 group-hover:text-violet-300 transition-colors">{title}</h3>
      <p className="text-sm text-slate-400 leading-relaxed mb-4 flex-grow">{description}</p>

      {/* ✅ Lista de características generadas por la IA */}
      {features && features.length > 0 && available && (
        <div className="space-y-1.5 mb-4">
          {features.map((feature, idx) => (
            <div key={idx} className="flex items-center gap-2 text-xs text-slate-500 group-hover:text-slate-400 transition-colors">
              <span className="text-violet-400">✦</span>
              <span>{feature}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 text-sm font-medium text-violet-400 group-hover:text-violet-300 transition-colors mt-auto">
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

  const [showLabModal, setShowLabModal] = useState(false);

  // 🆕 Estados del Tracker
  const [showTrackerModal, setShowTrackerModal] = useState(false);
  const [trackerData, setTrackerData] = useState<any[]>([]);
  const [isLoadingTracker, setIsLoadingTracker] = useState(false);

  // 🆕 Estado para el filtro de búsqueda por módulo
  const [filterModule, setFilterModule] = useState('');

  // 🆕 Estados para paginación del Tracker
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);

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

  // 🆕 LÓGICA PARA EL SEED (Solo visible y ejecutable por staff)
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const handleRunSeed = async () => {
    if (!confirm("¿Ejecutar carga de preguntas? Solo se agregarán las nuevas, no se borrarán las existentes.")) return;

    setIsSeeding(true);
    setSeedMessage(null);

    try {
      const res = await fetch('/api/diagnostico/seed', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        setSeedMessage(`✅ Éxito: ${data.inserted} nuevas, ${data.skipped} omitidas.`);
      } else {
        setSeedMessage(`❌ Error: ${data.error || 'Fallo en el servidor'}`);
      }
    } catch (error) {
      setSeedMessage("❌ Error de conexión.");
    } finally {
      setIsSeeding(false);
      setTimeout(() => setSeedMessage(null), 6000);
    }
  };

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

  // 🆕 Función para registrar la visita a un módulo (Fire and forget)
  const trackModuleVisit = async (moduleName: string, modulePath: string) => {
    try {
      const token = session?.user?.token || localStorage.getItem('token');
      if (!token) return;

      fetch('/api/module-tracker', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ moduleName, modulePath })
      });
    } catch (error) {
      console.error('Error al registrar visita:', error);
    }
  };

  // 🆕 Función para cargar los datos del tracker con paginación
  const loadTrackerData = async (reset = false) => {
    if (reset) {
      setTrackerData([]);
      setSkip(0);
      setHasMore(true);
    }

    setIsLoadingTracker(true);
    try {
      const token = session?.user?.token || localStorage.getItem('token');
      const limit = 100; // Cargamos de a 100 para que sea rápido y fluido

      // Enviamos skip y limit a la API
      const res = await fetch(`/api/module-tracker?limit=${limit}&skip=${reset ? 0 : skip}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();

        // Si la API devuelve menos registros que el límite, significa que ya no hay más datos en la BD
        if (data.length < limit) {
          setHasMore(false);
        }

        // Acumulamos los datos (o los reiniciamos si es una nueva búsqueda)
        setTrackerData(prev => reset ? data : [...prev, ...data]);
        setSkip(prev => prev + limit);
        setShowTrackerModal(true);
      }
    } catch (error) {
      console.error('Error cargando tracker:', error);
    } finally {
      setIsLoadingTracker(false);
    }
  };

  const dismissForumAlert = () => {
    if (latestForumPost) {
      localStorage.setItem('dismissed_forum_post_id', latestForumPost._id);
    }
    setShowForumAlert(false);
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

  const labTools = [
    { title: "IDE y Compilador", desc: "Escribe, compila y ejecuta código en tu navegador.", href: "/aula/ide", icon: <FaBookOpen className="w-5 h-5" />, color: "from-blue-600 to-indigo-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Diagramas de Flujo", desc: "Crea diagramas de flujo y genera código automáticamente.", href: "/editor-flujo", icon: <FaBookOpen className="w-5 h-5" />, color: "from-blue-600 to-indigo-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
    {
      title: "Casos de Uso sin persistencia",
      desc: "Modela actores y casos de uso, documenta escenarios.",
      href: "/casos-de-uso-spr",
      icon: <FaSitemap className="w-5 h-5" />,
      color: "from-blue-600 to-indigo-600",
      roles: ["alumno", "profesor", "admin", "superadmin"],
      moduloId: "casos-de-uso"
    },
    {
      title: "Genera proyectos ",
      desc: "Casos de Uso, Diagrama de Clases y Diagrama de Secuencia, y documentacion en la nube Modela actores y casos de uso, documenta escenarios , genera diagrama de clases y diagrama de secuencia, documentación en la nube.y exporta tu proyecto",
      href: "/casos-de-uso",
      icon: <FaSitemap className="w-5 h-5" />,
      color: "from-blue-600 to-indigo-600",
      roles: ["alumno", "profesor", "admin", "superadmin"],
      isPremium: true,
      moduloId: "casos-de-uso"
    },
    { title: "Diagrama de Clases", desc: "Arma clases y relaciones arrastrando piezas.", href: "/editor-poo", icon: <FaBookOpen className="w-5 h-5" />, color: "from-blue-600 to-indigo-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Diagramas de Secuencia", desc: "Modela la interacción entre objetos en el tiempo.", href: "/sequence-diagram", icon: <FaProjectDiagram className="w-5 h-5" />, color: "from-blue-600 to-indigo-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Entidad-Relación sin persistencia", desc: "Modela entidades, atributos y relaciones.", href: "/diagrama-er-sin-persistencia", icon: <FaDatabase className="w-5 h-5" />, color: "from-blue-600 to-indigo-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
    {
      title: "Entidad-Relación con persistencia",
      desc: "Modela entidades, atributos y relaciones con almacenamiento en la nube. De ER a Diagrama de clases automaticamente, Genera codigo SQL y documentación. c#, Java, TypeScript.",
      href: "/diagrama-er",
      icon: <FaDatabase className="w-5 h-5" />,
      color: "from-blue-600 to-indigo-600",
      roles: ["alumno", "profesor", "admin", "superadmin"],
      isPremium: true,
      moduloId: "diagrama-er"
    },
    { title: "Diagnóstico", desc: "Descubre qué sabes y por dónde empezar, sin nota.", href: "/aula/diagnostico", icon: <FaClipboardCheck className="w-5 h-5" />, color: "from-violet-600 to-fuchsia-600", roles: ["alumno", "profesor", "admin", "superadmin"] },
  ];

  const allModules = [
    { title: "Gestión de Usuarios", description: "Administra alumnos, profesores y roles del sistema.", icon: <FaUsers className="w-6 h-6" />, href: "/admin", color: "from-violet-600 to-fuchsia-600", available: true, roles: ["admin", "superadmin"] },
    { title: "Solicitudes de Módulos", description: "Gestiona las solicitudes de módulos.", icon: <FaBookOpen className="w-6 h-6" />, href: "/gestion/solicitudes", color: "from-emerald-600 to-teal-600", available: true, roles: ["profesor", "admin", "superadmin"] },
    { title: "Suscripciones Activas", description: "Consulta las solicitudes de módulos activas.", icon: <FaCalendarAlt className="w-6 h-6" />, href: "/gestion/suscripciones", color: "from-cyan-600 to-blue-600", available: true, roles: ["profesor", "admin", "superadmin"] },
    { title: "Cursos y Materias", description: "Crea y administra tus cursos y revisa a tus alumnos.", icon: <FaBookOpen className="w-6 h-6" />, href: "/aula/cursos", color: "from-emerald-600 to-teal-600", available: true, roles: ["admin", "superadmin", "profesor"] },
    { title: "Mis Cursos", description: "Accede a las clases en vivo, materiales y tareas.", icon: <FaUserGraduate className="w-6 h-6" />, href: "/aula/mis-cursos", color: "from-emerald-600 to-teal-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Catálogo de Cursos", description: "Explora los cursos disponibles e inscríbete.", href: "/aula/cursos-disponibles", icon: <FaBookOpen className="w-5 h-5" />, color: "from-emerald-600 to-teal-600", available: true, roles: ["alumno"] },
    { title: "Calendario de Clases", description: "Visualiza y agenda clases, reuniones y fechas importantes.", icon: <FaCalendarAlt className="w-6 h-6" />, href: "/aula/calendario", color: "from-violet-600 to-fuchsia-600", available: true, roles: ["profesor", "admin", "superadmin"] },
    { title: "Aprender UML", description: "Arma casos de uso arrastrando figuras, recibe correcciones con su porqué y mira cómo se convierten en clases.", icon: <FaProjectDiagram className="w-6 h-6" />, href: "/aprender-uml", color: "from-sky-600 to-indigo-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
    {
      title: "Aprender Patrones de Diseño",
      description: "Arma Strategy, Factory, Observer y Repository arrastrando clases, recibe correcciones con su porqué y compara el código antes y después.",
      icon: <FaPuzzlePiece className="w-6 h-6" />,
      href: "/aprender-patrones",
      color: "from-orange-600 to-rose-600",
      available: true,
      roles: ["alumno", "profesor", "admin", "superadmin"]
    },
    {
      title: "Aprender Modelo E-R",
      description: "Diseña modelos E-R arrastrando entidades y relaciones, recibe correcciones con su porqué y mira cómo se convierten en tablas SQL.",
      icon: <FaDatabase className="w-6 h-6" />,
      href: "/aprender-er",
      color: "from-emerald-600 to-teal-600",
      available: true,
      roles: ["alumno", "profesor", "admin", "superadmin"]
    },
    {
      title: "NotebooksLm",
      description: "Crea y gestiona tus cuadernos de proyectos impulsados por IA.",
      icon: <FaCalculator className="w-6 h-6" />,
      href: "/cuadernos",
      color: "from-violet-600 to-fuchsia-600",
      available: true,
      roles: ["alumno", "profesor", "admin", "superadmin"],
      // ✅ Props nuevas que activan el diseño premium
      badge: "IA",
      features: [
        "Casos de uso y requisitos",
        "Clases y secuencias",
        "Modelo de datos"
      ]
    },
    {
      title: "🛠️ Laboratorio de Desarrollo",
      description: "Accede a todos los editores visuales, compiladores y herramientas de diagnóstico en un solo lugar.",
      icon: <FaTools className="w-6 h-6" />,
      href: "#",
      color: "from-blue-600 to-indigo-600",
      available: true,
      roles: ["alumno", "profesor", "admin", "superadmin"],
      isLabTrigger: true
    },
    { title: "Resultados del Diagnóstico", description: "Mira cómo llegan tus alumnos y administra el banco de preguntas.", icon: <FaClipboardCheck className="w-6 h-6" />, href: "/aula/diagnostico/gestion", color: "from-emerald-600 to-teal-600", available: true, roles: ["profesor", "admin", "superadmin"] },
    { title: "Foro de Dudas", description: "Comparte dudas, ayuda a compañeros y aprende colaborativamente.", icon: <FaComments className="w-6 h-6" />, href: "/aula/foro", color: "from-cyan-600 to-blue-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Buzón de correo", description: userRole === 'alumno' ? "Envía tus comentarios y sugerencias al equipo docente." : "Revisa y gestiona las sugerencias enviadas por los alumnos.", icon: <FaLightbulb className="w-6 h-6" />, href: suggestionHref, color: "from-amber-500 to-orange-600", available: true, roles: ["alumno", "profesor", "admin", "superadmin"] },
    { title: "Enviar Correos", description: "Envía mensajes a alumnos de tus cursos de forma individual o masiva.", icon: <FaEnvelope className="w-6 h-6" />, href: "/admin/enviar-correos", color: "from-rose-600 to-pink-600", available: true, roles: ["profesor", "admin", "superadmin"] },
    // 🆕 Módulo del Tracker (Solo visible para staff por el filtro de roles)
    {
      title: "📊 Registro de Actividad",
      description: "Visualiza qué módulos están utilizando los alumnos y cuándo accedieron.",
      icon: <FaChartLine className="w-6 h-6" />,
      href: "#",
      color: "from-indigo-600 to-purple-600",
      available: true,
      roles: ["admin", "superadmin", "profesor"],
      isTrackerTrigger: true
    },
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
              <CoffeeButton onClick={() => setShowCoffeeModal(true)} />
            )}

            {['admin', 'superadmin', 'profesor'].includes(userRole) && (
              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={handleRunSeed}
                  disabled={isSeeding}
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/50 text-violet-300 hover:text-white transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSeeding ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-transparent border-t-violet-400" />
                      Cargando...
                    </>
                  ) : (
                    <>🌱 Cargar Seed de Preguntas</>
                  )}
                </button>

                {seedMessage && (
                  <span className="text-xs text-center text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 shadow-sm animate-in fade-in slide-in-from-top-2">
                    {seedMessage}
                  </span>
                )}
              </div>
            )}

            <Link href="/" className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/50 text-slate-300 hover:text-white transition-all text-sm">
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
        {userRole === 'alumno' && (
          <div className="mb-8">
            <MiSuscripcionCard />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleModules.map((module: any, index) => {
            if (module.isLabTrigger) {
              return (
                <button
                  key={index}
                  onClick={() => setShowLabModal(true)}
                  className={`group relative flex flex-col p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300 text-left w-full ${theme.bgCard} ${theme.border} hover:border-blue-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/20`}
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${module.color} flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    {module.icon}
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2 group-hover:text-blue-300 transition-colors">{module.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed mb-4 flex-grow">{module.description}</p>
                  <div className="flex items-center gap-2 text-sm font-medium text-blue-400 group-hover:text-blue-300 transition-colors">
                    Abrir laboratorio <FaArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              );
            }

            // 🆕 Renderizado especial para el botón del Tracker
            if (module.isTrackerTrigger) {
              return (
                // 🆕 CORREGIDO: Usamos una función flecha () => para evitar el conflicto del MouseEvent
                <button
                  key={index}
                  onClick={() => loadTrackerData(true)} // <--- AQUÍ ESTÁ EL CAMBIO
                  disabled={isLoadingTracker}
                  className={`group relative flex flex-col p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300 text-left w-full ${theme.bgCard} ${theme.border} hover:border-indigo-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-900/20`}
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${module.color} flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    {isLoadingTracker ? <div className="animate-spin rounded-full h-6 w-6 border-2 border-transparent border-t-white" /> : module.icon}
                  </div>
                  <h3 className="text-lg font-bold text-white mb-2 group-hover:text-indigo-300 transition-colors">{module.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed mb-4 flex-grow">{module.description}</p>
                  <div className="flex items-center gap-2 text-sm font-medium text-indigo-400 group-hover:text-indigo-300 transition-colors">
                    Ver reporte <FaArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              );
            }

            // ✅ Aquí pasamos la función onTrack correctamente
            return <ModuleCard key={index} {...module} onTrack={trackModuleVisit} />;
          })}
        </div>
      </div>


      {/* 🆕 MODAL DEL LABORATORIO DE DESARROLLO */}
      {showLabModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowLabModal(false)}>
          <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto relative animate-in fade-in zoom-in-95 duration-200`} onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowLabModal(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
              <FaTimes className="w-5 h-5" />
            </button>

            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-4 border border-blue-500/20">
                <FaTools className="w-8 h-8 text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Laboratorio de Desarrollo</h2>
              <p className="text-slate-400">Selecciona la herramienta que deseas utilizar</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {labTools.filter(tool => tool.roles.includes(userRole)).map((tool, idx) => {
                if (tool.isPremium) {
                  return (
                    <PremiumModuleCard
                      key={idx}
                      title={tool.title}
                      desc={tool.desc}
                      icon={tool.icon}
                      color={tool.color}
                      moduloId={tool.moduloId}
                      href={tool.href}
                      userRole={userRole}
                    />
                  );
                }

                return (
                  <Link
                    key={idx}
                    href={tool.href}
                    onClick={() => {
                      setShowLabModal(false);
                      trackModuleVisit(tool.title, tool.href); // ✅ Tracking también dentro del lab
                    }}
                    className={`group relative flex flex-col p-5 rounded-xl border backdrop-blur-sm transition-all duration-300 ${theme.bgCard} ${theme.border} hover:border-blue-500/50 hover:bg-slate-800/90 hover:-translate-y-1 hover:shadow-lg`}
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${tool.color} flex items-center justify-center text-white mb-3 shadow group-hover:scale-110 transition-transform`}>
                      {tool.icon}
                    </div>
                    <h3 className="text-base font-bold text-white mb-1">{tool.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{tool.desc}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}


      {/* 🆕 MODAL DE REGISTRO DE ACTIVIDAD (TRACKER) CON ESTADÍSTICAS Y FILTRO */}
      {showTrackerModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowTrackerModal(false)}>
          <div
            className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full max-w-4xl max-h-[99vh] flex flex-col relative animate-in fade-in zoom-in-95 duration-200`}
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setShowTrackerModal(false)} className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors z-20">
              <FaTimes className="w-5 h-5" />
            </button>

            {/* Encabezado del Modal */}
            <div className="text-center mb-6 flex-shrink-0">

              <h2 className="text-2xl font-bold text-white mb-2">Registro de Actividad</h2>

            </div>

            {/* 🆕 SECCIÓN DE ESTADÍSTICAS RÁPIDAS */}
            {trackerData.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 flex-shrink-0">
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                    <FaUsers className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide">Total de Visitas</p>
                    <p className="text-xl font-bold text-white">{trackerData.length}</p>
                  </div>
                </div>
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                    <FaChartLine className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide">Módulo Más Visitado</p>
                    <p className="text-lg font-bold text-white truncate" title={
                      Object.entries(trackerData.reduce((acc: any, curr: any) => {
                        acc[curr.moduleName] = (acc[curr.moduleName] || 0) + 1;
                        return acc;
                      }, {})).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] || 'N/A'
                    }>
                      {Object.entries(trackerData.reduce((acc: any, curr: any) => {
                        acc[curr.moduleName] = (acc[curr.moduleName] || 0) + 1;
                        return acc;
                      }, {})).sort((a: any, b: any) => b[1] - a[1])[0]?.[0] || 'Sin datos'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 🆕 BARRA DE FILTRO */}
            <div className="mb-4 flex-shrink-0 relative">
              <input
                type="text"
                placeholder="🔍 Filtrar por nombre del módulo (ej: 'Diagrama', 'IDE')..."
                value={filterModule}
                onChange={(e) => setFilterModule(e.target.value)}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
              />
            </div>

            {/* Contenedor de la Tabla con Altura Máxima Controlada */}
            <div className="overflow-y-auto pr-2 rounded-xl border border-slate-700/50 bg-slate-900/30 max-h-[70vh]">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="sticky top-0 bg-slate-800/95 backdrop-blur-md z-10 shadow-sm">
                  <tr>
                    <th className="px-6 py-4 font-semibold text-slate-200 uppercase tracking-wider text-xs">Correo del Alumno</th>
                    <th className="px-6 py-4 font-semibold text-slate-200 uppercase tracking-wider text-xs">Módulo Visitado</th>
                    <th className="px-6 py-4 font-semibold text-slate-200 uppercase tracking-wider text-xs text-right">Fecha y Hora</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {/* 🆕 Lógica de filtrado en tiempo real */}
                  {trackerData.filter((visit: any) =>
                    visit.moduleName.toLowerCase().includes(filterModule.toLowerCase())
                  ).length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-6 py-12 text-center text-slate-500">
                        <p className="text-sm">No se encontraron registros que coincidan con "{filterModule}"</p>
                        <button onClick={() => setFilterModule('')} className="text-indigo-400 hover:text-indigo-300 text-xs mt-2 underline">
                          Limpiar filtro
                        </button>
                      </td>
                    </tr>
                  ) : (
                    trackerData
                      .filter((visit: any) => visit.moduleName.toLowerCase().includes(filterModule.toLowerCase()))
                      .map((visit: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-800/60 transition-colors">
                          <td className="px-6 py-3.5 font-medium text-white truncate max-w-[200px]" title={visit.userEmail}>
                            {visit.userEmail}
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 whitespace-nowrap">
                              {visit.moduleName}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-slate-400 text-right whitespace-nowrap">
                            {new Date(visit.visitedAt).toLocaleString('es-AR', {
                              day: '2-digit', month: '2-digit', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>

              {/* 🆕 Botón de Cargar Más (aparece solo si hay más datos) */}
              {hasMore && trackerData.length > 0 && (
                <div className="p-4 text-center border-t border-slate-700/50">
                  <button
                    onClick={() => loadTrackerData(false)}
                    disabled={isLoadingTracker}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoadingTracker ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-transparent border-t-white" />
                        Cargando...
                      </span>
                    ) : (
                      'Cargar más registros'
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>


          {/* Pie del Modal */}
          <div className="mt-4 pt-4 border-t border-slate-700/50 flex justify-between items-center text-xs text-slate-500 flex-shrink-0">
            <span>
              Mostrando {trackerData.filter((v: any) => v.moduleName.toLowerCase().includes(filterModule.toLowerCase())).length} de {trackerData.length} registros
            </span>
            <button onClick={() => { setFilterModule(''); setShowTrackerModal(false); }} className="text-slate-400 hover:text-white transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      )}
      


<CoffeeModal
  isOpen={showCoffeeModal}
  onClose={() => setShowCoffeeModal(false)}
  alias="jorge.edu.mar17"
/>
    </div >
  );
}






