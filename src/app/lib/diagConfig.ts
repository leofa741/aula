// Constantes y tipos compartidos entre servidor y cliente (sin dependencias de Mongoose).

export const SUBJECTS = [
  { id: 'algoritmos', label: 'Introducción a los algoritmos', description: 'Lógica, variables, condicionales, bucles y recursividad.' },
  { id: 'estructurada', label: 'Programación estructurada de datos', description: 'Funciones, arreglos, registros y manejo de datos.' },
  { id: 'poo', label: 'Programación orientada a objetos', description: 'Clases, objetos, herencia, interfaces y polimorfismo.' },
  { id: 'informatica', label: 'Informática 1 y 2', description: 'Fundamentos de computación, sistemas y software.' },
  { id: 'arquitectura', label: 'Arquitectura del software', description: 'Capas, patrones, diseño y calidad del software.' },
] as const;

export const SUBJECT_IDS: string[] = SUBJECTS.map((s) => s.id);
export const subjectLabel = (id: string) => SUBJECTS.find((s) => s.id === id)?.label ?? id;

/** Cantidad máxima de preguntas por intento (si el banco tiene menos, se usan todas). */
export const MAX_QUESTIONS = 10;

export const START_LEVELS = [
  { level: 1, label: 'Recién empiezo' },
  { level: 2, label: 'Ya vi algo' },
  { level: 3, label: 'Me siento seguro' },
] as const;

export const QUESTION_TYPES = [
  { id: 'choice', label: 'Teoría' },
  { id: 'predict', label: 'Predecí la salida' },
  { id: 'bug', label: 'Encontrá el error' },
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number]['id'];
export const typeLabel = (id: string) => QUESTION_TYPES.find((t) => t.id === id)?.label ?? id;

export type TopicStatus = 'dominado' | 'en_camino' | 'reforzar';

export const STATUS_LABEL: Record<TopicStatus, string> = {
  dominado: 'Dominado',
  en_camino: 'En camino',
  reforzar: 'Por reforzar',
};

// Clases completas (no armadas con template) para que Tailwind las detecte.
export const STATUS_STYLE: Record<TopicStatus, { bar: string; chip: string }> = {
  dominado: { bar: 'bg-emerald-500', chip: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' },
  en_camino: { bar: 'bg-amber-500', chip: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' },
  reforzar: { bar: 'bg-rose-500', chip: 'bg-rose-500/15 text-rose-300 border border-rose-500/30' },
};

export function statusFromScore(score: number): TopicStatus {
  if (score >= 70) return 'dominado';
  if (score >= 40) return 'en_camino';
  return 'reforzar';
}

export function nivelFromPercent(percent: number): 'Inicial' | 'Intermedio' | 'Avanzado' {
  if (percent < 40) return 'Inicial';
  if (percent < 75) return 'Intermedio';
  return 'Avanzado';
}

/* ───────── Tipos que viajan por la API ───────── */

export interface PublicQuestion {
  id: string;
  topic: string;
  type: QuestionType;
  prompt: string;
  code: string;
  options: { id: string; text: string }[];
}

export interface TopicResult {
  topic: string;
  total: number;
  correct: number;
  score: number; // 0-100, ponderado por dificultad
  status: TopicStatus;
}

export interface AttemptResult {
  percent: number;
  nivel: string;
  topics: TopicResult[];
  recommended: string[];
}

export interface AttemptLite {
  id: string;
  subject: string;
  status: 'en_curso' | 'finalizado';
  startLevel: number;
  answered: number;
  maxQuestions: number;
  startedAt: string;
  finishedAt?: string;
  result?: AttemptResult;
}

export interface AnswerResponse {
  correct: boolean;
  correctId: string;
  explanation: string;
  answered: number;
  finished: boolean;
  next: PublicQuestion | null;
}

export interface ReviewItem {
  topic: string;
  prompt: string;
  code: string;
  chosenText: string;
  correctText: string;
  correct: boolean;
  explanation: string;
}
