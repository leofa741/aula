import styles from '../../editor.module.css';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export const TextField = ({ label, value, onChange }: FieldProps) => (
  <label className={styles.field}>
    {label}
    <input value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);

export const AreaField = ({ label, value, onChange }: FieldProps) => (
  <label className={styles.field}>
    {label}
    <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);

export const SelectField = ({ label, value, onChange, options }: FieldProps & { options: readonly string[] }) => (
  <label className={styles.field}>
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o} value={o}>{o || '—'}</option>)}
    </select>
  </label>
);
