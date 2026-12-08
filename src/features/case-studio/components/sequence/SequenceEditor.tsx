import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  FragmentOp, MessageKind, ParticipantKind, SeqItem, SequenceDiagram,
} from '../../types';
import {
  FRAGMENT_LABELS, MESSAGE_LABELS, PARTICIPANT_LABELS, createFragment, createMessage, createNote, createParticipant, createSequence, uid,
} from '../../model/factory';
import {
  addItemAfter, addItemTo, addParticipant, deleteItem, moveParticipant, patchItem, removeParticipant, shiftItem, signature, updateParticipant,
} from '../../model/sequenceOps';
import { findItem, flattenMessages } from '../../model/sequenceTree';
import { syncSequenceMethods } from '../../model/generate/fromUseCase';
import { sequenceToSvg } from '../../render/sequenceSvg';
import type { ProjectSession } from '../../persistence/useProjectSession';
import { DIAGRAM_FORMATS, exportSequence } from '../../export';
import { ExportMenu } from '../common/ExportMenu';
import { AreaField, Check, SelectField, TextField } from '../common/Fields';
import styles from '../../studio.module.css';

interface Props {
  session: ProjectSession;
  /** Id de la secuencia abierta */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onGenerate: (useCaseId?: string) => void;
  notify: (message: string, error?: boolean) => void;
}

