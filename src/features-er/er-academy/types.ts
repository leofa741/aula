import type { ErCardinality, ErDiagram } from '../../features/case-studio/er/types';

export type { ErDiagram, ErCardinality };
export type Severity = 'error' | 'warning' | 'tip';

export interface Issue { id: string; severity: Severity; refs: string[]; title: string; why: string; fix: string }

export interface ExpectedAttr { id: string; aliases: string[]; hint: string }
export interface ExpectedEntity { id: string; label: string; aliases: string[]; hint: string; attrs: ExpectedAttr[] }
export interface ExpectedRel {
  from: string; to: string;
  /** Cuántos `from` por cada `to` (cardinalidad dibujada junto a `from`) */
  fromCard: ErCardinality; toCard: ErCardinality;
  /** Cómo se lee, para explicar el porqué */
  reading: string;
  hint: string;
}

export interface Challenge {
  id: string; level: number; title: string; story: string; learn: string[]; hints: string[];
  entities: ExpectedEntity[]; relationships: ExpectedRel[]; lesson: string;
}

export interface Report {
  issues: Issue[];
  progress: { entities: [number, number]; attributes: [number, number]; relationships: [number, number] } | null;
  missingHints: string[];
  passed: boolean;
}

export interface SqlStep { title: string; text: string; items: { title: string; text: string }[] }
