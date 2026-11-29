import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Editor from "../components/poo/Editor";

export const metadata: Metadata = {
  title: "Editor visual de POO",
  description: "Armá clases y relaciones arrastrando piezas y mirá el código generado.",
};

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 110;

export default function EditorPooPage() {
  return (
    <div
      style={
        { paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as CSSProperties
      }
    >
      <Editor />
    </div>
  );
}