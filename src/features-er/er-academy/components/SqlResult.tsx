'use client';

import { useMemo, useState } from 'react';
import { erToSvg } from '../../../features/case-studio/er/render';
import type { ErDiagram } from '../../../features/case-studio/er/types';
import { explainSql } from '../explain';
import s from '../../../featuresuml/uml-academy/components/academy.module.css';
import x from './er.module.css';

export default function SqlResult({ er, onBack }: { er: ErDiagram; onBack: () => void }) {
  const result = useMemo(() => explainSql(er), [er]);
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const st = result.steps[step];
  const last = step === result.steps.length - 1;
  const showDerived = step >= 2;
  const svg = useMemo(() => erToSvg(er, { showDerived }).svg, [er, showDerived]);
  const copy = async () => { try { await navigator.clipboard.writeText(result.sql); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sin portapapeles */ } };

  return (
    <div className={s.resultGrid}>
      <section className={s.panel}>
        <div className={s.row}><button className={s.btn} onClick={onBack}>← Volver al diagrama</button><span className={s.muted}>Paso {step + 1} de {result.steps.length}</span></div>
        <h3 className={s.stepTitle}>{st.title}</h3>
        <p>{st.text}</p>
        <div className={s.row}>
          <button className={s.btn} disabled={step === 0} onClick={() => setStep(step - 1)}>Anterior</button>
          <button className={`${s.btn} ${s.primary}`} disabled={last} onClick={() => setStep(step + 1)}>Siguiente paso</button>
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          {st.items.map((i, k) => <div key={k} className={x.stepItem}><b>{i.title}</b>{i.text}</div>)}
        </div>
      </section>
      <section className={s.panel}>
        {last ? (
          <>
            <div className={s.row}><button className={`${s.btn} ${s.primary}`} onClick={copy}>{copied ? '✔ Copiado' : '📋 Copiar SQL'}</button></div>
            <pre className={x.sqlBox}>{result.sql}</pre>
          </>
        ) : (
          <div className={x.svgBox} dangerouslySetInnerHTML={{ __html: svg }} />
        )}
        {step >= 2 && !last && <p className={s.muted}>Las columnas en cursiva con "FK" son las claves foráneas que se agregaron solas. {result.junctions.length ? 'Las tablas grises son intermedias.' : ''}</p>}
      </section>
    </div>
  );
}
