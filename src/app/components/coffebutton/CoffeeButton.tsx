'use client';

import { FaMugHot } from 'react-icons/fa';

interface CoffeeButtonProps {
  onClick: () => void;
  label?: string;
}

export default function CoffeeButton({ onClick, label = "Invitar un cafecito" }: CoffeeButtonProps) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 hover:text-amber-300 transition-all text-sm font-medium group overflow-visible"
    >
      <div className="relative inline-flex items-center justify-center w-5 h-5">
        <style>{`
          @keyframes steam {
            0% { transform: translateY(0) scaleX(1); opacity: 0; }
            50% { opacity: 0.8; }
            100% { transform: translateY(-8px) scaleX(1.5); opacity: 0; }
          }
        `}</style>
        <FaMugHot className="text-amber-400 group-hover:rotate-12 transition-transform duration-300 relative z-10" />
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
          <div className="w-1 h-2 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0s' }}></div>
          <div className="w-1 h-3 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0.3s' }}></div>
          <div className="w-1 h-2 bg-amber-200/80 rounded-full" style={{ animation: 'steam 1.5s ease-out infinite', animationDelay: '0.6s' }}></div>
        </div>
      </div>
      {label}
    </button>
  );
}