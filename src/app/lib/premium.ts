import SuscripcionPremium from '@/app/models/SuscripcionPremium';
import { planFromEnv, planPriceArs } from '@/features/case-studio/ai/pricing';

/**
 * Catálogo de módulos pagos: el PRECIO lo define el servidor, nunca el navegador.
 * Para agregar un módulo nuevo, súmalo acá (y en el dashboard con su `moduloId`).
 */
export interface ModuloCatalogo { id: string; nombre: string; precio: number; meses: number }

export function getCatalogo(): Record<string, ModuloCatalogo> {
  const precioDefault = Number(process.env.PREMIUM_PRECIO_DEFAULT) || 20000;
  return {
    'casos-de-uso': { id: 'casos-de-uso', nombre: 'Editor de casos de uso', precio: precioDefault, meses: 6 },
    'diagrama-er': { id: 'diagrama-er', nombre: 'Diagrama entidad-relación', precio: precioDefault, meses: 6 },
    'cuadernos-ia': { id: 'cuadernos-ia', nombre: 'Cuadernos con IA', precio: planPriceArs(planFromEnv(process.env)), meses: 6 },
    'pack-diagramas-5': { id: 'pack-diagramas-5', nombre: 'Pack de 5 Descargas de Diagramas', precio: 5000, meses: 6 },
  };
}

export const STAFF_ROLES = ['admin', 'superadmin', 'profesor'];
export const APPROVER_ROLES = ['admin', 'superadmin', 'profesor'];

export const normalizeEmail = (e: unknown) => String(e ?? '').trim().toLowerCase();
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const emailFilter = (email: string) => ({ email: new RegExp(`^${escapeRegex(normalizeEmail(email))}$`, 'i') });
export const isValidModuleId = (m: unknown): m is string => typeof m === 'string' && /^[a-z0-9-]{1,40}$/.test(m);

/** Suma meses de calendario (31 ene + 1 mes = 28/29 feb, sin desbordar al mes siguiente). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/** El comprobante debe ser una URL https de un host permitido (por defecto Cloudinary, que es donde sube /api/upload). */
export function isValidComprobante(url: unknown, env: Record<string, string | undefined> = process.env): url is string {
  if (typeof url !== 'string' || url.length > 600) return false;
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const hosts = (env.COMPROBANTE_HOSTS || 'res.cloudinary.com').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  return hosts.includes(u.hostname.toLowerCase());
}

export interface Acceso { tieneAcceso: boolean; desde: Date | null; hasta: Date | null; diasRestantes: number }
const SIN_ACCESO: Acceso = { tieneAcceso: false, desde: null, hasta: null, diasRestantes: 0 };

/** Pura: decide si una suscripción da acceso a un módulo. Lee el vencimiento por módulo y, si no existe, el viejo `fechaVencimiento` único. */
export function evaluateAccess(sub: any, modulo: string, now: Date = new Date()): Acceso {
  if (!sub || sub.activa === false) return SIN_ACCESO;
  if (!Array.isArray(sub.modulos) || !sub.modulos.includes(modulo)) return SIN_ACCESO;
  const p = sub.periodos?.[modulo];
  const hastaRaw = p?.hasta ?? sub.fechaVencimiento;
  const hasta = hastaRaw ? new Date(hastaRaw) : null;
  if (!hasta || Number.isNaN(hasta.getTime()) || hasta <= now) return SIN_ACCESO;
  const desdeRaw = p?.desde;
  const desde = desdeRaw ? new Date(desdeRaw) : null;
  return { tieneAcceso: true, desde: desde && !Number.isNaN(desde.getTime()) ? desde : null, hasta, diasRestantes: Math.ceil((hasta.getTime() - now.getTime()) / 86_400_000) };
}

export async function getModuleAccess(email: string, modulo: string, now: Date = new Date()): Promise<Acceso> {
  const e = normalizeEmail(email);
  if (!e || !isValidModuleId(modulo)) return SIN_ACCESO;
  const sub = await SuscripcionPremium.findOne(emailFilter(e)).lean();
  return evaluateAccess(sub, modulo, now);
}

/**
 * Otorga o renueva UN módulo. Si todavía tenía días, la renovación los suma (no los pierde).
 * `desde` = fecha de esta activación (inicia el cupo de IA del período).
 * Usa `strict:false` para que `periodos` se guarde aunque aún no esté en tu schema.
 */
