export type ClassKind = 'class' | 'interface' | 'abstract';
export type PLinkKind = 'implement' | 'inherit' | 'assoc' | 'depend';
export type Severity = 'error' | 'warning' | 'tip';

export interface PClass { id: string; kind: ClassKind; name: string; x: number; y: number; methods: string[]; attrs: string[] }
/**
 * Direcciones:
 *  implement: clase → interfaz        inherit: hija → padre
 *  assoc: A guarda una referencia a B (campo)   depend: A usa o crea a B
 */
export interface PLink { id: string; kind: PLinkKind; from: string; to: string; label: string; many: boolean }
export interface PDiagram { classes: PClass[]; links: PLink[] }

export interface Issue { id: string; severity: Severity; refs: string[]; title: string; why: string; fix: string }
export interface Role { id: string; label: string; done: boolean }
export interface Report { issues: Issue[]; roles: Role[]; missingHints: string[]; passed: boolean }

export interface PatternChallenge {
  id: string; level: number; pattern: string; title: string; story: string;
  /** Código con el problema, para comparar con el resultado */
  badCode: string;
  learn: string[]; hints: string[];
  /** Cuántas variantes menciona la historia (informativo) */
  variants: number;
  /** Cómo se agrega un caso nuevo una vez aplicado el patrón */
  extendDemo: string;
  whenNot: string;
  lesson: string;
}
