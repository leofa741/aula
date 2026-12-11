'use client';

import { useParams } from 'next/navigation';
import { NotebookWorkspace } from '@/features/case-studio/components/notebook/NotebookWorkspace';

// Altura de tu nav en píxeles (ajústala hasta que quede justo, ej: 110 o 160)
const NAV_H = '150px';

export default function CuadernoPage() {
  const { id } = useParams<{ id: string }>();
  // Ajusta la altura si tu layout tiene barra superior: calc(100dvh - 64px)
  return (
    <div style={{ height: '100dvh' }}>
      <div style={{ height: NAV_H }} />
      <NotebookWorkspace notebookId={id} />
    </div>
  );
}

