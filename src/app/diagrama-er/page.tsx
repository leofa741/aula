import type { Metadata } from "next";
import { MyDiagrams } from "../components/er-to-class";

// Altura de tu nav en píxeles (ajústala hasta que quede justo, ej: 110 o 160)
const NAV_H = 150;

export const metadata: Metadata = { title: "Mis diagramas ER" };

export default function MisDiagramasPage() {
  return <MyDiagrams basePath="/diagrama-er" />;
}
