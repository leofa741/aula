import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/auth';

export interface SessionUser { id: string; role: string; email: string; name: string }

/** Usuario de la sesión de next-auth (cookie). */
export async function getUser(_req: NextRequest): Promise<SessionUser | null> {
  try {
    const session = await getServerSession(authOptions);
    const u: any = session?.user;
    if (!u?.id) return null;
    return { id: String(u.id), role: String(u.role ?? ''), email: String(u.email ?? '').trim().toLowerCase(), name: String(u.name ?? '') };
  } catch {
    return null;
  }
}

export const isAdmin = (u: SessionUser) => u.role === 'admin' || u.role === 'superadmin';
export const fail = (message: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ message, ...extra }, { status });

export async function readJson(req: NextRequest, maxBytes: number): Promise<{ body?: any; error?: NextResponse }> {
  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) return { error: fail('La solicitud es demasiado grande', 413) };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: fail('JSON inválido', 400) };
  }
}
