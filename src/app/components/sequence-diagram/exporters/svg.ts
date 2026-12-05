import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DiagramSvg, diagramSvgSize, type DiagramSvgOptions } from "../shapes";
import { computeLayout } from "../layout";
import type { Diagram } from "../types";

export interface SvgExport {
  svg: string;
  width: number;
  height: number;
}

/** SVG autocontenido (sin dependencias externas), con el marco UML `sd` opcional. */
export function exportSvg(d: Diagram, opts: DiagramSvgOptions = {}): SvgExport {
  const layout = computeLayout(d);
  const { width, height } = diagramSvgSize(layout, opts);
  const markup = renderToStaticMarkup(
    createElement(DiagramSvg, { layout, title: d.title, showNumbers: d.settings.showNumbers, ...opts }),
  );
  return { svg: `<?xml version="1.0" encoding="UTF-8"?>\n${markup}`, width, height };
}
