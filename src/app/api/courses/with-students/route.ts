import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';
import connectDB from '@/app/lib/mongoose';
import Course from '@/app/models/Course';

export async function GET() {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    if (!session || !['admin', 'superadmin', 'profesor'].includes(session.user.role)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }

    const courses = await Course.find()
      .populate('students', 'name email')
      .populate('professor', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, courses }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error interno', details: error.message }, { status: 500 });
  }
}