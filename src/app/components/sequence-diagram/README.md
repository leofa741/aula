# Editor de diagramas de secuencia (UML) para Next.js + React Flow

Editor visual de diagramas de secuencia con las convenciones de Enterprise Architect / UML 2.x, hecho con
`@xyflow/react` (React Flow v12). Exporta a **SVG, PNG, PlantUML, Mermaid y JSON**.

## Instalación

```bash
npm i @xyflow/react
```

Requisitos: Next.js 14/15 (App Router), React 18/19, TypeScript. El alias `@/` (el de `create-next-app`)
se usa solo en `app/sequence-diagram/page.tsx`; cámbialo si tu proyecto usa otro.

Copia al proyecto:

```
components/sequence-diagram/     ← todo el editor (carpeta completa)
app/sequence-diagram/page.tsx    ← la página (ruta /sequence-diagram)
```

No necesita Tailwind: el CSS está en `sequence-diagram.css` y todo cuelga de la clase `.sdx`.

## Uso

```tsx
// app/sequence-diagram/page.tsx  (componente de servidor: importa el archivo del editor, no el índice)
import { SequenceDiagramEditor } from "@/components/sequence-diagram/SequenceDiagramEditor";

export default function Page() {
  return <SequenceDiagramEditor style={{ height: "100vh" }} />;
}
```

| Prop | Descripción |
|---|---|
| `initialDiagram` | Diagrama inicial (`Diagram`). Si se omite: autoguardado local → ejemplo. |
| `onChange(diagram)` | Llamada (con *debounce* de 300 ms) tras cada cambio. Úsala para guardar en tu API. |
| `storageKey` | Clave de `localStorage` (por defecto `"sequence-diagram:v1"`). `null` desactiva el autoguardado. |
| `readOnly` | Oculta los paneles de edición; sigue permitiendo navegar y exportar. |
| `className`, `style` | Para dimensionar el contenedor (necesita altura; por defecto 100 % del padre, mín. 520 px). |

Guardar en tu backend:

```tsx
<SequenceDiagramEditor
  storageKey={null}
  initialDiagram={lessonDiagram}          // cargado desde tu API
  onChange={(d) => saveDiagram(lessonId, d)}
/>
```

## Qué incluye

**Participantes (lifelines):** objeto, actor, frontera, control, entidad, base de datos, componente; clasificador
(`nombre:Clase`), color de cabecera, reordenar arrastrando horizontalmente.

**Mensajes:** síncrono, asíncrono, retorno, crear, destruir, encontrado, perdido y mensaje a sí mismo.
Se crean arrastrando desde la línea de vida de un participante hasta otro (el puntero decide en qué momento
de la secuencia se inserta). Numeración automática activable.

**Activaciones:** las barras se calculan solas (la llamada síncrona abre, el retorno cierra; se anidan en las
llamadas recursivas) y se pueden forzar o impedir por mensaje.

**Fragmentos combinados:** alt, opt, loop, par, break, critical, neg, assert, ignore, consider, seq, strict.
Anidables, con varios operandos (alt/par), guardas y participantes cubiertos.

**Notas**, **panel de propiedades**, **lista de secuencia**, **deshacer/rehacer** (Ctrl+Z / Ctrl+Y),
**atajos** (Supr, Alt+↑/↓, Ctrl+D, Esc), **diagnóstico UML** (retorno sin llamada, uso tras destruir,
fragmentos que se cruzan, etc.) y **minimapa**.

## Exportación

| Formato | Para qué |
|---|---|
| **SVG** | Documentación, README, Confluence. Con marco UML `sd Título`. Lo que se exporta es el mismo dibujo que se ve en pantalla. |
| **PNG** | Imagen @2x. |
| **PlantUML** (`.puml`) | Versionar en Git, CI de documentación. |
| **Mermaid** (`.mmd`) | Se renderiza directamente en Markdown de GitHub/GitLab/Notion. |
| **JSON** | Formato nativo (versionado); se vuelve a importar con «Importar JSON». |

También por código: `exportSvg`, `exportPng`, `exportPlantUml`, `exportMermaid`, `exportJson`, `parseDiagram`
(desde `components/sequence-diagram`, en código de cliente).

### Equivalencias y límites de los exportadores de texto

- **PlantUML:** cobertura completa. Los operadores sin palabra clave propia (`neg`, `assert`, `ignore`,
  `consider`, `seq`, `strict`) se emiten como `group <operador> [guarda]`.
- **Mermaid:** no tiene tipos de participante ni mensajes *found/lost*. Boundary/control/entity/database/component
  se emiten como `participant` con el estereotipo «tipo» en el nombre; *found/lost* como mensaje al propio
  participante con sufijo `(found)`/`(lost)`; los operadores no nativos como `opt «operador»`.
  `create`/`destroy` requieren Mermaid ≥ 10.3.
- Dos fragmentos que se **cruzan** (sin anidarse) no se pueden expresar en PlantUML/Mermaid; el diagnóstico
  del editor lo marca como error.

## Modelo de datos

`Diagram` (ver `types.ts`) es JSON puro: `participants[]`, `rows[]` (mensajes y notas **en orden temporal**),
`fragments[]` (rangos de filas por id) y `settings`. El eje vertical es *tiempo*, no coordenadas libres:
por eso el diagrama siempre es válido y exportable. El layout (`layout.ts`) es una función pura
`Diagram → coordenadas`, compartida por el editor y los exportadores.

## Estructura

```
types.ts · constants.ts · utils.ts   modelo, medidas, utilidades
model.ts                              operaciones inmutables (añadir, mover, normalizar…)
layout.ts · validate.ts               layout puro + diagnóstico
shapes.tsx                            formas SVG compartidas (pantalla = exportación)
nodes/ · edges/ · flow.ts             nodos y aristas de React Flow
history.ts                            deshacer/rehacer
Toolbox · PropertiesPanel · TopBar · ExportDialog · SequenceDiagramEditor
exporters/                            svg, png, plantuml, mermaid, json
```

## Notas

- `exporters/svg.ts` usa `react-dom/server` (`renderToStaticMarkup`) y por eso debe vivir en código de cliente.
  Importa siempre el editor desde `SequenceDiagramEditor` (que lleva `"use client"`).
- El lienzo es «papel blanco» fijo (como EA), también con el tema oscuro del sitio.
- React Flow muestra su atribución por defecto; si tienes suscripción Pro puedes ocultarla con `proOptions`.
