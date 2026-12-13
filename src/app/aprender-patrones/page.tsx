'use client';

import { PatternsAcademy } from '@/features-patrones/patterns-academy';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 145;

export default function AprenderPatronesPage() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login'); // ⚠️ Cambia '/login' por la ruta real de tu login
  }, [status, router]);

  if (status === 'loading') {
    return <div className="flex items-center justify-center h-screen bg-slate-950 text-white">Cargando sesión...</div>;
  }
  if (status === 'unauthenticated') return null;

  return (
    <main style={{ maxWidth: 1500, margin: '0 auto', padding: `${NAV_H}px 12px 12px` }}>
      <PatternsAcademy />
    </main>
  );
}
