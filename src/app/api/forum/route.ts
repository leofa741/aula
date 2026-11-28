import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import ForumPost from '@/app/models/ForumPost';
import '@/app/models/Course'; // ✅ ESTA LÍNEA REGISTRA EL MODELO COURSE EN MONGOOSE

// ✅ GET: Obtener posts del foro
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId');
    const tag = searchParams.get('tag');
    const resolved = searchParams.get('resolved');

    const query: any = {};
    if (courseId) query.courseId = courseId;
    if (tag) query.tags = tag;
    if (resolved === 'true') query.isResolved = true;
    if (resolved === 'false') query.isResolved = false;

    const posts = await ForumPost.find(query)
      .sort({ createdAt: -1 })
      .populate('courseId', 'title')
      .lean();

    return NextResponse.json({ success: true, posts }, { status: 200 });
  } catch (error: any) {
    console.error('Error al obtener posts:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}


// ✅ POST: Crear nuevo post
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const body = await req.json();
    const { title, content, courseId, courseTitle, tags } = body;

    if (!title || !content) {
      return NextResponse.json({ error: 'Título y contenido son obligatorios' }, { status: 400 });
    }

    // 1. CREAR EL POST EN LA BASE DE DATOS
    const newPost = await ForumPost.create({
      title: title.trim(),
      content: content.trim(),
      courseId: courseId || null,
      courseTitle: courseTitle || '',
      authorId: session.user.id,
      authorName: session.user.name || 'Usuario',
      authorEmail: session.user.email || '',
      tags: tags || [],
      replies: [],
      upvotes: [],
      downvotes: [],
      isResolved: false,
    });

    // ========================================================================
    // 2. DISPARAR NOTIFICACIÓN POR CORREO EN SEGUNDO PLANO (Fire and Forget)
    // ========================================================================
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    
    // ⚠️ NOTA: No usamos 'await' aquí intencionalmente. 
    // Esto permite que la API responda al usuario inmediatamente mientras 
    // los correos se envían en segundo plano.
    fetch(`${baseUrl}/api/notify-new-post`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        postTitle: newPost.title,
        // 👇 AJUSTA ESTA URL a la ruta real donde se ve el post en tu frontend
        postUrl: `${baseUrl}/foro/post/${newPost._id}`, 
        courseTitle: newPost.courseTitle || 'Foro General'
      })
    }).catch((err) => {
      // Si falla el envío de correos, solo lo registramos, pero NO fallamos la creación del post
      console.error('⚠️ Error disparando notificación de email:', err);
    });
    // ========================================================================

    // 3. RESPONDER AL USUARIO QUE EL POST SE CREÓ CON ÉXITO
    return NextResponse.json({ success: true, post: newPost }, { status: 201 });

  } catch (error: any) {
    console.error('Error al crear post:', error);
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}