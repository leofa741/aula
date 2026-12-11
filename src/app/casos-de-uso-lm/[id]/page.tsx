'use client';

import { useParams } from 'next/navigation';
import { ProjectWorkspace } from '@/features/case-studio/components/workspace/ProjectWorkspace';

export default function ProyectoCasosDeUsoPage() {
  const { id } = useParams<{ id: string }>();
  // Ajusta la altura si tu layout tiene una barra superior: calc(100dvh - 64px)
  return (
    <div style={{ height: '100dvh' }}>
      <ProjectWorkspace projectId={id} />
    </div>
  );
}
