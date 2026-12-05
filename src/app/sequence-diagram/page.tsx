import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth"; // ⚠️ Ajusta esta ruta si tu archivo de configuración de next-auth está en otro lugar

// Se importa el archivo del editor (marcado "use client") y no el índice,
// para que react-dom/server de los exportadores no entre en el árbol de servidor.
import { SequenceDiagramEditor } from "@/app/components/sequence-diagram/SequenceDiagramEditor";

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 160;

export const metadata: Metadata = {
  title: "Editor de diagramas de secuencia",
  description: "Diseña diagramas de secuencia UML y expórtalos a SVG, PNG, PlantUML, Mermaid o JSON.",
};

export default async function SequenceDiagramPage() {
  // 1. Obtenemos la sesión en el servidor
  const session = await getServerSession(authOptions);

  // 2. Si no hay sesión, redirigimos inmediatamente al login
  if (!session) {
    redirect('/login'); // ⚠️ Cambia '/login' por la ruta real de tu página de inicio de sesión
  }

  // 3. Si está autenticado, renderizamos el editor
  return (
    <SequenceDiagramEditor
      // Autoguarda en localStorage. Pasa `storageKey={null}` y usa `onChange` para guardar en tu API.
      storageKey="sequence-diagram:v1"
      style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}
    />
  );
}