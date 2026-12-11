import type { ElementData, Level, RelationData, Status, UcEdge, UcNode } from '../../types';
import { ELEMENT_LABELS, RELATION_LABELS } from '../../model/factory';
import { lines } from '../../export/text';
import { AreaField, SelectField, TextField } from './Fields';
import { ScenarioEditor } from './ScenarioEditor';
import styles from '../../editor.module.css';

interface Props {
  nodes: UcNode[];
  edges: UcEdge[];
  onElementChange: (id: string, data: Partial<ElementData>) => void;
  onRelationChange: (id: string, data: Partial<RelationData>) => void;
}

const LEVELS = ['Baja', 'Media', 'Alta'];

export function PropertiesPanel({ nodes, edges, onElementChange, onRelationChange }: Props) {
  const selectedNodes = nodes.filter((n) => n.selected);
  const selectedEdges = edges.filter((e) => e.selected);

  if (selectedNodes.length + selectedEdges.length !== 1) {
    return <p className={styles.hint}>Selecciona un elemento o una relación para editar sus propiedades.</p>;
  }

  const edge = selectedEdges[0];
  if (edge?.data) {
    const data = edge.data;
    const base = nodes.find((n) => n.id === edge.target);
    const name = (id: string) => nodes.find((n) => n.id === id)?.data.name;
    const set = (patch: Partial<RelationData>) => onRelationChange(edge.id, patch);
    return (
      <section className={styles.section}>
        <h3>{RELATION_LABELS[data.kind]}</h3>
        <p className={styles.hint}>{name(edge.source)} → {name(edge.target)}</p>
        <TextField label="Etiqueta" value={data.label} onChange={(label) => set({ label })} />
        {data.kind === 'extend' && (
          <>
            <TextField label="Condición" value={data.condition} onChange={(condition) => set({ condition })} />
            <SelectField
              label="Punto de extensión"
              value={data.extensionPoint}
              options={['', ...new Set([...lines(base?.data.extensionPoints ?? ''), data.extensionPoint].filter(Boolean))]}
              onChange={(extensionPoint) => set({ extensionPoint })}
            />
          </>
        )}
      </section>
    );
  }

  const node = selectedNodes[0];
  const d = node.data;
  const set = (patch: Partial<ElementData>) => onElementChange(node.id, patch);

  return (
    <section className={styles.section}>
      <h3>{ELEMENT_LABELS[node.type!]}</h3>
      <TextField label="Nombre" value={d.name} onChange={(name) => set({ name })} />
      {node.type !== 'note' && (
        <TextField label="Estereotipo" value={d.stereotype} onChange={(stereotype) => set({ stereotype })} />
      )}
      <AreaField
        label={node.type === 'note' ? 'Texto de la nota' : 'Descripción'}
        value={d.description}
        onChange={(description) => set({ description })}
      />
      {node.type === 'useCase' && (
        <>
          <SelectField label="Estado" value={d.status} options={['Propuesto', 'Aprobado', 'Implementado', 'Validado']}
            onChange={(v) => set({ status: v as Status })} />
          <SelectField label="Prioridad" value={d.priority} options={LEVELS}
            onChange={(v) => set({ priority: v as Level })} />
          <SelectField label="Complejidad" value={d.complexity} options={LEVELS}
            onChange={(v) => set({ complexity: v as Level })} />
          <TextField label="Versión" value={d.version} onChange={(version) => set({ version })} />
          <TextField label="Autor" value={d.author} onChange={(author) => set({ author })} />
          <AreaField label="Precondiciones" value={d.preconditions} onChange={(preconditions) => set({ preconditions })} />
          <AreaField label="Postcondiciones" value={d.postconditions} onChange={(postconditions) => set({ postconditions })} />
          <AreaField label="Puntos de extensión (uno por línea)" value={d.extensionPoints}
            onChange={(extensionPoints) => set({ extensionPoints })} />
          <ScenarioEditor scenarios={d.scenarios} onChange={(scenarios) => set({ scenarios })} />
        </>
      )}
    </section>
  );
}
