import { useCallback, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Background, ConnectionMode, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow, type Connection } from '@xyflow/react';
import '@xyflow/react/style.css';
import type { ClassElement, ClassKind, ClassRelationKind } from '../../types';
import { CLASS_KIND_LABELS, RELATION_LABELS, createClass, createRelation } from '../../model/factory';
import { checkClassRelation } from '../../model/classRules';
import { addClass, addRelation, duplicateClass, moveClasses, removeClass, removeRelation, updateClass, updateRelation } from '../../model/classOps';
import { classSize, relationShapes } from '../../render/classSvg';
import type { ProjectSession } from '../../persistence/useProjectSession';
import { DIAGRAM_FORMATS, exportClassDiagram, exportXmi } from '../../export';
import { ExportMenu } from '../common/ExportMenu';
import { ViewControls, FIT_OPTIONS } from '../../../use-case-editor/components/ViewControls';
import { classEdgeTypes, classNodeTypes } from './ClassNode';
import { ClassProperties } from './ClassProperties';
import { CodePanel } from './CodePanel';
import styles from '../../studio.module.css';

const DRAG = 'application/x-uml-class';
const KINDS: ClassKind[] = ['class', 'abstract', 'interface', 'enum'];
const HINTS: Record<ClassRelationKind, string> = {
  association: 'Arrastra de una clase a otra. Usa multiplicidades y roles en propiedades.',
  aggregation: 'Del todo hacia la parte (rombo vacío en el todo).',
  composition: 'Del todo hacia la parte (rombo lleno en el todo).',
  generalization: 'Del hijo hacia el padre.',
  realization: 'De la clase hacia la interfaz que implementa.',
  dependency: 'De la clase que usa hacia la usada.',
};

export interface ClassEditorProps {
  session: ProjectSession;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onGenerate: () => void;
  notify: (message: string, error?: boolean) => void;
}

const uniqueName = (base: string, classes: ClassElement[]) => {
  let name = base;
  for (let n = 2; classes.some((c) => c.name === name); n++) name = `${base}${n}`;
  return name;
};

