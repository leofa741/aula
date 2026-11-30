import { getServerSession } from 'next-auth';
import mongoose from 'mongoose';
import { authOptions } from '@/app/lib/auth';

export const STAFF_ROLES = ['admin', 'superadmin', 'profesor'];

export interface DiagUser {
  id: string;
  role: string;
  name?: string | null;
}

export async function getUser(): Promise<DiagUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  return { id: session.user.id, role: session.user.role, name: session.user.name };
}

export const isStaff = (user: DiagUser) => STAFF_ROLES.includes(user.role);
export const isValidId = (id: unknown): id is string =>
  typeof id === 'string' && mongoose.isValidObjectId(id);

export const studentName = (s: { name?: string; lastName?: string; email?: string } | null) =>
  s ? `${s.name ?? ''} ${s.lastName ?? ''}`.trim() || s.email || 'Alumno' : 'Alumno eliminado';
