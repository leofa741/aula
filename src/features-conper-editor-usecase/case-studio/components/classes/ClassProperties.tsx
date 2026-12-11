import type { Attribute, CaseProject, ClassElement, ClassKind, ClassRelation, ClassRelationKind, Method, Visibility } from '../../types';
import { CLASS_KIND_LABELS, RELATION_LABELS, createAttribute, createMethod, createParameter } from '../../model/factory';
import { AreaField, Check, SelectField, TextField } from '../common/Fields';
import styles from '../../studio.module.css';

const VIS: Visibility[] = ['+', '-', '#', '~'];
const TYPES = ['string', 'int', 'long', 'double', 'decimal', 'boolean', 'date', 'datetime', 'uuid', 'any', 'void'];

interface Props {
  project: CaseProject;
  selectedId: string | null;
  onClassChange: (id: string, patch: Partial<ClassElement>) => void;
  onRelationChange: (id: string, patch: Partial<ClassRelation>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
}

const VisSelect = ({ value, onChange }: { value: Visibility; onChange: (v: Visibility) => void }) => (
  <select className={styles.mini} aria-label="Visibilidad" title="+ público · - privado · # protegido · ~ paquete" value={value} onChange={(e) => onChange(e.target.value as Visibility)}>
    {VIS.map((v) => <option key={v}>{v}</option>)}
  </select>
);

export function ClassProperties({ project, selectedId, onClassChange, onRelationChange, onRemove, onDuplicate }: Props) {
  const { classes, relations } = project.classes;
  const cls = classes.find((c) => c.id === selectedId);
  const rel = relations.find((r) => r.id === selectedId);
  const useCases = project.useCases.nodes.filter((n) => n.type === 'useCase');

  if (rel) {
    const name = (id: string) => classes.find((c) => c.id === id)?.name ?? '?';
    const set = (patch: Partial<ClassRelation>) => onRelationChange(rel.id, patch);
    return (
      <div>
        <h3 className={styles.h3}>Relación</h3>
        <p className={styles.hint}>{name(rel.source)} → {name(rel.target)}</p>
        <SelectField label="Tipo" value={rel.kind} options={(Object.keys(RELATION_LABELS) as ClassRelationKind[]).map((k) => ({ value: k, label: RELATION_LABELS[k] }))}
          onChange={(kind) => set({ kind: kind as ClassRelationKind })} />
        <TextField label="Etiqueta" value={rel.label} onChange={(label) => set({ label })} />
        {(rel.kind === 'association' || rel.kind === 'aggregation' || rel.kind === 'composition') && (
          <>
            <div className={styles.row}>
              <TextField label={`Multiplicidad ${name(rel.source)}`} value={rel.sourceMultiplicity} placeholder="1, 0..*, 1..*" onChange={(sourceMultiplicity) => set({ sourceMultiplicity })} />
              <TextField label={`Multiplicidad ${name(rel.target)}`} value={rel.targetMultiplicity} placeholder="1, 0..*, 1..*" onChange={(targetMultiplicity) => set({ targetMultiplicity })} />
            </div>
            <div className={styles.row}>
              <TextField label={`Rol de ${name(rel.source)}`} value={rel.sourceRole} onChange={(sourceRole) => set({ sourceRole })} />
              <TextField label={`Rol de ${name(rel.target)}`} value={rel.targetRole} onChange={(targetRole) => set({ targetRole })} />
            </div>
          </>
        )}
        {rel.kind === 'association' && <Check label="Navegable solo hacia el destino" checked={rel.directed} onChange={(directed) => set({ directed })} />}
        <div className={styles.actions} style={{ justifyContent: 'flex-start' }}>
          <button type="button" onClick={() => set({ source: rel.target, target: rel.source, sourceMultiplicity: rel.targetMultiplicity, targetMultiplicity: rel.sourceMultiplicity, sourceRole: rel.targetRole, targetRole: rel.sourceRole })}>Invertir</button>
          <button type="button" className={styles.danger} onClick={() => onRemove(rel.id)}>Eliminar</button>
        </div>
      </div>
    );
  }

  if (!cls) return <p className={styles.hint}>Selecciona una clase o una relación para editarla. Arrastra desde un punto de conexión de una clase a otra para relacionarlas.</p>;

  const set = (patch: Partial<ClassElement>) => onClassChange(cls.id, patch);
  const setAttr = (id: string, patch: Partial<Attribute>) => set({ attributes: cls.attributes.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
  const setMethod = (id: string, patch: Partial<Method>) => set({ methods: cls.methods.map((m) => (m.id === id ? { ...m, ...patch } : m)) });

  return (
    <div>
      <datalist id="uml-types">
        {[...TYPES, ...classes.map((c) => c.name)].map((t) => <option key={t} value={t} />)}
      </datalist>
      <h3 className={styles.h3}>{CLASS_KIND_LABELS[cls.kind]}</h3>
      <TextField label="Nombre" value={cls.name} onChange={(name) => set({ name })} />
      <SelectField label="Tipo" value={cls.kind} options={(Object.keys(CLASS_KIND_LABELS) as ClassKind[]).map((k) => ({ value: k, label: CLASS_KIND_LABELS[k] }))}
        onChange={(kind) => set({ kind: kind as ClassKind })} />
      <div className={styles.row}>
        <TextField label="Estereotipo" value={cls.stereotype} placeholder="entity, control…" onChange={(stereotype) => set({ stereotype })} />
        <TextField label="Paquete / namespace" value={cls.namespace} onChange={(namespace) => set({ namespace })} />
      </div>
      <AreaField label="Documentación" value={cls.doc} onChange={(doc) => set({ doc })} />

      {useCases.length > 0 && (
        <details>
          <summary>Casos de uso que soporta ({cls.useCaseIds.length})</summary>
          {useCases.map((u) => (
            <Check key={u.id} label={u.data.name || '(sin nombre)'} checked={cls.useCaseIds.includes(u.id)}
              onChange={(on) => set({ useCaseIds: on ? [...cls.useCaseIds, u.id] : cls.useCaseIds.filter((x) => x !== u.id) })} />
          ))}
        </details>
      )}

      {cls.kind === 'enum' ? (
        <AreaField label="Valores (uno por línea)" rows={5} value={cls.literals} onChange={(literals) => set({ literals })} />
      ) : (
        <>
          <h3 className={styles.h3}>Atributos</h3>
          {cls.attributes.map((a) => (
            <div key={a.id} className={styles.member}>
              <div className={styles.row}>
                <VisSelect value={a.visibility} onChange={(visibility) => setAttr(a.id, { visibility })} />
                <input aria-label="Nombre del atributo" value={a.name} onChange={(e) => setAttr(a.id, { name: e.target.value })} />
                <input aria-label="Tipo" list="uml-types" value={a.type} onChange={(e) => setAttr(a.id, { type: e.target.value })} />
                <button type="button" aria-label="Quitar atributo" onClick={() => set({ attributes: cls.attributes.filter((x) => x.id !== a.id) })}>✕</button>
              </div>
              <details>
                <summary>Más</summary>
                <div className={styles.row}>
                  <Check label="static" checked={a.isStatic} onChange={(isStatic) => setAttr(a.id, { isStatic })} />
                  <Check label="solo lectura" checked={a.isReadOnly} onChange={(isReadOnly) => setAttr(a.id, { isReadOnly })} />
                </div>
                <TextField label="Valor por defecto (código)" value={a.defaultValue} onChange={(defaultValue) => setAttr(a.id, { defaultValue })} />
                <TextField label="Documentación" value={a.doc} onChange={(doc) => setAttr(a.id, { doc })} />
              </details>
            </div>
          ))}
          <button type="button" onClick={() => set({ attributes: [...cls.attributes, createAttribute({ name: `atributo${cls.attributes.length + 1}` })] })}>+ Atributo</button>

          <h3 className={styles.h3}>Métodos</h3>
          {cls.methods.map((m) => (
            <div key={m.id} className={styles.member}>
              <div className={styles.row}>
                <VisSelect value={m.visibility} onChange={(visibility) => setMethod(m.id, { visibility })} />
                <input aria-label="Nombre del método" value={m.name} onChange={(e) => setMethod(m.id, { name: e.target.value })} />
                <input aria-label="Tipo de retorno" list="uml-types" value={m.returnType} onChange={(e) => setMethod(m.id, { returnType: e.target.value })} />
                <button type="button" aria-label="Quitar método" onClick={() => set({ methods: cls.methods.filter((x) => x.id !== m.id) })}>✕</button>
              </div>
              <details>
                <summary>Parámetros y más ({m.params.length})</summary>
                {m.params.map((p) => (
                  <div key={p.id} className={styles.row}>
                    <input aria-label="Parámetro" value={p.name} onChange={(e) => setMethod(m.id, { params: m.params.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)) })} />
                    <input aria-label="Tipo del parámetro" list="uml-types" value={p.type} onChange={(e) => setMethod(m.id, { params: m.params.map((x) => (x.id === p.id ? { ...x, type: e.target.value } : x)) })} />
                    <button type="button" aria-label="Quitar parámetro" onClick={() => setMethod(m.id, { params: m.params.filter((x) => x.id !== p.id) })}>✕</button>
                  </div>
                ))}
                <button type="button" onClick={() => setMethod(m.id, { params: [...m.params, createParameter({ name: `param${m.params.length + 1}` })] })}>+ Parámetro</button>
                <div className={styles.row}>
                  <Check label="static" checked={m.isStatic} onChange={(isStatic) => setMethod(m.id, { isStatic })} />
                  <Check label="abstracto" checked={m.isAbstract} onChange={(isAbstract) => setMethod(m.id, { isAbstract })} />
                </div>
                <TextField label="Documentación" value={m.doc} onChange={(doc) => setMethod(m.id, { doc })} />
              </details>
            </div>
          ))}
          <button type="button" onClick={() => set({ methods: [...cls.methods, createMethod({ name: `metodo${cls.methods.length + 1}` })] })}>+ Método</button>
        </>
      )}
      <div className={styles.actions} style={{ justifyContent: 'flex-start' }}>
        <button type="button" onClick={() => onDuplicate(cls.id)}>Duplicar</button>
        <button type="button" className={styles.danger} onClick={() => onRemove(cls.id)}>Eliminar clase</button>
      </div>
    </div>
  );
}
