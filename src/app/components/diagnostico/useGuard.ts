'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

const STAFF = ['admin', 'superadmin', 'profesor'];

/** Redirige al login si no hay sesión y, con staffOnly, saca a los alumnos de las pantallas docentes. */
export function useGuard(staffOnly = false) {
  const { status, data } = useSession();
  const router = useRouter();
  const role = data?.user?.role ?? 'alumno';
  const isStaff = STAFF.includes(role);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
    else if (status === 'authenticated' && staffOnly && !isStaff) router.push('/aula/diagnostico');
  }, [status, staffOnly, isStaff, router]);

  return {
    ready: status === 'authenticated' && (!staffOnly || isStaff),
    isStaff,
    name: data?.user?.name ?? 'Usuario',
  };
}
