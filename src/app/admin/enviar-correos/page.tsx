'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaArrowLeft, FaEnvelope, FaUsers, FaCheckCircle, FaTimes, FaSpinner, FaSearch, FaBookOpen } from 'react-icons/fa';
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
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<Record<string, Set<string>>>({});
  const [searchTerm, setSearchTerm] = useState('');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [modalCourse, setModalCourse] = useState<Course | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch('/api/courses/with-students');
        if (res.ok) {
          const data = await res.json();
          setCourses(data.courses || []);
        }
      } catch (error) {
        console.error('Error cargando cursos:', error);
      } finally {
        setLoading(false);
      }
    };

    if (status === 'authenticated') fetchCourses();
  }, [status]);

  const toggleCourse = (courseId: string) => {
    setExpandedCourse(expandedCourse === courseId ? null : courseId);
    if (!selectedStudents[courseId]) {
      setSelectedStudents(prev => ({ ...prev, [courseId]: new Set() }));
    }
  };

  const toggleStudent = (courseId: string, studentId: string) => {
    setSelectedStudents(prev => {
      const current = prev[courseId] || new Set<string>();
      const newSet = new Set(current);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return { ...prev, [courseId]: newSet };
    });
  };

  const selectAll = (courseId: string) => {
    const course = courses.find(c => c._id === courseId);
    if (!course) return;
    setSelectedStudents(prev => ({
      ...prev,
      [courseId]: new Set(course.students.map(s => s._id)),
    }));
  };

  const deselectAll = (courseId: string) => {
    setSelectedStudents(prev => ({ ...prev, [courseId]: new Set() }));
  };

  const openModal = (course: Course) => {
    const selected = selectedStudents[course._id];
    if (!selected || selected.size === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Sin destinatarios',
        text: 'Seleccioná al menos un alumno antes de escribir.',
        background: '#0f172a',
        color: '#f1f5f9',
        confirmButtonColor: '#8b5cf6',
      });
      return;
    }
    setModalCourse(course);
    setSubject('');
    setMessage('');
    setShowModal(true);
  };

  const handleSend = async () => {
    if (!modalCourse || !subject.trim() || !message.trim()) {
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
      const selected = selectedStudents[modalCourse._id];
      const res = await fetch('/api/courses/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: modalCourse._id,
          studentIds: Array.from(selected),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        Swal.fire({
          icon: 'success',
          title: '¡Correo enviado!',
          text: data.message,
          background: '#0f172a',
          color: '#f1f5f9',
          confirmButtonColor: '#10b981',
          timer: 3000,
          showConfirmButton: false,
        });
        setShowModal(false);
        setSelectedStudents(prev => ({ ...prev, [modalCourse._id]: new Set() }));
      } else {
        throw new Error('Error al enviar');
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo enviar el correo.',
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
              <FaEnvelope className="text-violet-400" /> Enviar Correos a Alumnos
            </h1>
            <p className="text-slate-400 text-sm mt-1">Seleccioná un curso, elegí los alumnos y enviá un mensaje.</p>
          </div>
        </div>

        {/* Búsqueda */}
        <div className="relative mb-6">
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar curso..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-12 pr-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>

        {/* Lista de cursos */}
        <div className="space-y-4">
          {courses.filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 ? (
            <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
              <FaBookOpen className="mx-auto text-4xl text-slate-600 mb-4" />
              <p className="text-slate-400">No hay cursos disponibles.</p>
            </div>
          ) : (
            courses
              .filter(c => c.title.toLowerCase().includes(searchTerm.toLowerCase()))
              .map((course) => {
                const selected = selectedStudents[course._id]?.size || 0;
                const total = course.students.length;
                const isExpanded = expandedCourse === course._id;

                return (
                  <div key={course._id} className={`${theme.bgCard} border ${theme.border} rounded-2xl overflow-hidden`}>
                    {/* Header del curso */}
                    <div
                      className="p-5 cursor-pointer hover:bg-slate-800/50 transition-colors"
                      onClick={() => toggleCourse(course._id)}
                    >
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
                              {selected > 0 && (
                                <span className="ml-2 text-violet-400 font-medium">
                                  · {selected} seleccionado{selected !== 1 ? 's' : ''}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {total > 0 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openModal(course);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium hover:shadow-lg hover:shadow-violet-900/20 transition-all"
                            >
                              <FaEnvelope className="w-4 h-4" />
                              Escribir
                            </button>
                          )}
                          <svg
                            className={`w-5 h-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Lista de alumnos */}
                    {isExpanded && (
                      <div className="border-t border-slate-700/50 p-5 bg-slate-950/30">
                        {total === 0 ? (
                          <p className="text-slate-500 text-sm text-center py-4">Este curso no tiene alumnos inscriptos.</p>
                        ) : (
                          <>
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs text-slate-400 uppercase tracking-wider">Alumnos inscriptos</p>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => selectAll(course._id)}
                                  className="text-xs text-violet-400 hover:text-violet-300 font-medium"
                                >
                                  Seleccionar todos
                                </button>
                                <span className="text-slate-600">·</span>
                                <button
                                  onClick={() => deselectAll(course._id)}
                                  className="text-xs text-slate-400 hover:text-slate-300 font-medium"
                                >
                                  Deseleccionar
                                </button>
                              </div>
                            </div>
                            <div className="space-y-2 max-h-80 overflow-y-auto">
                              {course.students.map((student) => {
                                const isSelected = selectedStudents[course._id]?.has(student._id);
                                return (
                                  <label
                                    key={student._id}
                                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                                      isSelected
                                        ? 'bg-violet-500/10 border-violet-500/30'
                                        : 'bg-slate-900/50 border-slate-700 hover:border-slate-600'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => toggleStudent(course._id, student._id)}
                                      className="w-4 h-4 rounded border-slate-600 text-violet-600 focus:ring-violet-500 bg-slate-800"
                                    />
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
      </div>

      {/* Modal de redacción */}
      {showModal && modalCourse && (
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
                Destinatarios ({selectedStudents[modalCourse._id]?.size || 0})
              </label>
              <div className="flex flex-wrap gap-2 p-3 bg-slate-950/50 border border-slate-700 rounded-lg max-h-32 overflow-y-auto">
                {Array.from(selectedStudents[modalCourse._id] || []).map((studentId) => {
                  const student = modalCourse.students.find(s => s._id === studentId);
                  if (!student) return null;
                  return (
                    <span
                      key={studentId}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-300 border border-violet-500/20 text-xs"
                    >
                      {student.name}
                      <button
                        onClick={() => toggleStudent(modalCourse._id, studentId)}
                        className="hover:text-white"
                      >
                        <FaTimes className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  );
                })}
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
                placeholder="Ej: Recordatorio de entrega"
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