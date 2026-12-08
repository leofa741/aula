import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth"; // ⚠️ Ajusta esta ruta a tu archivo de configuración de next-auth
import Editor from "../components/poo/Editor";

export const metadata: Metadata = {
  title: "Editor visual de POO",
  description: "Armá clases y relaciones arrastrando piezas y mirá el código generado.",
};

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 150;

export default async function EditorPooPage() {
  // 1. Obtenemos la sesión en el servidor
  const session = await getServerSession(authOptions);

  // 2. Si no hay sesión, redirigimos inmediatamente al login
  if (!session) {
    redirect('/login'); // ⚠️ Cambia '/login' por la ruta real de tu página de inicio de sesión
  }

  // 3. Si está autenticado, renderizamos el editor
  return (
    <div style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}>     
      <Editor />
    </div>
  );
}