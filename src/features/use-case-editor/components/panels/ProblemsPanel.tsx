import type { Problem } from '../../model/rules';
import styles from '../../editor.module.css';

interface Props {
  problems: Problem[];
  onSelect: (elementId: string) => void;
}

export function ProblemsPanel({ problems, onSelect }: Props) {
  return (
    <details className={styles.problems}>
      <summary>
        {problems.length ? `Validación del modelo: ${problems.length} observación(es)` : 'Validación del modelo: sin observaciones'}
      </summary>
      <ul>
        {problems.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onSelect(p.elementId)}>
              {p.severity === 'error' ? '⛔' : '⚠️'} {p.message}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
