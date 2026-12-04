'use client';

import { useState } from 'react';
import { FaMugHot, FaCopy, FaCheck, FaTimes, FaExternalLinkAlt } from 'react-icons/fa';

const theme = {
  bgCard: 'bg-slate-900/80',
  border: 'border-slate-700/50',
};

interface CoffeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  alias?: string;
}

export default function CoffeeModal({ isOpen, onClose, alias = "jorge.edu.mar17" }: CoffeeModalProps) {
  const [copiedAlias, setCopiedAlias] = useState(false);

  if (!isOpen) return null;

  const handleCopyAlias = () => {
    navigator.clipboard.writeText(alias);
    setCopiedAlias(true);
    setTimeout(() => setCopiedAlias(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className={`${theme.bgCard} border ${theme.border} rounded-2xl p-6 w-full max-w-md relative animate-in fade-in zoom-in-95 duration-200`} 
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <FaTimes className="w-4 h-4" />
        </button>

        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4 border border-amber-500/20">
            <FaMugHot className="w-8 h-8 text-amber-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">¡Invitame un cafecito! ☕</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Si encontraste valor en las clases y querés apoyar el proyecto para que siga creciendo, podés hacerlo a través de Mercado Pago. ¡Cada aporte cuenta!
          </p>
        </div>

        <div className="bg-slate-950/50 border border-dashed border-slate-700 rounded-xl p-4 mb-6">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 text-center">Alias de Mercado Pago</p>
          <div className="flex items-center justify-between gap-3 bg-slate-900 rounded-lg p-3 border border-slate-800">
            <span className="text-lg font-mono font-bold text-amber-400 tracking-wide">{alias}</span>
            <button 
              onClick={handleCopyAlias}
              className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex-shrink-0"
              title="Copiar alias"
            >
              {copiedAlias ? <FaCheck className="w-4 h-4 text-emerald-400" /> : <FaCopy className="w-4 h-4" />}
            </button>
          </div>
          {copiedAlias && (
            <p className="text-xs text-emerald-400 text-center mt-2 animate-in fade-in">¡Copiado al portapapeles!</p>
          )}
        </div>

        <a 
          href="https://www.mercadopago.com.ar" 
          target="_blank" 
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold transition-all shadow-lg shadow-blue-900/20 text-sm"
        >
          Abrir Mercado Pago <FaExternalLinkAlt className="w-3 h-3" />
        </a>
        
        <p className="text-[10px] text-slate-600 text-center mt-4">
          Copiá el alias de arriba y pegalo en la sección "Ingresar" o "Transferir" de tu app o sitio de Mercado Pago.
        </p>
      </div>
    </div>
  );
}