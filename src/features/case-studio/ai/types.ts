export type SourceKind = 'statement' | 'requirements' | 'other';

export const SOURCE_KIND_LABELS: Record<SourceKind, string> = {
  statement: 'Enunciado del proyecto',
  requirements: 'Requisitos',
  other: 'Otra explicación',
};

export interface NotebookSource {
  id: string;
  name: string;
  kind: SourceKind;
  /** Texto extraído (siempre texto: los PDF se transcriben al subirlos) */
  text: string;
  chars: number;
}

export interface GenerationSettings {
  /** Cantidad deseada; vacío = que la IA decida según el enunciado */
  actors: number | null;
  useCases: number | null;
  /** Nivel de detalle de los flujos */
  detail: 'basic' | 'detailed';
  withRepositories: boolean;
  /** Indicaciones libres del usuario («es un sistema para una biblioteca», «usa pagos con tarjeta»…) */
  notes: string;
}

export const DEFAULT_SETTINGS: GenerationSettings = { actors: null, useCases: null, detail: 'detailed', withRepositories: true, notes: '' };

export const LIMITS = {
  maxSources: 10,
  maxCharsPerSource: 80_000,
  maxTotalChars: 200_000,
  maxActors: 12,
  maxUseCases: 20,
  maxUploadBytes: 8 * 1024 * 1024,
};

/** Salida de la etapa 1 (análisis) */
export interface AnalysisActor { name: string; description: string; type: string }
export interface AnalysisFlow { name: string; steps: string[] }
export interface AnalysisUseCase {
  key: string;
  name: string;
  description: string;
  actors: string[];
  priority: string;
  preconditions: string[];
  postconditions: string[];
  basicFlow: string[];
  alternativeFlows: AnalysisFlow[];
  exceptionFlows: AnalysisFlow[];
  includes: string[];
  extends: { key: string; condition: string }[];
  entities: string[];
}
export interface AnalysisRequirement {
  kind: string;
  category: string;
  title: string;
  description: string;
  priority: string;
  acceptanceCriteria: string[];
  useCaseKeys: string[];
}
export interface AnalysisEntity { name: string; description: string; attributes: { name: string; type: string }[] }
export interface Analysis {
  projectName: string;
  description: string;
  actors: AnalysisActor[];
  useCases: AnalysisUseCase[];
  requirements: AnalysisRequirement[];
  entities: AnalysisEntity[];
}

/** Salida de la etapa 2 (modelo de datos) */
export interface ErOutput {
  entities: { name: string; description: string; attributes: { name: string; type: string; pk: boolean; nullable: boolean; unique: boolean; description: string }[] }[];
  relationships: { from: string; to: string; fromCard: string; toCard: string; label: string; identifying: boolean }[];
}
