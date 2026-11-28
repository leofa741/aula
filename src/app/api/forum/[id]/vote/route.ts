import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import ForumPost from '@/app/models/ForumPost';

// ✅ POST: Votar un post (upvote o downvote)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { voteType } = body; // 'up' o 'down'

    const post = await ForumPost.findById(id);
    if (!post) return NextResponse.json({ error: 'Post no encontrado' }, { status: 404 });

    const userId = session.user.id;
    const userObjectId = userId;

    if (voteType === 'up') {
      // Si ya tenía upvote, lo quita (toggle)
      if (post.upvotes.some((id: any) => id.toString() === userObjectId)) {
        post.upvotes = post.upvotes.filter((id: any) => id.toString() !== userObjectId);
      } else {
        post.upvotes.push(userObjectId as any);
        // Quitar de downvotes si estaba
        post.downvotes = post.downvotes.filter((id: any) => id.toString() !== userObjectId);
      }
    } else if (voteType === 'down') {
      if (post.downvotes.some((id: any) => id.toString() === userObjectId)) {
        post.downvotes = post.downvotes.filter((id: any) => id.toString() !== userObjectId);
      } else {
        post.downvotes.push(userObjectId as any);
        post.upvotes = post.upvotes.filter((id: any) => id.toString() !== userObjectId);
      }
    }

    await post.save();
    return NextResponse.json({ 
      success: true, 
      upvotes: post.upvotes.length, 
      downvotes: post.downvotes.length 
    }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}