'use client';

import { useParams } from 'next/navigation';
import { ProjectWorkspace } from '@/features-conper-editor-usecase/case-studio/components/workspace/ProjectWorkspace';


// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 180;

export default function ProyectoCasosDeUsoPage() {
  const { id } = useParams<{ id: string }>();
  // Ajusta la altura si tu layout tiene una barra superior: calc(100dvh - 64px)
  return (
    <div style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}>
      <ProjectWorkspace projectId={id} />
    </div>
  );
}
