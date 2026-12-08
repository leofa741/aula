'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { UseCaseEditor, sampleDocument } from '../../features-sinper/use-case-editor';

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 180;

export default function CasosDeUsoPage() {
  const { status } = useSession();
  const router = useRouter();
  

  useEffect(() => {
    // Si el estado es 'unauthenticated', redirigimos al login
    if (status === 'unauthenticated') {
      router.push('/login'); // ⚠️ Cambia '/login' por la ruta real de tu login
    }
  }, [status, router]);

  // 1. Mientras verifica la sesión, mostramos un cargando (evita el "flash" de contenido)
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950 text-white">
        Cargando sesión...
      </div>
    );
  }

  // 2. Si no está autenticado, no renderizamos nada (la redirección ya está en camino)
  if (status === 'unauthenticated') {
    return null;
  }

  // 3. Si está autenticado, mostramos el editor
  return (
    <div style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}>
      <UseCaseEditor initialDocument={sampleDocument()} storageKey="casos-de-uso:demo" />
    </div>
  );
}