function Inner({ session, selectedId, onSelect, onGenerate, notify }: ClassEditorProps) {
  const { doc: project, commit, patch, checkpoint } = session;
  const diagram = project.classes;
  const [relKind, setRelKind] = useState<ClassRelationKind>('association');
  const [view, setView] = useState<'diagram' | 'code'>('diagram');
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const canvas = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();

  const nodes = useMemo(
    () => diagram.classes.map((c) => ({ id: c.id, type: 'class', position: c.position, data: { cls: c, selected: c.id === selectedId }, ...classSize(c) })),
    [diagram.classes, selectedId],
  );
  const edges = useMemo(() => {
    const shapes = new Map(relationShapes(diagram).map((s) => [s.id, s]));
    return diagram.relations.filter((r) => shapes.has(r.id)).map((r) => ({
      id: r.id, type: 'rel', source: r.source, target: r.target, selected: r.id === selectedId, data: { shape: shapes.get(r.id)! },
    }));
  }, [diagram, selectedId]);

  const addAt = useCallback((kind: ClassKind, screen: { x: number; y: number }, offset = 0) => {
    const p = rf.screenToFlowPosition(screen);
    const snap = (v: number) => Math.round(v / 10) * 10;
    const base = createClass(kind, { x: snap(p.x - 75 + offset), y: snap(p.y - 40 + offset) });
    const cls = { ...base, name: uniqueName(base.name, diagram.classes) };
    commit((pr) => addClass(pr, cls));
    onSelect(cls.id);
  }, [rf, commit, onSelect, diagram.classes]);

  const addAtCenter = (kind: ClassKind) => {
    const r = canvas.current!.getBoundingClientRect();
    addAt(kind, { x: r.x + r.width / 2, y: r.y + r.height / 2 }, (diagram.classes.length % 6) * 20);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const kind = event.dataTransfer.getData(DRAG) as ClassKind;
    if (KINDS.includes(kind)) addAt(kind, { x: event.clientX, y: event.clientY });
  };

  const onConnect = (c: Connection) => {
    const source = diagram.classes.find((x) => x.id === c.source);
    const target = diagram.classes.find((x) => x.id === c.target);
    if (!source || !target) return;
    const error = checkClassRelation(relKind, source, target, diagram.relations);
    if (error) return notify(error, true);
    const rel = createRelation(relKind, source.id, target.id);
    if (relKind === 'association' || relKind === 'aggregation' || relKind === 'composition') {
      rel.sourceMultiplicity = relKind === 'association' ? '' : '1';
    }
    commit((pr) => addRelation(pr, rel));
    onSelect(rel.id);
  };

  // RF 13 entrega un changeset; RF 12 un array
  const onNodesChange = useCallback((changes: unknown) => {
    const list: any[] = Array.isArray(changes) ? changes : (changes as { toArray: () => any[] }).toArray();
    const moves = list.filter((c) => c.type === 'position' && c.position).map((c) => ({ id: c.id as string, position: c.position as { x: number; y: number } }));
    if (moves.length) patch((pr) => moveClasses(pr, moves));
  }, [patch]);

  const removeSelected = () => {
    if (!selectedId) return;
    if (diagram.classes.some((c) => c.id === selectedId)) commit((pr) => removeClass(pr, selectedId));
    else commit((pr) => removeRelation(pr, selectedId));
    onSelect(null);
  };
  const duplicate = (id: string) => {
    const result = duplicateClass(project, id);
    if (!result.id) return;
    commit(() => result.project);
    onSelect(result.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).closest('input, textarea, select')) return;
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeSelected(); }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && selectedId) { event.preventDefault(); duplicate(selectedId); }
  };

  return (
    <div className={styles.fill} onKeyDown={onKeyDown} tabIndex={-1}>
      <div className={styles.subbar}>
        <span className={styles.segmented}>
          <button type="button" className={view === 'diagram' ? styles.active : undefined} onClick={() => setView('diagram')}>Diagrama</button>
          <button type="button" className={view === 'code' ? styles.active : undefined} onClick={() => setView('code')}>Código</button>
        </span>
        <button type="button" onClick={onGenerate}>Generar desde caso de uso…</button>
        <span className={styles.spacer} />
        <span className={styles.hint}>{diagram.classes.length} clases · {diagram.relations.length} relaciones</span>
        <ExportMenu onError={(m) => notify(m, true)} groups={[
          { title: 'Diagrama de clases', items: DIAGRAM_FORMATS.map((f) => ({ label: f.label, run: () => exportClassDiagram(project, f.value) })) },
          { title: 'Modelo', items: [{ label: 'XMI 2.1 (herramientas UML)', run: () => exportXmi(project) }] },
        ]} />
      </div>
      {view === 'code' ? <CodePanel project={project} notify={notify} /> : (
        <div className={styles.split} style={{ gridTemplateColumns: `${showLeft ? 'var(--left)' : '0px'} minmax(0, 1fr) ${showRight ? 'var(--right)' : '0px'}` }}>
          <aside className={styles.side} hidden={!showLeft}>
            <h3 className={styles.h3}>Elementos</h3>
            {KINDS.map((k) => (
              <button key={k} type="button" draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG, k); e.dataTransfer.effectAllowed = 'copy'; }} onClick={() => addAtCenter(k)}>
                {CLASS_KIND_LABELS[k]}
              </button>
            ))}
            <h3 className={styles.h3}>Relaciones</h3>
            {(Object.keys(RELATION_LABELS) as ClassRelationKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={relKind === k} className={relKind === k ? styles.active : undefined} onClick={() => setRelKind(k)}>{RELATION_LABELS[k]}</button>
            ))}
            <p className={styles.hint}>{HINTS[relKind]}</p>
            <h3 className={styles.h3}>Clases</h3>
            <div className={styles.list}>
              {diagram.classes.map((c) => (
                <button key={c.id} type="button" className={`${styles.item} ${c.id === selectedId ? styles.active : ''}`} onClick={() => onSelect(c.id)}>
                  {c.stereotype && <small>«{c.stereotype}» </small>}{c.name || '(sin nombre)'}
                </button>
              ))}
            </div>
          </aside>
          <main className={styles.center} ref={canvas} onDrop={onDrop} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}>
            <ReactFlow
              nodes={nodes as any} edges={edges as any} nodeTypes={classNodeTypes} edgeTypes={classEdgeTypes}
              onNodesChange={onNodesChange as any} onNodeDragStart={() => checkpoint()}
              onNodeClick={(_: unknown, n: { id: string }) => onSelect(n.id)} onEdgeClick={(_: unknown, e: { id: string }) => onSelect(e.id)}
              onPaneClick={() => onSelect(null)} onConnect={onConnect}
              connectionMode={ConnectionMode.Loose} deleteKeyCode={null} elevateNodesOnSelect={false}
              snapToGrid snapGrid={[10, 10]} minZoom={0.2} fitView fitViewOptions={FIT_OPTIONS} forceColorMode="light"
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} />
              <MiniMap pannable zoomable />
              <ViewControls showLeft={showLeft} showRight={showRight} onToggleLeft={() => setShowLeft((v) => !v)} onToggleRight={() => setShowRight((v) => !v)} />
            </ReactFlow>
          </main>
          <aside className={`${styles.side} ${styles.sideRight}`} hidden={!showRight}>
            <ClassProperties
              project={project} selectedId={selectedId}
              onClassChange={(id, patchData) => commit((pr) => updateClass(pr, id, patchData), `cls:${id}:${Object.keys(patchData).join()}`)}
              onRelationChange={(id, patchData) => commit((pr) => updateRelation(pr, id, patchData), `rel:${id}:${Object.keys(patchData).join()}`)}
              onRemove={removeSelected} onDuplicate={duplicate}
            />
          </aside>
        </div>
      )}
    </div>
  );
}

export function ClassDiagramEditor(props: ClassEditorProps) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}
