'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaArrowLeft, FaEnvelope, FaUsers, FaCheckCircle, FaTimes, FaSpinner, FaSearch, FaBookOpen, FaUserGraduate } from 'react-icons/fa';
import Swal from 'sweetalert2';

const theme = { bg: 'bg-slate-950', bgCard: 'bg-slate-900/80', border: 'border-slate-700/50', textPrimary: 'text-white', textSecondary: 'text-slate-400' };

interface Student {
  _id: string;
  name: string;
  email: string;
}

interface Course {
  _id: string;
  title: string;
  students: Student[];
  professor?: { name: string };
}

export default function EnviarCorreosPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  
  // Estados existentes
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<Record<string, Set<string>>>({});
  
  // Nuevos estados para "Todos los alumnos"
  const [activeTab, setActiveTab] = useState<'courses' | 'all'>('courses');
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [selectedGlobalStudents, setSelectedGlobalStudents] = useState<Set<string>>(new Set());
  
  const [searchTerm, setSearchTerm] = useState('');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [modalContext, setModalContext] = useState<{ type: 'course' | 'global'; courseId?: string } | null>(null);
  const [modalRecipients, setModalRecipients] = useState<Student[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Cargar Cursos
        const resCourses = await fetch('/api/courses/with-students');
        if (resCourses.ok) {
          const data = await resCourses.json();
          setCourses(data.courses || []);
        }

        // 2. Cargar Todos los Alumnos (Necesitarás crear esta ruta en tu backend)
        const resStudents = await fetch('/api/students'); 
        if (resStudents.ok) {
          const data = await resStudents.json();
          setAllStudents(data.students || data || []); // Ajusta según lo que devuelva tu API
        }
      } catch (error) {
        console.error('Error cargando datos:', error);
      } finally {
        setLoading(false);
      }
    };

    if (status === 'authenticated') fetchData();
  }, [status]);

  // --- Lógica para Cursos ---
  const toggleCourse = (courseId: string) => {
    setExpandedCourse(expandedCourse === courseId ? null : courseId);
    if (!selectedStudents[courseId]) {
      setSelectedStudents(prev => ({ ...prev, [courseId]: new Set() }));
    }
  };

  const toggleStudentInCourse = (courseId: string, studentId: string) => {
    setSelectedStudents(prev => {
      const current = prev[courseId] || new Set<string>();
      const newSet = new Set(current);
      if (newSet.has(studentId)) newSet.delete(studentId);
      else newSet.add(studentId);
      return { ...prev, [courseId]: newSet };
    });
  };

  const selectAllInCourse = (courseId: string) => {
    const course = courses.find(c => c._id === courseId);
    if (!course) return;
    setSelectedStudents(prev => ({
      ...prev,
      [courseId]: new Set(course.students.map(s => s._id)),
    }));
  };

  const deselectAllInCourse = (courseId: string) => {
    setSelectedStudents(prev => ({ ...prev, [courseId]: new Set() }));
  };

  // --- Lógica para Todos los Alumnos ---
  const toggleGlobalStudent = (studentId: string) => {
    setSelectedGlobalStudents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) newSet.delete(studentId);
      else newSet.add(studentId);
      return newSet;
    });
  };

  const selectAllGlobal = () => {
    const filtered = allStudents.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.email.toLowerCase().includes(searchTerm.toLowerCase()));
    setSelectedGlobalStudents(new Set(filtered.map(s => s._id)));
  };

  const deselectAllGlobal = () => {
    setSelectedGlobalStudents(new Set());
  };

  // --- Lógica del Modal ---
  const openModal = (type: 'course' | 'global', courseId?: string) => {
    let recipients: Student[] = [];

    if (type === 'course' && courseId) {
      const selectedIds = selectedStudents[courseId];
      if (!selectedIds || selectedIds.size === 0) return showNoRecipientsWarning();
      const course = courses.find(c => c._id === courseId);
      recipients = course?.students.filter(s => selectedIds.has(s._id)) || [];
    } else {
      if (selectedGlobalStudents.size === 0) return showNoRecipientsWarning();
      recipients = allStudents.filter(s => selectedGlobalStudents.has(s._id));
    }

    setModalContext({ type, courseId });
    setModalRecipients(recipients);
    setSubject('');
    setMessage('');
    setShowModal(true);
  };

  const showNoRecipientsWarning = () => {
    Swal.fire({
      icon: 'warning',
      title: 'Sin destinatarios',
      text: 'Seleccioná al menos un alumno antes de escribir.',
      background: '#0f172a',
      color: '#f1f5f9',
      confirmButtonColor: '#8b5cf6',
    });
  };

  const handleSend = async () => {
    if (!subject.trim() || !message.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos incompletos',
        text: 'Completá el asunto y el mensaje.',
        background: '#0f172a',
        color: '#f1f5f9',
        confirmButtonColor: '#ef4444',
      });
      return;
    }

    setSending(true);
    try {
      const studentIds = modalRecipients.map(s => s._id);
      
      // Nota: Asegurate de que tu backend /api/courses/email o /api/emails/send 
      // pueda manejar el caso donde courseId es null o 'global'
      const res = await fetch('/api/courses/email', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: modalContext?.type === 'course' ? modalContext.courseId : null,
          studentIds: studentIds,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        Swal.fire({
          icon: 'success',
          title: '¡Correo enviado!',
          text: data.message || `Enviado a ${studentIds.length} alumnos.`,
          background: '#0f172a',
          color: '#f1f5f9',
          confirmButtonColor: '#10b981',
          timer: 3000,
          showConfirmButton: false,
        });
        setShowModal(false);
        
        // Limpiar selecciones
        if (modalContext?.type === 'course' && modalContext.courseId) {
          setSelectedStudents(prev => ({ ...prev, [modalContext.courseId!]: new Set() }));
        } else {
          setSelectedGlobalStudents(new Set());
        }
      } else {
        throw new Error('Error al enviar');
      }
    } catch (error) {
      console.error(error);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo enviar el correo. Revisá la consola o el backend.',
        background: '#0f172a',
        color: '#f1f5f9',
        confirmButtonColor: '#ef4444',
      });
    } finally {
      setSending(false);
    }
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
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-violet-500/10 via-fuchsia-500/10 to-cyan-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-4 mb-8 mt-20">
          <button onClick={() => router.push('/gestion')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <FaArrowLeft />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <FaEnvelope className="text-violet-400" /> Centro de Comunicaciones
            </h1>
            <p className="text-slate-400 text-sm mt-1">Envía mensajes a alumnos por curso o de forma global.</p>
          </div>
        </div>

        {/* Pestañas (Tabs) */}
        <div className="flex gap-2 mb-6 p-1 bg-slate-900/50 rounded-xl border border-slate-700/50 w-fit">
          <button
            onClick={() => { setActiveTab('courses'); setSearchTerm(''); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'courses' ? 'bg-violet-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FaBookOpen /> Por Curso
          </button>
          <button
            onClick={() => { setActiveTab('all'); setSearchTerm(''); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'all' ? 'bg-violet-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FaUserGraduate /> Todos los Alumnos
          </button>
        </div>

        {/* Búsqueda */}
        <div className="relative mb-6">
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={activeTab === 'courses' ? "Buscar curso..." : "Buscar por nombre o email..."}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-12 pr-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        {/* --- VISTA: POR CURSO --- */}
        {activeTab === 'courses' && (
          <div className="space-y-4">
            {courses.filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 ? (
              <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
                <FaBookOpen className="mx-auto text-4xl text-slate-600 mb-4" />
                <p className="text-slate-400">No se encontraron cursos.</p>
              </div>
            ) : (
              courses.filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase())).map((course) => {
                const selected = selectedStudents[course._id]?.size || 0;
                const total = course.students.length;
                const isExpanded = expandedCourse === course._id;

                return (
                  <div key={course._id} className={`${theme.bgCard} border ${theme.border} rounded-2xl overflow-hidden`}>
                    <div className="p-5 cursor-pointer hover:bg-slate-800/50 transition-colors" onClick={() => toggleCourse(course._id)}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center flex-shrink-0">
                            <FaBookOpen className="text-white text-xl" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-semibold text-white truncate">{course.title}</h3>
                            <p className="text-sm text-slate-400">
                              {course.professor?.name && `Prof. ${course.professor.name} · `}
                              {total} {total === 1 ? 'alumno' : 'alumnos'}
                              {selected > 0 && <span className="ml-2 text-violet-400 font-medium">· {selected} seleccionado{selected !== 1 ? 's' : ''}</span>}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {total > 0 && (
                            <button
                              onClick={(e) => { e.stopPropagation(); openModal('course', course._id); }}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium hover:shadow-lg hover:shadow-violet-900/20 transition-all"
                            >
                              <FaEnvelope className="w-4 h-4" /> Escribir
                            </button>
                          )}
                          <svg className={`w-5 h-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-700/50 p-5 bg-slate-950/30">
                        {total === 0 ? (
                          <p className="text-slate-500 text-sm text-center py-4">Este curso no tiene alumnos inscriptos.</p>
                        ) : (
                          <>
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs text-slate-400 uppercase tracking-wider">Alumnos inscriptos</p>
                              <div className="flex gap-2">
                                <button onClick={() => selectAllInCourse(course._id)} className="text-xs text-violet-400 hover:text-violet-300 font-medium">Seleccionar todos</button>
                                <span className="text-slate-600">·</span>
                                <button onClick={() => deselectAllInCourse(course._id)} className="text-xs text-slate-400 hover:text-slate-300 font-medium">Deseleccionar</button>
                              </div>
                            </div>
                            <div className="space-y-2 max-h-80 overflow-y-auto">
                              {course.students.map((student) => {
                                const isSelected = selectedStudents[course._id]?.has(student._id);
                                return (
                                  <label key={student._id} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${isSelected ? 'bg-violet-500/10 border-violet-500/30' : 'bg-slate-900/50 border-slate-700 hover:border-slate-600'}`}>
                                    <input type="checkbox" checked={isSelected} onChange={() => toggleStudentInCourse(course._id, student._id)} className="w-4 h-4 rounded border-slate-600 text-violet-600 focus:ring-violet-500 bg-slate-800" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium text-white truncate">{student.name}</p>
                                      <p className="text-xs text-slate-400 truncate">{student.email}</p>
                                    </div>
                                    {isSelected && <FaCheckCircle className="w-4 h-4 text-violet-400 flex-shrink-0" />}
                                  </label>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* --- VISTA: TODOS LOS ALUMNOS --- */}
        {activeTab === 'all' && (
          <div className={`${theme.bgCard} border ${theme.border} rounded-2xl overflow-hidden`}>
            <div className="p-5 border-b border-slate-700/50 flex items-center justify-between bg-slate-900/50">
              <div>
                <h3 className="text-lg font-semibold text-white">Listado General de Alumnos</h3>
                <p className="text-sm text-slate-400">
                  {allStudents.length} registrados · {selectedGlobalStudents.size} seleccionados
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={selectAllGlobal} className="px-3 py-1.5 rounded-lg bg-slate-800 text-violet-400 text-xs font-medium hover:bg-slate-700 transition-colors">
                  Seleccionar visibles
                </button>
                <button onClick={deselectAllGlobal} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs font-medium hover:bg-slate-700 transition-colors">
                  Limpiar
                </button>
                <button
                  onClick={() => openModal('global')}
                  disabled={selectedGlobalStudents.size === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <FaEnvelope className="w-4 h-4" /> Escribir a seleccionados
                </button>
              </div>
            </div>
            
            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-2">
              {allStudents.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.email.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-8">No se encontraron alumnos con ese criterio.</p>
              ) : (
                allStudents
                  .filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.email.toLowerCase().includes(searchTerm.toLowerCase()))
                  .map((student) => {
                    const isSelected = selectedGlobalStudents.has(student._id);
                    return (
                      <label key={student._id} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${isSelected ? 'bg-violet-500/10 border-violet-500/30' : 'bg-slate-900/50 border-slate-700 hover:border-slate-600'}`}>
                        <input type="checkbox" checked={isSelected} onChange={() => toggleGlobalStudent(student._id)} className="w-4 h-4 rounded border-slate-600 text-violet-600 focus:ring-violet-500 bg-slate-800" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">{student.name}</p>
                          <p className="text-xs text-slate-400 truncate">{student.email}</p>
                        </div>
                        {isSelected && <FaCheckCircle className="w-4 h-4 text-violet-400 flex-shrink-0" />}
                      </label>
                    );
                  })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal de redacción (Adaptado para ambos contextos) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FaEnvelope className="text-violet-400" /> Redactar Correo
              </h2>
              <button onClick={() => setShowModal(false)} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
                <FaTimes />
              </button>
            </div>

            {/* Destinatarios */}
            <div className="mb-4">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                Destinatarios ({modalRecipients.length})
              </label>
              <div className="flex flex-wrap gap-2 p-3 bg-slate-950/50 border border-slate-700 rounded-lg max-h-32 overflow-y-auto">
                {modalRecipients.map((student) => (
                  <span key={student._id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/20 text-xs">
                    {student.name}
                    <button onClick={() => {
                       // Remover del modal y del estado global/curso
                       if (modalContext?.type === 'global') {
                         toggleGlobalStudent(student._id);
                       } else if (modalContext?.courseId) {
                         toggleStudentInCourse(modalContext.courseId, student._id);
                       }
                       setModalRecipients(prev => prev.filter(s => s._id !== student._id));
                    }} className="hover:text-white">
                      <FaTimes className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Asunto */}
            <div className="mb-4">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">Asunto *</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                placeholder="Ej: Información importante sobre la plataforma"
              />
            </div>

            {/* Mensaje */}
            <div className="mb-6">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">Mensaje *</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={6}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
                placeholder="Escribí el mensaje que recibirán los alumnos..."
              />
            </div>

            {/* Botones */}
            <div className="flex gap-3">
              <button
                onClick={handleSend}
                disabled={sending}
                className="flex-1 py-3 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {sending ? <FaSpinner className="animate-spin" /> : <FaEnvelope />}
                {sending ? 'Enviando...' : 'Enviar Correo'}
              </button>
              <button
                onClick={() => setShowModal(false)}
                className="px-6 py-3 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-medium"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}