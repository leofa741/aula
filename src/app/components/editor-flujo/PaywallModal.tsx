// components/editor-flujo/PaywallModal.tsx
'use client';

import { FaLock, FaTimes } from 'react-icons/fa';
import { PAYWALL, formatPrice } from './paywall.config';
import { canSimulate } from './payment';

interface Props {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onPay: () => void;
  onSimulate: () => void;
}

export default function PaywallModal({ open, busy, error, onClose, onPay, onSimulate }: Props) {
  if (!open) return null;
  const noPrice = PAYWALL.amount === null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Cerrar" className="absolute right-4 top-4 text-slate-400 hover:text-white">
          <FaTimes />
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600">
          <FaLock className="text-white" />
        </div>

        <h2 id="paywall-title" className="text-xl font-bold text-white">
          Descargar diagrama
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Descargar el diagrama generado a partir de tu código es un servicio con costo. Los ejemplos y los
          diagramas que armes a mano se descargan gratis, y ver el diagrama y el código generado no tiene cargo.
        </p>

        <div className="mt-5 rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <p className="text-xs uppercase tracking-widest text-slate-500">Concepto</p>
          <p className="mt-1 text-sm text-slate-200">{PAYWALL.concept}</p>
          <p className="mt-3 text-xs uppercase tracking-widest text-slate-500">Importe</p>
          <p className="mt-1 text-2xl font-bold text-white">{formatPrice()}</p>
        </div>

        {error && <p className="mt-3 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-300">{error}</p>}

        <div className="mt-5 flex flex-col gap-2">
          <button
            onClick={onPay}
            disabled={busy || noPrice}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Redirigiendo al pago…' : 'Pagar y descargar'}
          </button>
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-slate-400 hover:text-white">
            Ahora no
          </button>

          {canSimulate && (
            <button
              onClick={onSimulate}
              className="mt-2 rounded-lg border border-dashed border-amber-500/50 px-3 py-2 text-xs text-amber-300 hover:bg-amber-500/10"
            >
              Simular pago (solo visible en desarrollo)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}