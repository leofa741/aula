import type { Metadata } from "next";
import { ERWorkspace } from "../components/er-to-class-sin-persistencia";
import { getServerSession } from "next-auth";
import { authOptions } from "../lib/auth";
import { redirect } from "next/navigation";


// Altura de tu nav en píxeles (ajústala hasta que quede justo, ej: 110 o 160)
const NAV_H = 150;


export const metadata: Metadata = { title: "Diagrama Entidad-Relación" };

export default async function DiagramaERPage() {

    // 1. Obtenemos la sesión en el servidor
    const session = await getServerSession(authOptions);
  
    // 2. Si no hay sesión, redirigimos inmediatamente al login
    if (!session) {
      redirect('/login'); // ⚠️ Cambia '/login' por la ruta real de tu página de inicio de sesión
    }

  return (
    <div style={{ height: "100dvh", paddingTop: NAV_H }}>
      <ERWorkspace storageKey="mi-plataforma:diagrama-er" />
    </div>
  );
}