const ARROW: Record<MessageKind, string> = { sync: '→', async: '⇢', return: '↩', create: '✚', destroy: '✖' };
const kindOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export function SequenceEditor({ session, selectedId, onSelect, onGenerate, notify }: Props) {
  const { doc: project, commit } = session;
  const seq = project.sequences.find((s) => s.id === selectedId) ?? project.sequences[0] ?? null;
  const [sel, setSel] = useState<string | null>(null);
  const [numbering, setNumbering] = useState(true);
  const [zoom, setZoom] = useState(1);
  const preview = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);

  const rendered = useMemo(() => (seq ? sequenceToSvg(seq, { numbering }) : null), [seq, numbering]);
  const classes = project.classes.classes;
  const useCases = project.useCases.nodes.filter((n) => n.type === 'useCase');

  // Resalta el elemento seleccionado dentro del SVG
  useEffect(() => {
    host.current?.querySelectorAll('[data-sel]').forEach((el) => el.setAttribute('data-active', String(el.getAttribute('data-sel') === sel)));
  }, [rendered, sel]);

  const update = (fn: (s: SequenceDiagram) => SequenceDiagram, key?: string) => {
    if (!seq) return;
    commit((p) => ({ ...p, sequences: p.sequences.map((s) => (s.id === seq.id ? fn(s) : s)) }), key ? `seq:${seq.id}:${key}` : undefined);
  };

  const newSequence = () => {
    const created = createSequence('Nueva secuencia', null);
    commit((p) => ({ ...p, sequences: [...p.sequences, created] }));
    onSelect(created.id);
    setSel(null);
  };
  const removeSequence = () => {
    if (!seq || !window.confirm(`¿Eliminar el diagrama «${seq.name}»?`)) return;
    commit((p) => ({ ...p, sequences: p.sequences.filter((s) => s.id !== seq.id) }));
    onSelect(null);
  };
  const sync = () => {
    if (!seq) return;
    const result = syncSequenceMethods(project, seq.id);
    if (result.added) commit(() => result.project);
    notify(result.added ? `Se agregaron ${result.added} método(s) a las clases.` : 'Las clases ya tienen todos los métodos que usa este diagrama.');
  };

  const addParticipantOf = (kind: ParticipantKind) => update((s) => addParticipant(s, createParticipant(kind, `${PARTICIPANT_LABELS[kind].split(' ')[0]}${s.participants.length + 1}`)));

  const newMessage = (kind: MessageKind, afterId: string | null, operandId?: string | null) => {
    if (!seq || seq.participants.length < 1) return notify('Primero agrega participantes.', true);
    const last = flattenMessages(seq.items).at(-1);
    const from = kind === 'return' && last ? last.to : last?.to ?? seq.participants[0].id;
    const to = kind === 'return' && last ? last.from : (seq.participants.find((p) => p.id !== from) ?? seq.participants[0]).id;
    const msg = createMessage(from, to, kind, kind === 'return' ? 'resultado' : 'mensaje()');
    update((s) => (operandId !== undefined ? addItemTo(s, operandId, msg) : addItemAfter(s, msg, afterId)));
    setSel(msg.id);
  };
  const newNote = (afterId: string | null, operandId?: string | null) => {
    if (!seq?.participants.length) return notify('Primero agrega participantes.', true);
    const note = createNote(seq.participants[0].id, 'Nota');
    update((s) => (operandId !== undefined ? addItemTo(s, operandId, note) : addItemAfter(s, note, afterId)));
    setSel(note.id);
  };
  const newFragment = (afterId: string | null, operandId?: string | null) => {
    const frag = createFragment('opt', 'condición');
    update((s) => (operandId !== undefined ? addItemTo(s, operandId, frag) : addItemAfter(s, frag, afterId)));
    setSel(frag.id);
  };

  const fit = () => {
    if (!rendered || !preview.current) return;
    setZoom(Math.max(0.3, Math.min(1, (preview.current.clientWidth - 24) / rendered.width)));
  };

  if (!seq || !rendered) {
    return (
      <div className={`${styles.pad}`}>
        <p className={styles.hint}>Aún no hay diagramas de secuencia. Genera uno a partir de un caso de uso o créalo desde cero.</p>
        <div className={styles.row} style={{ justifyContent: 'flex-start' }}>
          <button type="button" className={styles.primary} onClick={() => onGenerate()}>Generar desde caso de uso…</button>
          <button type="button" onClick={newSequence}>Nuevo diagrama vacío</button>
        </div>
      </div>
    );
  }

  const pName = (id: string) => seq.participants.find((p) => p.id === id)?.name ?? '?';
  const label = (it: SeqItem) =>
    it.type === 'message' ? `${ARROW[it.kind]} ${pName(it.from)} → ${pName(it.to)}: ${it.label}`
      : it.type === 'note' ? `📝 ${it.text}` : `▭ ${it.op}`;

  const Rows = ({ items }: { items: SeqItem[] }) => (
    <ul className={styles.tree} style={{ listStyle: 'none' }}>
      {items.map((it) => (
        <li key={it.id}>
          <div className={styles.treeRow}>
            <button type="button" className={`${styles.item} ${it.id === sel ? styles.active : ''}`} title={label(it)} onClick={() => setSel(it.id)}>{label(it)}</button>
            <button type="button" aria-label="Subir" onClick={() => update((s) => shiftItem(s, it.id, -1))}>↑</button>
            <button type="button" aria-label="Bajar" onClick={() => update((s) => shiftItem(s, it.id, 1))}>↓</button>
            <button type="button" aria-label="Quitar" onClick={() => { update((s) => deleteItem(s, it.id)); if (sel === it.id) setSel(null); }}>✕</button>
          </div>
          {it.type === 'fragment' && it.operands.map((o) => (
            <div key={o.id} className={styles.fragment}>
              <small>[{o.guard || '…'}]</small>
              <Rows items={o.items} />
              <div className={styles.row}>
                <button type="button" onClick={() => newMessage('sync', null, o.id)}>+ msg</button>
                <button type="button" onClick={() => newNote(null, o.id)}>+ nota</button>
                <button type="button" onClick={() => newFragment(null, o.id)}>+ frag</button>
              </div>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );

  const item = sel ? findItem(seq.items, sel) : undefined;
  const participant = sel ? seq.participants.find((p) => p.id === sel) : undefined;
  const pOptions = seq.participants.map((p) => ({ value: p.id, label: p.name }));

  return (
    <div className={styles.fill}>
      <div className={styles.subbar}>
        <select aria-label="Diagrama" value={seq.id} onChange={(e) => { onSelect(e.target.value); setSel(null); }}>
          {project.sequences.map((s) => <option key={s.id} value={s.id}>{s.name || '(sin nombre)'}</option>)}
        </select>
        <input aria-label="Nombre del diagrama" value={seq.name} onChange={(e) => update((s) => ({ ...s, name: e.target.value }), 'name')} />
        <select aria-label="Caso de uso" value={seq.useCaseId ?? ''} onChange={(e) => update((s) => ({ ...s, useCaseId: e.target.value || null }))}>
          <option value="">Sin caso de uso</option>
          {useCases.map((u) => <option key={u.id} value={u.id}>{u.data.name}</option>)}
        </select>
        <button type="button" onClick={newSequence}>Nuevo</button>
        <button type="button" className={styles.danger} onClick={removeSequence}>Eliminar</button>
        <span className={styles.spacer} />
        <Check label="Numerar" checked={numbering} onChange={setNumbering} />
        <button type="button" onClick={sync} title="Crea en las clases los métodos que usa este diagrama">Sincronizar métodos</button>
        <button type="button" onClick={() => onGenerate(seq.useCaseId ?? undefined)}>Regenerar…</button>
        <ExportMenu onError={(m) => notify(m, true)} groups={[{ title: 'Diagrama de secuencia', items: DIAGRAM_FORMATS.map((f) => ({ label: f.label, run: () => exportSequence(project, seq.id, f.value) })) }]} />
      </div>
      <div className={styles.split}>
        <aside className={styles.side}>
          <h3 className={styles.h3}>Participantes</h3>
          {seq.participants.map((p) => (
            <div key={p.id} className={styles.row}>
              <button type="button" className={`${styles.item} ${p.id === sel ? styles.active : ''}`} style={{ flex: 1 }} onClick={() => setSel(p.id)}>{p.name || '(sin nombre)'}</button>
              <button type="button" aria-label="Mover a la izquierda" onClick={() => update((s) => moveParticipant(s, p.id, -1))}>←</button>
              <button type="button" aria-label="Mover a la derecha" onClick={() => update((s) => moveParticipant(s, p.id, 1))}>→</button>
              <button type="button" aria-label="Quitar participante" onClick={() => { update((s) => removeParticipant(s, p.id)); if (sel === p.id) setSel(null); }}>✕</button>
            </div>
          ))}
          <div className={styles.row}>
            <select aria-label="Tipo de participante" id="seq-new-kind" defaultValue="object">
              {kindOptions(PARTICIPANT_LABELS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <button type="button" onClick={() => addParticipantOf((document.getElementById('seq-new-kind') as HTMLSelectElement).value as ParticipantKind)}>+ Añadir</button>
          </div>
          <h3 className={styles.h3}>Mensajes</h3>
          <div className={styles.row}>
            <button type="button" onClick={() => newMessage('sync', sel && item ? sel : null)}>+ Mensaje</button>
            <button type="button" onClick={() => newMessage('return', sel && item ? sel : null)}>+ Retorno</button>
          </div>
          <div className={styles.row}>
            <button type="button" onClick={() => newNote(sel && item ? sel : null)}>+ Nota</button>
            <button type="button" onClick={() => newFragment(sel && item ? sel : null)}>+ Fragmento</button>
          </div>
          <p className={styles.hint}>Se insertan después del elemento seleccionado.</p>
          <Rows items={seq.items} />
        </aside>

        <main className={styles.center}>
          <div className={styles.preview} ref={preview}>
            <div style={{ width: rendered.width * zoom, height: rendered.height * zoom }}>
              <div
                ref={host} style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', width: rendered.width, height: rendered.height }}
                onClick={(e) => setSel((e.target as Element).closest('[data-sel]')?.getAttribute('data-sel') ?? null)}
                dangerouslySetInnerHTML={{ __html: rendered.svg }}
              />
            </div>
          </div>
          <div className={styles.zoom}>
            <button type="button" aria-label="Reducir" onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))}>−</button>
            <button type="button" title="Volver al 100 %" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button type="button" aria-label="Ampliar" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(2)))}>+</button>
            <button type="button" onClick={fit}>Ajustar</button>
          </div>
        </main>

        <aside className={`${styles.side} ${styles.sideRight}`}>
          {participant && (
            <div>
              <h3 className={styles.h3}>Participante</h3>
              <TextField label="Nombre" value={participant.name} onChange={(name) => update((s) => updateParticipant(s, participant.id, { name }), `p:${participant.id}`)} />
              <SelectField label="Tipo" value={participant.kind} options={kindOptions(PARTICIPANT_LABELS)} onChange={(kind) => update((s) => updateParticipant(s, participant.id, { kind: kind as ParticipantKind }))} />
              <SelectField label="Clase del diagrama de clases" value={participant.classId ?? ''}
                options={[{ value: '', label: '— ninguna —' }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
                onChange={(classId) => update((s) => updateParticipant(s, participant.id, { classId: classId || null }))} />
            </div>
          )}
          {item?.type === 'message' && (() => {
            const target = seq.participants.find((p) => p.id === item.to);
            const cls = classes.find((c) => c.id === target?.classId);
            const set = (patch: Partial<typeof item>, key?: string) => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), ...patch })), key);
            return (
              <div>
                <h3 className={styles.h3}>Mensaje</h3>
                <div className={styles.row}>
                  <SelectField label="De" value={item.from} options={pOptions} onChange={(from) => set({ from })} />
                  <SelectField label="A" value={item.to} options={pOptions} onChange={(to) => set({ to })} />
                </div>
                <SelectField label="Tipo" value={item.kind} options={kindOptions(MESSAGE_LABELS)} onChange={(kind) => set({ kind: kind as MessageKind })} />
                <TextField label="Mensaje" value={item.label} onChange={(l) => set({ label: l }, `m:${item.id}`)} />
                {cls && cls.methods.length > 0 && (
                  <SelectField label={`Método de ${cls.name}`} value="" options={[{ value: '', label: '— elegir para completar el mensaje —' }, ...cls.methods.map((m) => ({ value: m.id, label: signature(m) }))]}
                    onChange={(id) => { const m = cls.methods.find((x) => x.id === id); if (m) set({ label: signature(m), doc: item.doc || m.doc }); }} />
                )}
                <AreaField label="Descripción (texto del paso)" value={item.doc} onChange={(doc) => set({ doc }, `d:${item.id}`)} />
              </div>
            );
          })()}
          {item?.type === 'note' && (
            <div>
              <h3 className={styles.h3}>Nota</h3>
              <SelectField label="Sobre" value={item.over} options={pOptions} onChange={(over) => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), over })))} />
              <AreaField label="Texto" value={item.text} onChange={(text) => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), text })), `n:${item.id}`)} />
            </div>
          )}
          {item?.type === 'fragment' && (
            <div>
              <h3 className={styles.h3}>Fragmento</h3>
              <SelectField label="Operador" value={item.op} options={kindOptions(FRAGMENT_LABELS)} onChange={(op) => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), op: op as FragmentOp })))} />
              {item.operands.map((o, idx) => (
                <div key={o.id} className={styles.row}>
                  <input aria-label={`Condición ${idx + 1}`} value={o.guard} placeholder="condición"
                    onChange={(e) => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), operands: (i as typeof item).operands.map((x) => (x.id === o.id ? { ...x, guard: e.target.value } : x)) })), `g:${o.id}`)} />
                  {item.operands.length > 1 && (
                    <button type="button" aria-label="Quitar operando" onClick={() => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), operands: (i as typeof item).operands.filter((x) => x.id !== o.id) })))}>✕</button>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => update((s) => patchItem(s, item.id, (i) => ({ ...(i as typeof item), operands: [...(i as typeof item).operands, { id: uid('opd'), guard: 'else', items: [] }] })))}>+ Operando (else)</button>
            </div>
          )}
          {!participant && !item && (
            <>
              <AreaField label="Descripción del diagrama" value={seq.description} onChange={(description) => update((s) => ({ ...s, description }), 'desc')} />
              <p className={styles.hint}>Haz clic en un participante, mensaje, nota o fragmento del diagrama para editarlo. Los mensajes dirigidos a participantes vinculados a una clase pueden completarse con los métodos de esa clase.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
