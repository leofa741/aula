'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, projectsApi, type ProjectListItem } from '../../persistence/api';
import { emptyProject } from '../../model/factory';
import { normalizeProject, serializeProject } from '../../model/normalize';
import { sampleProject } from '../../model/sample';
import styles from '../../studio.module.css';
import Swal from 'sweetalert2';

export function ProjectList({ basePath = '/casos-de-uso' }: { basePath?: string }) {
  const router = useRouter();
  const [items, setItems] = useState<ProjectListItem[] | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<'empty' | 'sample'>('empty');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setItems(await projectsApi.list());
      setError('');
    } catch (e) {
      setItems([]);
      setError(e instanceof ApiError && e.status === 401 ? 'Inicia sesión para ver tus proyectos.' : e instanceof Error ? e.message : 'No se pudieron cargar los proyectos.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Ocurrió un error.'); } finally { setBusy(false); }
  };

  const create = () => run(async () => {
    const title = name.trim();
    if (!title) throw new Error('Escribe un nombre para el proyecto.');
    const project = template === 'sample' ? sampleProject() : emptyProject(title);
    project.meta.name = title;
    const res = await projectsApi.create(title, serializeProject(project));
    router.push(`${basePath}/${res._id}`);
  });

  const importFile = (f: File) => run(async () => {
    const project = normalizeProject(JSON.parse(await f.text()));
    const res = await projectsApi.create(project.meta.name, serializeProject(project));
    router.push(`${basePath}/${res._id}`);
  });
const remove = (item: ProjectListItem) => run(async () => {
  // 1. Mostrar alerta de confirmación
  const result = await Swal.fire({
    title: '¿Estás seguro?',
    text: `¿Eliminar «${item.name}»? Esta acción no se puede deshacer.`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444', // Rojo (Tailwind red-500)
    cancelButtonColor: '#64748b',  // Gris (Tailwind slate-500)
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true // Pone el botón de cancelar a la izquierda (mejor UX)
  });

  // 2. Si el usuario cancela, detenemos la ejecución
  if (!result.isConfirmed) return;

  // 3. Ejecutar la eliminación y recargar
  await projectsApi.remove(item._id);
  await load();

  // 4. (Opcional pero recomendado) Mostrar mensaje de éxito
  Swal.fire({
    title: '¡Eliminado!',
    text: 'El proyecto se ha eliminado correctamente.',
    icon: 'success',
    timer: 2000,
    showConfirmButton: false
  });
});

  return (
    <div className={styles.studio} style={{ height: 'auto', minHeight: 0 }}>
      <div className={styles.pad} style={{ maxWidth: 960, margin: '0 auto', width: '100%' }}>
        <h1 style={{ fontSize: 22, margin: '0 0 4px' }}>Proyectos de casos de uso</h1>
        <p className={styles.hint}>Cada proyecto reúne casos de uso, requisitos, clases y secuencias, y se guarda automáticamente.</p>

        <div className={styles.row} style={{ margin: '12px 0', flexWrap: 'wrap' }}>
          <input aria-label="Nombre del proyecto" placeholder="Nombre del nuevo proyecto" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !busy && void create()} />
          <select aria-label="Plantilla" style={{ flex: 'none' }} value={template} onChange={(e) => setTemplate(e.target.value as 'empty' | 'sample')}>
            <option value="empty">Proyecto vacío</option>
            <option value="sample">Con ejemplo completo</option>
          </select>
          <button type="button" className={styles.primary} style={{ flex: 'none' }} disabled={busy} onClick={() => void create()}>Crear</button>
          <button type="button" style={{ flex: 'none' }} disabled={busy} onClick={() => file.current?.click()}>Importar JSON</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
        </div>

        {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
        {items === null && <p>Cargando…</p>}
        {items?.length === 0 && !error && <p className={styles.hint}>Todavía no tienes proyectos. Crea el primero arriba.</p>}

        <div className={styles.cards} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {items?.map((item) => (
            <div key={item._id} className={styles.card}>
              <Link href={`${basePath}/${item._id}`} style={{ fontWeight: 600, fontSize: 15, color: 'inherit' }}>{item.name}</Link>
              <p className={styles.hint}>
                {item.summary ? `${item.summary.useCases} casos de uso · ${item.summary.requirements} requisitos · ${item.summary.classes} clases · ${item.summary.sequences} secuencias` : 'Sin resumen'}
              </p>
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
