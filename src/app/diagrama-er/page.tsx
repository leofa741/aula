import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth"; // ⚠️ Ajusta esta ruta si tu archivo de configuración de next-auth está en otro lugar
import { ERDiagramEditor } from "../components/er-editor";

export const metadata: Metadata = { 
  title: "Diagrama Entidad-Relación" 
};

// Altura de tu nav en píxeles (ajústala hasta que quede justo, ej: 110 o 160)
const NAV_H = 140;

export default async function DiagramaERPage() {
  // 1. Obtenemos la sesión en el servidor
  const session = await getServerSession(authOptions);

  // 2. Si no hay sesión, redirigimos inmediatamente al login
  if (!session) {
    redirect('/login'); // ⚠️ Cambia '/login' por la ruta real de tu página de inicio de sesión
  }

  // 3. Si está autenticado, renderizamos el editor con el espaciado superior
  return (
    <div style={{ height: "100dvh", paddingTop: NAV_H }}>
      <ERDiagramEditor storageKey="mi-plataforma:diagrama-er" />
    </div>
  );
}