'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaArrowLeft, FaSpinner, FaComments, FaPlus, FaCheckCircle, FaClock, FaUser, FaTag, FaThumbsUp, FaThumbsDown, FaSearch, FaFilter } from 'react-icons/fa';
import Swal from 'sweetalert2';

const theme = { bg: 'bg-slate-950', bgCard: 'bg-slate-900/80', border: 'border-slate-700/50', textPrimary: 'text-white', textSecondary: 'text-slate-400' };

interface ForumPost {
  _id: string;
  title: string;
  content: string;
  courseId?: any;
  courseTitle?: string;
  authorName: string;
  authorEmail: string;
  tags: string[];
  replies: any[];
  upvotes: string[];
  downvotes: string[];
  isResolved: boolean;
  createdAt: string;
}

export default function ForumPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewPostModal, setShowNewPostModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'resolved' | 'pending'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const fetchPosts = async () => {
    try {
      const res = await fetch('/api/forum');
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error('Error cargando posts:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated') fetchPosts();
  }, [status]);

  const filteredPosts = posts.filter(post => {
    const matchesFilter = 
      filter === 'all' ? true :
      filter === 'resolved' ? post.isResolved :
      !post.isResolved;
    
    const matchesSearch = post.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         post.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         post.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    
    return matchesFilter && matchesSearch;
  });

  if (status === 'loading' || loading) {
    return <div className={`min-h-screen ${theme.bg} flex items-center justify-center`}><FaSpinner className="animate-spin text-4xl text-violet-500" /></div>;
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.textPrimary} relative`}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-cyan-500/10 via-blue-500/10 to-indigo-500/10 rounded-full blur-3xl opacity-30" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-4 mb-8 mt-20">
          <button onClick={() => router.push('/gestion')} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
            <FaArrowLeft />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <FaComments className="text-cyan-400" /> Foro del Aula Virtual
            </h1>
            <p className="text-slate-400 text-sm mt-1">Comparte dudas, ayuda a compañeros y aprende colaborativamente.</p>
          </div>
          <button 
            onClick={() => setShowNewPostModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-cyan-900/20 transition-all text-sm"
          >
            <FaPlus className="w-4 h-4" /> Nueva Publicación
          </button>
        </div>

        {/* Filtros y Búsqueda */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por título, contenido o tags..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setFilter('all')} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${filter === 'all' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
              Todos
            </button>
            <button onClick={() => setFilter('pending')} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${filter === 'pending' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
              Pendientes
            </button>
            <button onClick={() => setFilter('resolved')} className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${filter === 'resolved' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
              Resueltos
            </button>
          </div>
        </div>

        {/* Lista de Posts */}
        {filteredPosts.length === 0 ? (
          <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-12 text-center`}>
            <FaComments className="mx-auto text-4xl text-slate-600 mb-4" />
            <p className="text-slate-400">No hay publicaciones aún. ¡Sé el primero en compartir una duda!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => (
              <Link key={post._id} href={`/aula/foro/${post._id}`} className="block">
                <div className={`${theme.bgCard} border ${post.isResolved ? 'border-emerald-500/30' : theme.border} rounded-xl p-5 hover:border-cyan-500/30 transition-all hover:shadow-lg group`}>
                  <div className="flex items-start gap-4">
                    {/* Votos */}
                    <div className="flex flex-col items-center gap-1 min-w-[50px]">
                      <span className="text-lg font-bold text-cyan-400">{post.upvotes.length - post.downvotes.length}</span>
                      <span className="text-[10px] text-slate-500 uppercase">votos</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {post.isResolved && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-medium">
                            <FaCheckCircle className="w-2.5 h-2.5" /> Resuelto
                          </span>
                        )}
                        {post.courseTitle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 border border-violet-500/20 text-[10px] font-medium">
                            {post.courseTitle}
                          </span>
                        )}
                        {post.tags.slice(0, 3).map((tag, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px]">
                            <FaTag className="w-2 h-2" /> {tag}
                          </span>
                        ))}
                      </div>

                      <h3 className="text-lg font-semibold text-white group-hover:text-cyan-300 transition-colors mb-1 truncate">
                        {post.title}
                      </h3>
                      <p className="text-sm text-slate-400 line-clamp-2 mb-3">{post.content}</p>

                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <FaUser className="w-3 h-3" />
                          <span>{post.authorName}</span>
                          <span>·</span>
                          <FaClock className="w-3 h-3" />
                          <span>{new Date(post.createdAt).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1 text-slate-400">
                            <FaComments className="w-3 h-3" /> {post.replies.length} respuestas
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Modal Nueva Publicación */}
      {showNewPostModal && <NewPostModal onClose={() => setShowNewPostModal(false)} onCreated={() => { setShowNewPostModal(false); fetchPosts(); }} />}
    </div>
  );
}

function NewPostModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setSubmitting(true);
    try {
      const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t);
      const res = await fetch('/api/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, tags }),
      });

      if (res.ok) {
        Swal.fire({ icon: 'success', title: '¡Publicación creada!', timer: 1500, showConfirmButton: false, background: '#0f172a', color: '#f1f5f9' });
        onCreated();
      } else {
        throw new Error('Error al crear');
      }
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo crear la publicación', background: '#0f172a', color: '#f1f5f9' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full  max-w-2xl max-h-[90vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
          <FaPlus className="text-cyan-400" /> Nueva Publicación
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Título *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm" placeholder="Ej: No entiendo cómo funciona la herencia en POO" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Describe tu duda o caso *</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} required rows={6} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm resize-none" placeholder="Explica con detalle qué no entiendes, qué intentaste, qué error te aparece..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Tags (separados por coma)</label>
            <input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm" placeholder="ej: POO, JavaScript, dudas" />
          </div>
          <div className="flex gap-2 pt-2">
            <button type="submit" disabled={submitting} className="flex-1 py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold hover:shadow-lg disabled:opacity-50 text-sm">
              {submitting ? 'Publicando...' : 'Publicar'}
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-sm">Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
}