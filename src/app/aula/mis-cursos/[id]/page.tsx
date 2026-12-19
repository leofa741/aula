'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  FaArrowLeft, FaSpinner, FaVideo, FaFileAlt, FaLightbulb, FaCheckCircle, FaLock,
  FaLink, FaExternalLinkAlt as FaExtLink, FaFilePdf, FaUpload, FaDownload
} from 'react-icons/fa';
import Swal from 'sweetalert2';

const theme = { bg: 'bg-slate-950', bgCard: 'bg-slate-900/80', border: 'border-slate-700/50', textPrimary: 'text-white', textSecondary: 'text-slate-400' };

interface Module {
  _id?: string;
  title: string;
  description: string;
  content: string;
  links: string[];
  pdfs?: string[];
  pdfNames?: string[];
  type: 'texto' | 'video' | 'enlace' | 'pdf';
  order: number;
  assignmentType?: 'todos' | 'especificos' | 'grupo';
  assignedStudentIds?: string[];
  unlockedFor?: string[];
}

interface DeliveredFile { url: string; name: string; }
interface TheoryFile { _id: string; name: string; url: string; }

interface Submission {
  _id: string;
  status: 'pendiente' | 'aprobado' | 'rechazado';
  feedback?: string;
  deliveryLink?: string;
  deliveryFiles?: DeliveredFile[];
  deliveryFile?: string;
  deliveryFileName?: string;
  submittedAt: string;
}


const swalBase = { background: '#0f172a', color: '#f1f5f9' };

