import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import ForumPost from '@/app/models/ForumPost';

// ✅ GET: Obtener un post específico con sus respuestas
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const post = await ForumPost.findById(id)
      .populate('courseId', 'title')
      .lean();
    
    if (!post) return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });
    return NextResponse.json({ success: true, post }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}

// ✅ PUT: Actualizar post (marcar como resuelto, editar, etc.)
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { isResolved, title, content, tags } = body;

    const post = await ForumPost.findById(id);
    if (!post) return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });

    // Solo el autor o un profesor/admin puede marcar como resuelto o editar
    const isAuthor = post.authorId.toString() === session.user.id;
    const isStaff = ['admin', 'superadmin', 'profesor'].includes((session.user as any).role || 'alumno');

    if (!isAuthor && !isStaff) {
      return NextResponse.json({ error: 'No tienes permiso' }, { status: 403 });
    }

    if (isResolved !== undefined) post.isResolved = isResolved;
    if (title) post.title = title;
    if (content) post.content = content;
    if (tags) post.tags = tags;

    await post.save();
    return NextResponse.json({ success: true, post }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}

// ✅ DELETE: Eliminar post
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id } = await params;
    const post = await ForumPost.findById(id);
    if (!post) return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });

    const isAuthor = post.authorId.toString() === session.user.id;
    const isStaff = ['admin', 'superadmin', 'profesor'].includes((session.user as any).role || 'alumno');

    if (!isAuthor && !isStaff) {
      return NextResponse.json({ error: 'No tienes permiso' }, { status: 403 });
    }

    await ForumPost.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Post eliminado' }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}