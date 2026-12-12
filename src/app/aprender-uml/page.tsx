'use client';

import { UmlAcademy } from '@/featuresuml/uml-academy';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 100;

export default function AprenderUmlPage() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    // Si no inició sesión, lo mandamos al login
    if (status === 'unauthenticated') {
      router.push('/login'); // ⚠️ Cambia '/login' por la ruta real de tu login
    }
  }, [status, router]);

  // Mientras verifica la sesión, mostramos un cargando (evita el "flash" de contenido)
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950 text-white">
        Cargando sesión...
      </div>
    );
  }

  // Si no está autenticado no renderizamos nada (la redirección ya está en camino)
  if (status === 'unauthenticated') {
    return null;
  }

  return (
    <main style={{ maxWidth: 1500, margin: '0 auto', padding: `${NAV_H}px 12px 12px` }}>
      <UmlAcademy />
    </main>
  );
}