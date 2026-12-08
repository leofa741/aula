import type { Scenario, ScenarioType } from '../../types';
import { uid } from '../../model/factory';
import { AreaField, SelectField, TextField } from './Fields';
import styles from '../../editor.module.css';

interface Props {
  scenarios: Scenario[];
  onChange: (scenarios: Scenario[]) => void;
}

export function ScenarioEditor({ scenarios, onChange }: Props) {
  const update = (id: string, patch: Partial<Scenario>) =>
    onChange(scenarios.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () =>
    onChange([
      ...scenarios,
      {
        id: uid('esc'),
        name: scenarios.length ? 'Nuevo flujo' : 'Flujo principal',
        type: scenarios.length ? 'Alternativo' : 'Básico',
        steps: '',
      },
    ]);
  return (
    <div>
      <h3>Escenarios</h3>
      {scenarios.map((s) => (
        <fieldset key={s.id} className={styles.scenario}>
          <TextField label="Nombre" value={s.name} onChange={(name) => update(s.id, { name })} />
          <SelectField
            label="Tipo"
            value={s.type}
            options={['Básico', 'Alternativo', 'Excepción']}
            onChange={(type) => update(s.id, { type: type as ScenarioType })}
          />
          <AreaField label="Pasos (uno por línea)" value={s.steps} onChange={(steps) => update(s.id, { steps })} />
          <button type="button" onClick={() => onChange(scenarios.filter((x) => x.id !== s.id))}>
            Quitar escenario
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={add}>+ Añadir escenario</button>
    </div>
  );
}
