// app/editor-flujo/page.tsx
import FlowEditor from "../components/editor-flujo/FlowEditor";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth"; // ⚠️ Ajusta esta ruta si tu archivo de configuración de next-auth está en otro lugar

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 110;

export const metadata = { title: 'Editor de Diagramas de Flujo' };

export default async function EditorFlujoPage() {
  // 1. Obtenemos la sesión en el servidor
  const session = await getServerSession(authOptions);

  // 2. Si no hay sesión, redirigimos inmediatamente al login
  if (!session) {
    redirect('/login'); // ⚠️ Cambia '/login' por la ruta real de tu página de inicio de sesión (ej: '/auth/signin')
  }
 
  // 3. Si está autenticado, renderizamos el editor
  return (
    <div style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}>
      <FlowEditor />
    </div>
  );
}