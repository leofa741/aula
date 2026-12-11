import type { Method, Participant, SeqItem, SequenceDiagram } from '../types';
import { containerOf, insertInto, moveItem, removeItem, removeParticipantRefs, updateItem } from './sequenceTree';

export const addParticipant = (s: SequenceDiagram, p: Participant): SequenceDiagram => ({ ...s, participants: [...s.participants, p] });

export const updateParticipant = (s: SequenceDiagram, id: string, patch: Partial<Participant>): SequenceDiagram => ({
  ...s, participants: s.participants.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

export const removeParticipant = (s: SequenceDiagram, id: string): SequenceDiagram => ({
  ...s, participants: s.participants.filter((p) => p.id !== id), items: removeParticipantRefs(s.items, id),
});

export function moveParticipant(s: SequenceDiagram, id: string, dir: -1 | 1): SequenceDiagram {
  const i = s.participants.findIndex((p) => p.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= s.participants.length) return s;
  const list = [...s.participants];
  [list[i], list[j]] = [list[j], list[i]];
  return { ...s, participants: list };
}

/** Inserta después del elemento indicado (en su mismo contenedor) o al final de la raíz. */
export function addItemAfter(s: SequenceDiagram, item: SeqItem, afterId: string | null): SequenceDiagram {
  const container = afterId ? containerOf(s.items, afterId) : null;
  return { ...s, items: insertInto(s.items, container ?? null, item, container === undefined ? undefined : afterId ?? undefined) };
}

export const addItemTo = (s: SequenceDiagram, operandId: string | null, item: SeqItem): SequenceDiagram => ({
  ...s, items: insertInto(s.items, operandId, item),
});

export const patchItem = (s: SequenceDiagram, id: string, fn: (i: SeqItem) => SeqItem): SequenceDiagram => ({ ...s, items: updateItem(s.items, id, fn) });
export const deleteItem = (s: SequenceDiagram, id: string): SequenceDiagram => ({ ...s, items: removeItem(s.items, id) });
export const shiftItem = (s: SequenceDiagram, id: string, dir: -1 | 1): SequenceDiagram => ({ ...s, items: moveItem(s.items, id, dir) });

/** `nombre(a: T, b: U)` para un método. */
export const signature = (m: Method) => `${m.name}(${m.params.map((p) => p.name).join(', ')})`;
