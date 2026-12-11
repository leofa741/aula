import type { ReactNode } from 'react';
import styles from '../../studio.module.css';

interface Base { label: string; value: string; onChange: (value: string) => void }

export const TextField = ({ label, value, onChange, placeholder }: Base & { placeholder?: string }) => (
  <label className={styles.field}>
    {label}
    <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  </label>
);

export const AreaField = ({ label, value, onChange, rows = 3 }: Base & { rows?: number }) => (
  <label className={styles.field}>
    {label}
    <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);

export const SelectField = ({ label, value, onChange, options }: Base & { options: readonly (string | { value: string; label: string })[] }) => (
  <label className={styles.field}>
    {label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o || '—' } : o;
        return <option key={opt.value} value={opt.value}>{opt.label}</option>;
      })}
    </select>
  </label>
);

export const Check = ({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className={styles.check}>
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);
