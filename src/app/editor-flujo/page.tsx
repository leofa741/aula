// app/editor-flujo/page.tsx

import FlowEditor from "../components/editor-flujo/FlowEditor";

// Altura de tu nav en píxeles (ajustala hasta que quede justo)
const NAV_H = 110;

export const metadata = { title: 'Editor de Diagramas de Flujo' };

export default function EditorFlujoPage() {
 
  
   return (
     <div style={{ paddingTop: NAV_H, "--poo-offset": `${NAV_H}px` } as React.CSSProperties}>
      <FlowEditor />
      
    </div>
  );
}
     