export default function StudentCourseDetailPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const courseId = params.id as string;
  const studentId = session?.user?.id;

  const [courseTitle, setCourseTitle] = useState('');
  const [modules, setModules] = useState<Module[]>([]);
  const [theory, setTheory] = useState<TheoryFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<Record<string, Submission | null>>({});

  // Estado por módulo (antes era uno solo compartido)
  const [deliveryLinks, setDeliveryLinks] = useState<Record<string, string>>({});
  const [deliveryFiles, setDeliveryFiles] = useState<Record<string, File[]>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [resubmitting, setResubmitting] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`/api/courses/${courseId}/modules`);
        if (res.ok) {
          const data = await res.json();
          setCourseTitle(data.courseTitle);
          setTheory(data.theory || []);

          const visibleModules = (data.modules || []).filter((module: any) => {
            if (module.assignmentType === 'todos') return true;
            if (module.assignmentType === 'especificos' || module.assignmentType === 'grupo') {
              return module.assignedStudentIds?.map(String).includes(String(studentId));
            }
            return true;
          });
          setModules(visibleModules);

          const newSubs: Record<string, Submission | null> = {};
          for (const module of visibleModules) {
            const moduleId = module._id || String(module.order);
            const subRes = await fetch(`/api/courses/${courseId}/modules/${moduleId}/submissions`);
            if (subRes.ok) {
              const subData = await subRes.json();
              const mySub = subData.submissions?.find(
                (s: any) => String(s.studentId) === String(studentId) || s.studentEmail === session?.user?.email
              );
              newSubs[moduleId] = mySub || null;
            }
          }
          setSubmissions(newSubs);
        }
      } catch (error) {
        console.error('Error:', error);
      } finally {
        setLoading(false);
      }
    };

    if (status === 'authenticated' && courseId && studentId) fetchData();
  }, [status, courseId, studentId, session?.user?.email, router]);

  const isModuleUnlocked = (module: Module): boolean => {
    const currentStudentId = String(studentId || '').trim();
    const isManuallyUnlocked = (module.unlockedFor || []).some(
      (id: any) => String(id).trim() === currentStudentId
    );

    if (isManuallyUnlocked) return true;
    if (module.order === 1) return true;

    const previousModule = modules.find((m) => m.order === module.order - 1);
    if (!previousModule) return true;

    const previousModuleId = previousModule._id || String(previousModule.order);
    return submissions[previousModuleId]?.status === 'aprobado';
  };

  const logActivity = async (moduleId: string, type: string, description: string) => {
    try {
      await fetch(`/api/courses/${courseId}/modules/${moduleId}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, description }),
      });
    } catch (error) {
      console.error('Error al registrar actividad:', error);
    }
  };

  const handleDownloadPdf = async (moduleId: string, pdfUrl: string, fileName: string) => {
    await logActivity(moduleId, 'download', `Descargó: ${fileName}`);
    window.open(`/api/download?url=${encodeURIComponent(pdfUrl)}&filename=${encodeURIComponent(fileName)}`, '_blank');
  };

  const uploadFile = async (file: File): Promise<DeliveredFile> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`Error al subir: ${file.name}`);
    const data = await res.json();
    return { url: data.url, name: file.name };
  };

  const handleComplete = async (moduleId: string) => {
    const files = deliveryFiles[moduleId] || [];
    if (files.length === 0) {
      Swal.fire({
        ...swalBase,
        icon: 'warning',
        title: 'Falta el archivo',
        text: 'Debes subir al menos un archivo PDF para poder enviar la entrega.',
        confirmButtonColor: '#ef4444',
      });
      return;
    }

    setSubmittingId(moduleId);
    try {
      const uploaded: DeliveredFile[] = [];
      for (const f of files) uploaded.push(await uploadFile(f));

      const res = await fetch(`/api/courses/${courseId}/modules/${moduleId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          studentName: session?.user?.name,
          studentEmail: session?.user?.email,
          deliveryLink: (deliveryLinks[moduleId] || '').trim() || null,
          deliveryFiles: uploaded,
        }),
      });

      if (!res.ok) throw new Error('No se pudo registrar la entrega');

      const data = await res.json();
      setSubmissions((prev) => ({ ...prev, [moduleId]: data.submission }));
      setDeliveryLinks((prev) => ({ ...prev, [moduleId]: '' }));
      setDeliveryFiles((prev) => ({ ...prev, [moduleId]: [] }));
      setResubmitting((prev) => ({ ...prev, [moduleId]: false }));
      Swal.fire({
        ...swalBase,
        icon: 'success',
        title: '¡Entregado!',
        text: 'Tu profesor ha sido notificado.',
        timer: 3000,
        showConfirmButton: false,
      });
    } catch (error: any) {
      Swal.fire({ ...swalBase, icon: 'error', title: 'Error', text: error.message, confirmButtonColor: '#ef4444' });
    } finally {
      setSubmittingId(null);
    }
  };

  const getSubmissionFiles = (sub: Submission): DeliveredFile[] => {
    if (sub.deliveryFiles && sub.deliveryFiles.length > 0) return sub.deliveryFiles;
    if (sub.deliveryFile) return [{ url: sub.deliveryFile, name: sub.deliveryFileName || 'archivo.pdf' }];
    return [];
  };

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}>
        <FaSpinner className="animate-spin text-4xl text-emerald-500" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-emerald-500/10 via-violet-500/10 to-fuchsia-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-4 mb-8 mt-20">
          <button onClick={() => router.push('/aula/mis-cursos')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white">
            <FaArrowLeft />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">{courseTitle}</h1>
            <p className="text-slate-400 text-sm">Material de estudio y recursos</p>
          </div>
        </div>

        {/* 📚 Teoría del curso */}
        {theory.length > 0 && (
          <div className={`${theme.bgCard} border ${theme.border} rounded-xl p-6 mb-6`}>
            <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
              <FaFilePdf className="text-rose-500" /> Teoría del curso
            </h2>
            <div className="space-y-2">
              {theory.map((t) => (
                <a
                  key={t._id}
                  href={`/api/download?url=${encodeURIComponent(t.url)}&filename=${encodeURIComponent(t.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20 transition-all text-sm font-semibold w-full sm:w-auto"
                >
                  <FaDownload className="w-4 h-4" /> {t.name}
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          {modules.length === 0 ? (
            <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-8 text-center`}>
              <p className="text-slate-400">No hay contenido disponible.</p>
            </div>
          ) : (
            modules.map((module) => {
              const moduleId = module._id || String(module.order);
              const mySubmission = submissions[moduleId];
              const unlocked = isModuleUnlocked(module);
              const selectedFiles = deliveryFiles[moduleId] || [];
              const isSubmitting = submittingId === moduleId;

              return (
                <div key={moduleId} className={`${theme.bgCard} border ${unlocked ? theme.border : 'border-slate-800 opacity-60'} rounded-xl p-6 transition-colors`}>
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center text-xl flex-shrink-0 border border-slate-700">
                      {!unlocked ? (
                        <FaLock className="text-slate-600" />
                      ) : module.type === 'video' ? (
                        <FaVideo className="text-red-500" />
                      ) : module.type === 'enlace' ? (
                        <FaLink className="text-blue-400" />
                      ) : module.type === 'pdf' ? (
                        <FaFilePdf className="text-rose-500" />
                      ) : (
                        <FaFileAlt className="text-slate-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">Módulo {module.order}</span>
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 border border-slate-700 px-1.5 py-0.5 rounded">{module.type}</span>
                        {!unlocked && (
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 bg-slate-800 px-2 py-0.5 rounded flex items-center gap-1">
                            <FaLock className="w-2.5 h-2.5" /> Bloqueado
                          </span>
                        )}
                        {mySubmission?.status === 'aprobado' && (
                          <span className="text-[10px] uppercase tracking-wider text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                            <FaCheckCircle className="w-2.5 h-2.5" /> Aprobado
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-semibold text-white mb-1">{module.title}</h3>
                      {module.description && <p className="text-sm text-slate-400 mb-3">{module.description}</p>}

                      {unlocked && (
                        <div className="mt-3 space-y-4">
                          {module.type === 'texto' && module.content && (
                            <div className="p-4 rounded-lg bg-slate-950/50 border border-slate-800 text-sm text-slate-300 whitespace-pre-wrap">{module.content}</div>
                          )}

                          {module.type === 'pdf' && module.pdfs && module.pdfs.length > 0 && (
                            <div className="space-y-2">
                              {module.pdfs.map((pdfUrl: string, idx: number) => {
                                const fileName = (module.pdfNames && module.pdfNames[idx]) || `documento_${idx + 1}.pdf`;
                                return (
                                  <button
                                    key={idx}
                                    onClick={() => handleDownloadPdf(moduleId, pdfUrl, fileName)}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border bg-rose-500/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20 transition-all text-sm font-semibold w-full sm:w-auto"
                                  >
                                    <FaFilePdf className="w-4 h-4" />
                                    Descargar: {fileName}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {(module.type === 'video' || module.type === 'enlace') && module.links && module.links.length > 0 && (
                            <div className="space-y-2">
                              {module.links.filter((l: string) => l.trim() !== '').map((link: string, idx: number) => (
                                <a
                                  key={idx}
                                  href={link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => logActivity(moduleId, 'link_open', `Abrió enlace ${idx + 1}`)}
                                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border transition-all text-sm font-semibold w-full sm:w-auto ${
                                    module.type === 'video' ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                                  }`}
                                >
                                  {module.type === 'video' ? <FaVideo className="w-4 h-4" /> : <FaExtLink className="w-4 h-4" />}
                                  {module.type === 'video' ? 'Ver Video' : 'Abrir Enlace'}
                                </a>
                              ))}
                            </div>
                          )}

                          {mySubmission && !resubmitting[moduleId] ? (
                            <div className="p-4 rounded-lg bg-slate-950/50 border border-slate-800 space-y-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-1 rounded text-xs font-bold ${
                                  mySubmission.status === 'aprobado' ? 'bg-emerald-500/20 text-emerald-400' :
                                  mySubmission.status === 'rechazado' ? 'bg-rose-500/20 text-rose-400' :
                                  'bg-amber-500/20 text-amber-400'
                                }`}>
                                  Estado: {mySubmission.status.toUpperCase()}
                                </span>
                                <span className="text-slate-500 text-xs">{new Date(mySubmission.submittedAt).toLocaleDateString()}</span>
                              </div>
                              {mySubmission.deliveryLink && (
                                <a href={mySubmission.deliveryLink} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
                                  <FaExtLink className="w-3 h-3" /> Ver enlace de entrega
                                </a>
                              )}
                              {getSubmissionFiles(mySubmission).map((f, i) => (
                                <a
                                  key={i}
                                  href={`/api/download?url=${encodeURIComponent(f.url)}&filename=${encodeURIComponent(f.name)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-rose-400 hover:underline flex items-center gap-1"
                                >
                                  <FaFilePdf className="w-3 h-3" /> {f.name}
                                </a>
                              ))}
                              {mySubmission.feedback && (
                                <div className="p-3 rounded bg-violet-500/10 border border-violet-500/20">
                                  <p className="text-xs text-violet-300 font-semibold mb-1 flex items-center gap-1"><FaLightbulb className="w-3 h-3" /> Devolución:</p>
                                  <p className="text-sm text-slate-300 italic">"{mySubmission.feedback}"</p>
                                </div>
                              )}
                              {mySubmission.status !== 'aprobado' && (
                                <button
                                  type="button"
                                  onClick={() => setResubmitting((prev) => ({ ...prev, [moduleId]: true }))}
                                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600/20 text-amber-400 border border-amber-500/30 hover:bg-amber-600/30 transition-colors"
                                >
                                  <FaUpload className="w-3.5 h-3.5" /> Reenviar archivos del Módulo {module.order}
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="p-4 rounded-lg bg-slate-950/50 border border-slate-800 space-y-3">
                              <p className="text-sm text-slate-300 font-medium">
                                {mySubmission
                                  ? `🔄 Reenviar entrega — Módulo ${module.order}: ${module.title}`
                                  : '📤 Entrega tu resolución'}
                              </p>
                              {mySubmission && (
                                <p className="text-xs text-amber-400">
                                  Los archivos nuevos reemplazan a los anteriores y la entrega vuelve a estado pendiente.
                                </p>
                              )}

                              <input
                                type="url"
                                value={deliveryLinks[moduleId] || ''}
                                onChange={(e) => setDeliveryLinks((prev) => ({ ...prev, [moduleId]: e.target.value }))}
                                placeholder="Pegá un enlace (Drive, Docs, GitHub, etc.) - opcional"
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />

                              <label htmlFor={`file-${moduleId}`} className="block cursor-pointer">
                                <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm transition-colors bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700">
                                  <FaUpload className="w-4 h-4" />
                                  Subir PDF(s) (obligatorio, podés elegir varios) *
                                </div>
                              </label>
                              <input
                                id={`file-${moduleId}`}
                                type="file"
                                accept=".pdf,application/pdf"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  const selected = Array.from(e.target.files || []);
                                  const invalid = selected.some(
                                    (f) => f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')
                                  );
                                  if (invalid) {
                                    Swal.fire({
                                      ...swalBase,
                                      icon: 'error',
                                      title: 'Archivo no válido',
                                      text: 'Solo se permiten archivos en formato PDF.',
                                      confirmButtonColor: '#ef4444',
                                    });
                                    e.target.value = '';
                                    return;
                                  }
                                  setDeliveryFiles((prev) => ({ ...prev, [moduleId]: [...(prev[moduleId] || []), ...selected] }));
                                  e.target.value = ''; // permite volver a elegir el mismo archivo
                                }}
                              />

                              {selectedFiles.length > 0 && (
                                <div className="space-y-2">
                                  {selectedFiles.map((file, idx) => (
                                    <div key={idx} className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 p-2 rounded-lg text-sm">
                                      <span className="text-emerald-400 truncate flex items-center gap-2">
                                        <FaFilePdf className="w-3 h-3" /> {file.name}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeliveryFiles((prev) => ({ ...prev, [moduleId]: prev[moduleId].filter((_, i) => i !== idx) }))
                                        }
                                        className="px-2 text-rose-400 hover:text-rose-300"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <button
                                onClick={() => handleComplete(moduleId)}
                                disabled={isSubmitting || selectedFiles.length === 0}
                                className={`w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                                  selectedFiles.length === 0
                                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                }`}
                              >
                                {isSubmitting ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                                {isSubmitting
                                  ? 'Enviando...'
                                  : `${mySubmission ? 'Reenviar' : 'Enviar'} Resolución (${selectedFiles.length})`}
                              </button>
                              {mySubmission && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResubmitting((prev) => ({ ...prev, [moduleId]: false }));
                                    setDeliveryFiles((prev) => ({ ...prev, [moduleId]: [] }));
                                  }}
                                  className="w-full sm:w-auto sm:ml-2 px-6 py-2.5 rounded-lg text-sm font-medium bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700"
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {!unlocked && (
                        <div className="mt-4 p-4 rounded-lg bg-slate-800/30 border border-slate-700 text-center">
                          <FaLock className="inline-block text-slate-600 mb-2" />
                          <p className="text-sm text-slate-400">
                            Este módulo se desbloqueará cuando el anterior sea <strong className="text-emerald-400">aprobado</strong> (o cuando el profesor lo habilite manualmente).
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}