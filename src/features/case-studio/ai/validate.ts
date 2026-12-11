import { DEFAULT_SETTINGS, LIMITS, type GenerationSettings, type NotebookSource, type SourceKind } from './types';

const KINDS: SourceKind[] = ['statement', 'requirements', 'other'];
const int = (v: unknown, max: number) => {
  const n = typeof v === 'number' ? Math.round(v) : typeof v === 'string' && v.trim() ? Math.round(Number(v)) : NaN;
  return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : null;
};

export function cleanSettings(raw: any): GenerationSettings {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    actors: int(r.actors, LIMITS.maxActors),
    useCases: int(r.useCases, LIMITS.maxUseCases),
    detail: r.detail === 'basic' ? 'basic' : 'detailed',
    withRepositories: r.withRepositories === undefined ? DEFAULT_SETTINGS.withRepositories : !!r.withRepositories,
    notes: typeof r.notes === 'string' ? r.notes.slice(0, 1500) : '',
  };
}

export function cleanSources(raw: unknown): { sources?: NotebookSource[]; error?: string } {
  if (!Array.isArray(raw)) return { error: 'Fuentes inválidas' };
  if (raw.length > LIMITS.maxSources) return { error: `Máximo ${LIMITS.maxSources} fuentes por cuaderno` };
  const ids = new Set<string>();
  const sources: NotebookSource[] = [];
  let total = 0;
  for (const s of raw) {
    if (!s || typeof s !== 'object') return { error: 'Fuente inválida' };
    const text = typeof s.text === 'string' ? s.text.replace(/\u0000/g, '') : '';
    if (text.length > LIMITS.maxCharsPerSource) return { error: `Una fuente supera ${LIMITS.maxCharsPerSource.toLocaleString('es')} caracteres` };
    total += text.length;
    let id = typeof s.id === 'string' && s.id ? s.id.slice(0, 60) : `src_${Date.now().toString(36)}${sources.length}`;
    while (ids.has(id)) id += '_';
    ids.add(id);
    sources.push({
      id, name: (typeof s.name === 'string' ? s.name.trim() : '').slice(0, 120) || 'Fuente sin nombre',
      kind: KINDS.includes(s.kind) ? s.kind : 'other', text, chars: text.length,
    });
  }
  if (total > LIMITS.maxTotalChars) return { error: `Las fuentes suman más de ${LIMITS.maxTotalChars.toLocaleString('es')} caracteres` };
  return { sources };
}
