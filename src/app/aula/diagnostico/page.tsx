'use client';

import Link from 'next/link';
import StudentPanel from '@/app/components/diagnostico/StudentPanel';
import { useGuard } from '@/app/components/diagnostico/useGuard';

export default function DiagnosticoPage() {
  const { ready, isStaff, name } = useGuard();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-transparent border-r-fuchsia-500 border-t-violet-500" />
      </div>
    );
  }

  return (
    // pt-40 deja lugar para el navbar fijo: ajustalo si tu navbar es más alto o más bajo.
    <main className="min-h-screen bg-slate-950 px-4 pb-16 pt-40 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="bg-gradient-to-r from-white to-slate-400 bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
              Diagnóstico de conocimientos
            </h1>
            <p className="mt-2 text-slate-400">Hola, {name}. Descubrí en qué punto estás para empezar desde ahí.</p>
          </div>
          {isStaff && (
            <Link
              href="/aula/diagnostico/gestion"
              className="inline-flex items-center rounded-lg border border-slate-700/50 bg-slate-800/50 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-700/50 hover:text-white"
            >
              Ir al panel docente
            </Link>
          )}
        </div>
        <StudentPanel />
      </div>
    </main>
  );
}
