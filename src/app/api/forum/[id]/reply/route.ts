import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import ForumPost from '@/app/models/ForumPost';

// ✅ POST: Agregar respuesta a un post
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { content } = body;

    if (!content || content.trim() === '') {
      return NextResponse.json({ error: 'El contenido es obligatorio' }, { status: 400 });
    }

    const post = await ForumPost.findById(id);
    if (!post) return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });

    const newReply = {
      userId: session.user.id,
      userName: session.user.name || 'Usuario',
      userRole: (session.user as any).role || 'alumno',
      content: content.trim(),
      createdAt: new Date(),
    };

    post.replies.push(newReply);
    await post.save();

    return NextResponse.json({ success: true, reply: newReply, replies: post.replies }, { status: 201 });
  } catch (error: any) {
    console.error('Error al agregar respuesta:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}