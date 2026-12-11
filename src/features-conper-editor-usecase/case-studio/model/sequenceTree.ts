import type { SeqItem, SeqMessage, SeqFragment } from '../types';

/** Todos los mensajes en orden de aparición (incluye los de fragmentos). */
export function flattenMessages(items: SeqItem[]): SeqMessage[] {
  const out: SeqMessage[] = [];
  const walk = (list: SeqItem[]) => {
    for (const it of list) {
      if (it.type === 'message') out.push(it);
      else if (it.type === 'fragment') it.operands.forEach((o) => walk(o.items));
    }
  };
  walk(items);
  return out;
}

export function findItem(items: SeqItem[], id: string): SeqItem | undefined {
  for (const it of items) {
    if (it.id === id) return it;
    if (it.type === 'fragment') {
      for (const o of it.operands) {
        const found = findItem(o.items, id);
        if (found) return found;
      }
    }
  }
  return undefined;
}

/** Aplica `fn` a cada lista (raíz y operandos), de dentro hacia fuera. */
function mapLists(items: SeqItem[], fn: (list: SeqItem[]) => SeqItem[]): SeqItem[] {
  return fn(
    items.map((it) =>
      it.type === 'fragment'
        ? { ...it, operands: it.operands.map((o) => ({ ...o, items: mapLists(o.items, fn) })) }
        : it,
    ),
  );
}

export const removeItem = (items: SeqItem[], id: string) => mapLists(items, (l) => l.filter((i) => i.id !== id));

export const moveItem = (items: SeqItem[], id: string, dir: -1 | 1) =>
  mapLists(items, (l) => {
    const i = l.findIndex((x) => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= l.length) return l;
    const copy = [...l];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  });

export function updateItem(items: SeqItem[], id: string, patch: (item: SeqItem) => SeqItem): SeqItem[] {
  return items.map((it) => {
    if (it.id === id) return patch(it);
    if (it.type !== 'fragment') return it;
    return { ...it, operands: it.operands.map((o) => ({ ...o, items: updateItem(o.items, id, patch) })) };
  });
}

/** Inserta en la raíz (`containerId` null) o dentro de un operando. */
export function insertInto(items: SeqItem[], containerId: string | null, item: SeqItem, afterId?: string): SeqItem[] {
  const add = (list: SeqItem[]) => {
    const i = afterId ? list.findIndex((x) => x.id === afterId) : -1;
    return i < 0 ? [...list, item] : [...list.slice(0, i + 1), item, ...list.slice(i + 1)];
  };
  if (containerId === null) return add(items);
  return items.map((it) =>
    it.type !== 'fragment'
      ? it
      : {
          ...it,
          operands: it.operands.map((o) =>
            o.id === containerId ? { ...o, items: add(o.items) } : { ...o, items: insertInto(o.items, containerId, item, afterId) },
          ),
        },
  );
}

/** Operando o raíz (null) que contiene el elemento. */
export function containerOf(items: SeqItem[], id: string): string | null | undefined {
  if (items.some((i) => i.id === id)) return null;
  for (const it of items) {
    if (it.type !== 'fragment') continue;
    for (const o of it.operands) {
      if (o.items.some((i) => i.id === id)) return o.id;
      const deeper = containerOf(o.items, id);
      if (deeper !== undefined) return deeper;
    }
  }
  return undefined;
}

/** Quita un participante y todo lo que lo usa. */
export function removeParticipantRefs(items: SeqItem[], participantId: string): SeqItem[] {
  return items
    .filter((it) => !(it.type === 'message' && (it.from === participantId || it.to === participantId)))
    .filter((it) => !(it.type === 'note' && it.over === participantId))
    .map((it) =>
      it.type === 'fragment'
        ? { ...it, operands: it.operands.map((o) => ({ ...o, items: removeParticipantRefs(o.items, participantId) })) }
        : it,
    );
}

export const isFragment = (i: SeqItem): i is SeqFragment => i.type === 'fragment';
