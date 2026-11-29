"use client";

import { RELATIONS } from "@/lib/poo/relations";
import {
  uid,
  type ClassData,
  type ClassNodeType,
  type Kind,
  type Relation,
  type RelEdge,
  type Visibility,
} from "@/lib/poo/types";

const VIS: { v: Visibility; label: string }[] = [
  { v: "public", label: "+ público" },
  { v: "private", label: "- privado" },
  { v: "protected", label: "# protegido" },
];

const KINDS: { v: Kind; label: string }[] = [
  { v: "class", label: "Clase" },
  { v: "abstract", label: "Clase abstracta" },
  { v: "interface", label: "Interfaz" },
];

type Props = {
  node?: ClassNodeType;
  edge?: RelEdge;
  classNames: string[];
  sourceName?: string;
  targetName?: string;
  onChangeNode: (id: string, patch: Partial<ClassData>) => void;
  onDeleteNode: (id: string) => void;
  onChangeRelation: (edgeId: string, relation: Relation) => void;
  onDeleteEdge: (edgeId: string) => void;
};

export default function PropertiesPanel(p: Props) {
  const { node, edge } = p;

  return (
    <section className="poo-panel" aria-label="Propiedades">
      <datalist id="poo-types">
        {["texto", "entero", "decimal", "booleano", ...p.classNames].map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      {!node && !edge && (
        <>
          <h2>Propiedades</h2>
          <p className="poo-muted">
            Seleccioná una clase o una línea del lienzo para editarla.
          </p>
        </>
      )}

      {edge && (
        <>
          <h2>Relación</h2>
          <p className="poo-muted">
            <strong>{p.sourceName}</strong> → <strong>{p.targetName}</strong>
          </p>
          <div className="poo-radios" role="radiogroup" aria-label="Tipo de relación">
            {(Object.keys(RELATIONS) as Relation[]).map((r) => (
              <label key={r} className={edge.data?.relation === r ? "is-on" : undefined}>
                <input
                  type="radio"
                  name="poo-relation"
                  checked={edge.data?.relation === r}
                  onChange={() => p.onChangeRelation(edge.id, r)}
                />
                <span>
                  <strong>{RELATIONS[r].label}</strong>
                  <small>{RELATIONS[r].hint}</small>
                </span>
              </label>
            ))}
          </div>
          <button type="button" className="poo-btn poo-btn--danger" onClick={() => p.onDeleteEdge(edge.id)}>
            Quitar relación
          </button>
        </>
      )}

      {node && !edge && <NodeForm node={node} {...p} />}
    </section>
  );
}

function NodeForm({
  node,
  onChangeNode,
  onDeleteNode,
}: { node: ClassNodeType } & Pick<Props, "onChangeNode" | "onDeleteNode">) {
  const d = node.data;
  const set = (patch: Partial<ClassData>) => onChangeNode(node.id, patch);

  return (
    <>
      <h2>Clase seleccionada</h2>

      <div className="poo-row poo-row--2">
        <label className="poo-field">
          <span>Nombre</span>
          <input value={d.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className="poo-field">
          <span>Tipo</span>
          <select value={d.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>
            {KINDS.map((k) => (
              <option key={k.v} value={k.v}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {d.kind !== "interface" && (
        <fieldset className="poo-group">
          <legend>Atributos</legend>
          {d.attributes.map((a) => (
            <div className="poo-row poo-row--attr" key={a.id}>
              <select
                aria-label="Visibilidad del atributo"
                value={a.visibility}
                onChange={(e) =>
                  set({
                    attributes: d.attributes.map((x) =>
                      x.id === a.id ? { ...x, visibility: e.target.value as Visibility } : x,
                    ),
                  })
                }
              >
                {VIS.map((v) => (
                  <option key={v.v} value={v.v}>
                    {v.label}
                  </option>
                ))}
              </select>
              <input
                aria-label="Nombre del atributo"
                placeholder="nombre"
                value={a.name}
                onChange={(e) =>
                  set({ attributes: d.attributes.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)) })
                }
              />
              <input
                aria-label="Tipo del atributo"
                list="poo-types"
                placeholder="tipo"
                value={a.type}
                onChange={(e) =>
                  set({ attributes: d.attributes.map((x) => (x.id === a.id ? { ...x, type: e.target.value } : x)) })
                }
              />
              <button
                type="button"
                className="poo-x"
                aria-label="Quitar atributo"
                onClick={() => set({ attributes: d.attributes.filter((x) => x.id !== a.id) })}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="poo-btn poo-btn--small"
            onClick={() =>
              set({
                attributes: [...d.attributes, { id: uid(), name: "", type: "texto", visibility: "private" }],
              })
            }
          >
            Agregar atributo
          </button>
        </fieldset>
      )}

      <fieldset className="poo-group">
        <legend>Métodos</legend>
        {d.methods.map((m) => {
          const patch = (p: Partial<typeof m>) =>
            set({ methods: d.methods.map((x) => (x.id === m.id ? { ...x, ...p } : x)) });
          return (
            <div className="poo-method" key={m.id}>
              <div className="poo-row poo-row--attr">
                <select
                  aria-label="Visibilidad del método"
                  value={m.visibility}
                  onChange={(e) => patch({ visibility: e.target.value as Visibility })}
                >
                  {VIS.map((v) => (
                    <option key={v.v} value={v.v}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Nombre del método"
                  placeholder="nombre"
                  value={m.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
                <input
                  aria-label="Tipo que devuelve"
                  list="poo-types"
                  placeholder="devuelve"
                  value={m.returnType}
                  onChange={(e) => patch({ returnType: e.target.value })}
                />
                <button
                  type="button"
                  className="poo-x"
                  aria-label="Quitar método"
                  onClick={() => set({ methods: d.methods.filter((x) => x.id !== m.id) })}
                >
                  ×
                </button>
              </div>
              <input
                aria-label="Parámetros del método"
                placeholder="parámetros: nombre: texto, edad: entero"
                value={m.params}
                onChange={(e) => patch({ params: e.target.value })}
              />
            </div>
          );
        })}
        <button
          type="button"
          className="poo-btn poo-btn--small"
          onClick={() =>
            set({
              methods: [...d.methods, { id: uid(), name: "", params: "", returnType: "vacío", visibility: "public" }],
            })
          }
        >
          Agregar método
        </button>
      </fieldset>

      <button type="button" className="poo-btn poo-btn--danger" onClick={() => onDeleteNode(node.id)}>
        Eliminar clase
      </button>
    </>
  );
}
