'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '../../persistence/api';
import { notebooksApi, type NotebookListItem, type PlanInfo } from '../../notebook/api';
import styles from '../../studio.module.css';
import Swal from 'sweetalert2';

export function UsageMeter({ plan }: { plan: PlanInfo }) {
  const left = 100 - plan.usedPct;
  return (
    <div className={styles.hint} title="Cupo de IA de tu plan">
      Cupo de IA: {plan.usedPct}% usado · {plan.remainingGenerations > 0 ? `alcanza para ~${plan.remainingGenerations} generación(es) más` : 'agotado'}
      <div style={{ height: 6, background: '#e5e7eb', borderRadius: 3, marginTop: 4, maxWidth: 260 }} aria-hidden>
        <div style={{ height: 6, width: `${plan.usedPct}%`, borderRadius: 3, background: left > 25 ? '#16a34a' : left > 10 ? '#d97706' : '#dc2626' }} />
      </div>
    </div>
  );
}


interface ListProps {
  basePath?: string;
  /** Contenido para activar el módulo (por ejemplo tu PaymentModal). Se muestra cuando el usuario no tiene el módulo. */
  renderActivate?: (plan: PlanInfo, close: () => void) => ReactNode;
}

export function NotebookList({ basePath = '/cuadernos', renderActivate }: ListProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotebookListItem[] | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [activating, setActivating] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await notebooksApi.list());
      setError('');
    } catch (e) {
      setItems([]);
      setError(e instanceof ApiError && e.status === 401 ? 'Inicia sesión para ver tus cuadernos.' : e instanceof Error ? e.message : 'No se pudieron cargar los cuadernos.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { notebooksApi.usage().then(setPlan).catch(() => setPlan(null)); }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Ocurrió un error.'); } finally { setBusy(false); }
  };
  const create = () => run(async () => {
    const title = name.trim();
    if (!title) throw new Error('Escribe un nombre para el cuaderno.');
    const res = await notebooksApi.create(title);
    router.push(`${basePath}/${res._id}`);
  });



const remove = (item: NotebookListItem) => run(async () => {
  // ✅ SweetAlert en lugar de window.confirm
  const result = await Swal.fire({
    title: '¿Eliminar cuaderno?',
    html: `Estás por eliminar <b style="color:#60a5fa;">«${item.name}»</b>.<br/><br/>
           <span style="color:#94a3b8; font-size:14px;">Los proyectos que generó se conservarán.</span>`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#475569',
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    background: '#0f172a',
    color: '#f1f5f9',
    backdrop: 'rgba(0,0,0,0.8)',
  });

  if (!result.isConfirmed) return;

  await notebooksApi.remove(item._id);
  await load();

  // ✅ Feedback visual de éxito
  Swal.fire({
    title: 'Eliminado',
    text: `El cuaderno «${item.name}» fue eliminado correctamente.`,
    icon: 'success',
    timer: 2000,
    showConfirmButton: false,
    background: '#0f172a',
    color: '#f1f5f9',
    toast: true,
    position: 'top-end',
  });
});

  return (
    <div className={styles.studio} style={{ height: 'auto', minHeight: 0 }}>
      <div className={styles.pad} style={{ maxWidth: 960, margin: '0 auto', width: '100%' }}>
        <h1 style={{ fontSize: 22, margin: '0 0 4px' }}>Cuadernos de proyecto</h1>
        <p className={styles.hint}>Sube el enunciado y los requisitos de tu proyecto y la IA prepara la base: casos de uso, requisitos, clases, secuencias, modelo de datos y código.</p>
        {plan && !plan.hasAccess ? (
          <div className={styles.card} style={{ margin: '12px 0' }}>
            <b>🔒 Módulo premium: Cuadernos con IA</b>
            <p className={styles.hint}>Activa el módulo para crear cuadernos y generar la base de tus proyectos con IA. Incluye un cupo de uso para {plan.windowDays} días (aprox. un semestre).</p>
            <div className={styles.row}>
              <button type="button" className={styles.primary} style={{ flex: 'none' }} onClick={() => setActivating(true)}>Activar módulo • ${plan.priceArs.toLocaleString('es-AR')}</button>
            </div>
            {plan && activating && renderActivate?.(plan, () => setActivating(false))}
          </div>
        ) : (
        <>
        {plan && <UsageMeter plan={plan} />}
        <div className={styles.row} style={{ margin: '12px 0', flexWrap: 'wrap' }}>
          <input aria-label="Nombre del cuaderno" placeholder="Nombre del nuevo cuaderno" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !busy && void create()} />
          <button type="button" className={styles.primary} style={{ flex: 'none' }} disabled={busy} onClick={() => void create()}>Crear cuaderno</button>
        </div>
        </>
        )}
        {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
        {items === null && <p>Cargando…</p>}
        {items?.length === 0 && !error && <p className={styles.hint}>Todavía no tienes cuadernos.</p>}
        <div className={styles.cards} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {items?.map((item) => (
            <div key={item._id} className={styles.card}>
              <Link href={`${basePath}/${item._id}`} style={{ fontWeight: 600, fontSize: 15, color: 'inherit' }}>{item.name}</Link>
              <p className={styles.hint}>{item.sources} fuente(s) · {item.projects} proyecto(s) generado(s)</p>
              <p className={styles.hint}>Actualizado {new Date(item.updatedAt).toLocaleString('es')}</p>
              <div className={styles.row}>
                <Link href={`${basePath}/${item._id}`}>Abrir</Link>
                <span className={styles.spacer} />
                <button type="button" className={styles.danger} disabled={busy} onClick={() => void remove(item)}>Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
