'use client';

import Link from 'next/link';
import StaffDashboard from '@/app/components/diagnostico/StaffDashboard';
import { useGuard } from '@/app/components/diagnostico/useGuard';

export default function GestionDiagnosticoPage() {
  const { ready } = useGuard(true);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-transparent border-r-fuchsia-500 border-t-violet-500" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 pb-16 pt-40 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="bg-gradient-to-r from-white to-slate-400 bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
              Diagnóstico · Panel docente
            </h1>
            <p className="mt-2 text-slate-400">Mirá cómo llegan tus alumnos y administrá el banco de preguntas.</p>
          </div>
          <Link
            href="/aula/diagnostico"
            className="inline-flex items-center rounded-lg border border-slate-700/50 bg-slate-800/50 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-700/50 hover:text-white"
          >
            Ver como alumno
          </Link>
        </div>
        <StaffDashboard />
      </div>
    </main>
  );
}
