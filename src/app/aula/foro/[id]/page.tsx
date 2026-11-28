'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaArrowLeft, FaSpinner, FaComments, FaCheckCircle, FaClock, FaUser, FaTag, FaThumbsUp, FaThumbsDown, FaReply, FaTrash, FaEdit } from 'react-icons/fa';
import Swal from 'sweetalert2';

const theme = { bg: 'bg-slate-950', bgCard: 'bg-slate-900/80', border: 'border-slate-700/50', textPrimary: 'text-white', textSecondary: 'text-slate-400' };

interface Reply {
  _id: string;
  userId: string;
  userName: string;
  userRole: string;
  content: string;
  createdAt: string;
}

interface ForumPost {
  _id: string;
  title: string;
  content: string;
  courseId?: any;
  courseTitle?: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  tags: string[];
  replies: Reply[];
  upvotes: string[];
  downvotes: string[];
  isResolved: boolean;
  createdAt: string;
}

export default function ForumPostDetailPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;

  const [post, setPost] = useState<ForumPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [replyContent, setReplyContent] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const fetchPost = async () => {
    try {
      const res = await fetch(`/api/forum/${postId}`);
      if (res.ok) {
        const data = await res.json();
        setPost(data.post);
      }
    } catch (error) {
      console.error('Error cargando post:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated' && postId) fetchPost();
  }, [status, postId]);

  const handleVote = async (voteType: 'up' | 'down') => {
    try {
      const res = await fetch(`/api/forum/${postId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voteType }),
      });
      if (res.ok) {
        const data = await res.json();
        setPost(prev => prev ? { ...prev, upvotes: new Array(data.upvotes).fill('x'), downvotes: new Array(data.downvotes).fill('x') } : prev);
        fetchPost();
      }
    } catch (error) {
      console.error('Error al votar:', error);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyContent.trim()) return;

    setSubmittingReply(true);
    try {
      const res = await fetch(`/api/forum/${postId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: replyContent }),
      });

      if (res.ok) {
        setReplyContent('');
        await fetchPost();
        Swal.fire({ icon: 'success', title: '¡Respuesta publicada!', timer: 1500, showConfirmButton: false, background: '#0f172a', color: '#f1f5f9' });
      } else {
        throw new Error('Error al responder');
      }
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo publicar la respuesta', background: '#0f172a', color: '#f1f5f9' });
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleToggleResolved = async () => {
    try {
      const res = await fetch(`/api/forum/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isResolved: !post?.isResolved }),
      });
      if (res.ok) {
        await fetchPost();
        Swal.fire({ icon: 'success', title: post?.isResolved ? 'Marcado como pendiente' : '¡Marcado como resuelto!', timer: 1500, showConfirmButton: false, background: '#0f172a', color: '#f1f5f9' });
      }
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo actualizar', background: '#0f172a', color: '#f1f5f9' });
    }
  };

  const handleDelete = async () => {
    const result = await Swal.fire({ title: '¿Eliminar publicación?', text: 'Esta acción no se puede deshacer.', icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444', background: '#0f172a', color: '#f1f5f9' });
    if (result.isConfirmed) {
      try {
        const res = await fetch(`/api/forum/${postId}`, { method: 'DELETE' });
        if (res.ok) {
          router.push('/aula/foro');
        }
      } catch (error) {
        Swal.fire({ icon: 'error', title: 'Error', background: '#0f172a', color: '#f1f5f9' });
      }
    }
  };

  if (status === 'loading' || loading) {
    return <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}><FaSpinner className="animate-spin text-4xl text-cyan-500" /></div>;
  }

  if (!post) {
    return (
      <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}>
        <div className="text-center">
          <FaComments className="mx-auto text-4xl text-slate-600 mb-4" />
          <p className="text-slate-400">Publicación no encontrada.</p>
          <button onClick={() => router.push('/aula/foro')} className="mt-4 px-4 py-2 rounded-lg bg-cyan-600 text-white text-sm">Volver al foro</button>
        </div>
      </div>
    );
  }

  const isAuthor = post.authorId === session?.user?.id;
  const isStaff = ['admin', 'superadmin', 'profesor'].includes((session?.user as any)?.role || 'alumno');
  const score = post.upvotes.length - post.downvotes.length;

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-cyan-500/10 via-blue-500/10 to-indigo-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-4 mb-8 mt-20">
          <button onClick={() => router.push('/aula/foro')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <FaArrowLeft />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-bold text-white">Foro del Aula Virtual</h1>
          </div>
        </div>

        {/* Post Principal */}
        <div className={`${theme.bgCard} border ${post.isResolved ? 'border-emerald-500/30' : theme.border} rounded-2xl p-6 mb-6`}>
          <div className="flex items-start gap-4">
            {/* Votos */}
            <div className="flex flex-col items-center gap-2">
              <button onClick={() => handleVote('up')} className="p-2 rounded-lg bg-slate-800 hover:bg-cyan-600/20 text-slate-400 hover:text-cyan-400 transition-colors">
                <FaThumbsUp className="w-4 h-4" />
              </button>
              <span className="text-lg font-bold text-cyan-400">{score}</span>
              <button onClick={() => handleVote('down')} className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600/20 text-slate-400 hover:text-rose-400 transition-colors">
                <FaThumbsDown className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                {post.isResolved && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                    <FaCheckCircle className="w-3 h-3" /> Resuelto
                  </span>
                )}
                {post.courseTitle && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 text-xs font-medium">
                    {post.courseTitle}
                  </span>
                )}
                {post.tags.map((tag, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-xs">
                    <FaTag className="w-2 h-2" /> {tag}
                  </span>
                ))}
              </div>

              <h2 className="text-2xl font-bold text-white mb-3">{post.title}</h2>
              <p className="text-slate-300 whitespace-pre-wrap leading-relaxed mb-4">{post.content}</p>

              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <FaUser className="w-4 h-4" />
                  <span className="font-medium text-white">{post.authorName}</span>
                  <span>·</span>
                  <FaClock className="w-3 h-3" />
                  <span>{new Date(post.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                {(isAuthor || isStaff) && (
                  <div className="flex gap-2">
                    <button onClick={handleToggleResolved} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${post.isResolved ? 'bg-amber-600/20 text-amber-400 hover:bg-amber-600/30' : 'bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30'}`}>
                      <FaCheckCircle className="w-3 h-3 inline mr-1" /> {post.isResolved ? 'Reabrir' : 'Marcar resuelto'}
                    </button>
                    <button onClick={handleDelete} className="px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-400 hover:bg-rose-600/30 text-xs font-medium transition-colors">
                      <FaTrash className="w-3 h-3 inline mr-1" /> Eliminar
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Respuestas */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <FaComments className="text-cyan-400" /> Respuestas ({post.replies.length})
          </h3>

          {post.replies.length === 0 ? (
            <div className={`${theme.bgCard} border ${theme.border} rounded-xl p-8 text-center`}>
              <FaReply className="mx-auto text-2xl text-slate-600 mb-3" />
              <p className="text-slate-400 text-sm">Aún no hay respuestas. ¡Sé el primero en ayudar!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {post.replies.map((reply) => (
                <div key={reply._id} className={`${theme.bgCard} border ${theme.border} rounded-xl p-4`}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-600 to-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                      {reply.userName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-semibold text-white">{reply.userName}</span>
                        {reply.userRole === 'profesor' && (
                          <span className="px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 text-[10px] font-medium">Profesor</span>
                        )}
                        {reply.userRole === 'admin' && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[10px] font-medium">Admin</span>
                        )}
                        <span className="text-xs text-slate-500">·</span>
                        <span className="text-xs text-slate-500">{new Date(reply.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{reply.content}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Formulario de Respuesta */}
        <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6`}>
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <FaReply className="text-cyan-400" /> Tu Respuesta
          </h3>
          <form onSubmit={handleReply} className="space-y-4">
            <textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              required
              rows={4}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm resize-none"
              placeholder="Comparte tu conocimiento, ayuda a resolver la duda..."
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingReply || !replyContent.trim()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-cyan-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {submittingReply ? <FaSpinner className="animate-spin" /> : <FaReply />}
                {submittingReply ? 'Publicando...' : 'Publicar Respuesta'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}