export async function grantModule(email: string, modulo: string, meses: number, now: Date = new Date()): Promise<{ desde: Date; hasta: Date }> {
  const e = normalizeEmail(email);
  if (!e || !isValidModuleId(modulo) || !(meses > 0)) throw new Error('Datos de suscripción inválidos');
  const sub = await SuscripcionPremium.findOne(emailFilter(e)).lean();
  const actual = evaluateAccess(sub, modulo, now);
  const base = actual.tieneAcceso && actual.hasta ? actual.hasta : now;
  const hasta = addMonths(base, meses);
  await SuscripcionPremium.updateOne(
    emailFilter(e),
    {
      $addToSet: { modulos: modulo },
      $set: { activa: true, [`periodos.${modulo}`]: { desde: now, hasta } },
      $max: { fechaVencimiento: hasta },
      $setOnInsert: { email: e },
    },
    { upsert: true, strict: false } as any,
  );
  return { desde: now, hasta };
}

export interface DetalleModulo { modulo: string; nombre: string; desde: Date | null; hasta: Date | null; diasRestantes: number; activo: boolean; estado: 'activa' | 'por_vencer' | 'vencida' }

/** Estado de CADA módulo de una suscripción, con sus propias fechas. Sirve a las pantallas del alumno y del panel. */
export function detalleModulos(sub: any, now: Date = new Date()): DetalleModulo[] {
  if (!sub || !Array.isArray(sub.modulos)) return [];
  const catalogo = getCatalogo();
  const inicioLegacy = sub.fechaInicio ?? sub.createdAt ?? null;
  return sub.modulos.map((modulo: string) => {
    const p = sub.periodos?.[modulo];
    const hastaRaw = p?.hasta ?? sub.fechaVencimiento ?? null;
    const desdeRaw = p?.desde ?? inicioLegacy;
    const hasta = hastaRaw ? new Date(hastaRaw) : null;
    const desde = desdeRaw ? new Date(desdeRaw) : null;
    const dias = hasta ? Math.ceil((hasta.getTime() - now.getTime()) / 86_400_000) : 0;
    const activo = sub.activa !== false && !!hasta && hasta > now;
    return {
      modulo, nombre: catalogo[modulo]?.nombre ?? modulo, desde, hasta, diasRestantes: dias, activo,
      estado: !activo ? 'vencida' : dias <= 30 ? 'por_vencer' : 'activa',
    } as DetalleModulo;
  });
}

export interface CambioPeriodo { email: string; modulo: string; desde: Date; hasta: Date; antes: { desde: Date | null; hasta: Date | null }; vencido: boolean }

/**
 * Reconstruye `periodos` desde las solicitudes APROBADAS (cada una guardó su fechaPago y fechaVencimiento).
 * Por módulo toma la aprobación más reciente. Pura: no escribe nada.
 */
export function planBackfill(subs: any[], solicitudes: any[], now: Date = new Date()): CambioPeriodo[] {
  const ultima = new Map<string, any>();
  for (const s of solicitudes) {
    if (s.estado !== 'aprobado' || !s.fechaPago || !s.fechaVencimiento) continue;
    const k = `${normalizeEmail(s.email)}|${s.modulo}`;
    const prev = ultima.get(k);
    if (!prev || new Date(s.fechaPago) > new Date(prev.fechaPago)) ultima.set(k, s);
  }
  const out: CambioPeriodo[] = [];
  for (const sub of subs) {
    const email = normalizeEmail(sub.email);
    for (const modulo of Array.isArray(sub.modulos) ? sub.modulos : []) {
      const s = ultima.get(`${email}|${modulo}`);
      if (!s) continue;
      const desde = new Date(s.fechaPago), hasta = new Date(s.fechaVencimiento);
      const p = sub.periodos?.[modulo];
      if (p?.hasta && new Date(p.hasta).getTime() === hasta.getTime()) continue; // ya está bien
      out.push({ email, modulo, desde, hasta, antes: { desde: p?.desde ? new Date(p.desde) : null, hasta: p?.hasta ?? sub.fechaVencimiento ? new Date(p?.hasta ?? sub.fechaVencimiento) : null }, vencido: hasta <= now });
    }
  }
  return out;
}
