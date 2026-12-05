"use client";

import { createContext, useContext } from "react";

/** Acciones que los nodos/aristas de React Flow necesitan sin recibir props en cascada. */
export interface EditorActions {
  readOnly: boolean;
  renameParticipant: (id: string, name: string) => void;
}

const noop: EditorActions = { readOnly: true, renameParticipant: () => {} };

export const EditorContext = createContext<EditorActions>(noop);
export const useEditorActions = () => useContext(EditorContext);
