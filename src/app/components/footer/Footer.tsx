'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useCallback } from 'react';

const COMPANY = 'Aula Virtual';
const WHATSAPP = '5491154164530';
const MENSAJE = encodeURIComponent('Hola, me interesa consultar sobre el proyecto Aula Virtual. ¡Gracias!');
const EMAIL = 'gojijuabbe@gmail.com';
const WA_URL = `https://wa.me/${WHATSAPP}?text=${MENSAJE}`;

// Paths de los íconos (rellenos o de trazo)
const P_WA = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z';
const P_IG = 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z';
const P_IN = 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z';
const P_MAIL = 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z';
const P_SHARE = 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z';
const P_COPY = 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z';

const Icon = ({ d, filled = false, className = 'w-4 h-4' }: { d: string; filled?: boolean; className?: string }) =>
  filled ? (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
  ) : (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );

const IconLink = ({ href, label, children }: { href: string; label: string; children: React.ReactNode }) => (
  <a
    href={href}
    aria-label={label}
    title={label}
    {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/10 hover:border-purple-500/40 transition-colors"
  >
    {children}
  </a>
);

const Footer = () => {
  const [showShareModal, setShowShareModal] = useState(false);

  const handleShareNative = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: COMPANY, text: `Conocé ${COMPANY}`, url: window.location.href });
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') setShowShareModal(true);
      }
    } else {
      setShowShareModal(true);
    }
  }, []);

  const shareWhatsApp = useCallback(() => {
    const text = encodeURIComponent(`Te comparto ${COMPANY}`);
    const url = encodeURIComponent(window.location.href);
    window.open(`https://api.whatsapp.com/send?text=${text}%20${url}`, '_blank');
    setShowShareModal(false);
  }, []);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShowShareModal(false);
    } catch (err) {
      console.error('Error al copiar:', err);
    }
  }, []);

  const shareOptions = [
    { label: 'WhatsApp', sub: 'Compartir por mensaje', path: P_WA, filled: true, onClick: shareWhatsApp, box: 'from-green-500 to-emerald-500' },
    { label: 'Copiar enlace', sub: 'Copiar URL al portapapeles', path: P_COPY, filled: false, onClick: copyLink, box: 'from-cyan-400 via-blue-500 to-violet-500' },
  ];

  return (
    <>
      <footer className="relative bg-slate-950 text-white border-t border-white/10">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-px bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 opacity-60" />

        {/* Fila 1: marca + contacto/redes + compartir */}
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <Link href="/" className="inline-block">
            <Image
              src="/Aula_Virtual__Aprender_es_Posible-removebg-preview.png"
              alt={COMPANY}
              width={130}
              height={62}
              className="h-auto w-[130px]"
            />
          </Link>

          <div className="flex items-center gap-2">
            <IconLink href={WA_URL} label="WhatsApp +54 9 11 5416 4530"><Icon d={P_WA} filled className="w-5 h-5" /></IconLink>
            <IconLink href={`mailto:${EMAIL}`} label={EMAIL}><Icon d={P_MAIL} /></IconLink>
            <IconLink href="https://instagram.com" label="Instagram"><Icon d={P_IG} filled className="w-5 h-5" /></IconLink>
            <IconLink href="https://linkedin.com" label="LinkedIn"><Icon d={P_IN} filled className="w-5 h-5" /></IconLink>

            <button
              onClick={handleShareNative}
              aria-label="Compartir página"
              className="ml-2 inline-flex items-center gap-2 h-9 px-4 rounded-lg text-sm font-medium bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:shadow-lg hover:shadow-purple-900/40 transition-shadow"
            >
              <Icon d={P_SHARE} />
              Compartir
            </button>
          </div>
        </div>

        {/* Fila 2: legales */}
        <div className="border-t border-white/5">
          <div className="max-w-7xl mx-auto px-4 lg:px-8 py-3 flex flex-col sm:flex-row justify-between items-center gap-1 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} {COMPANY} · Buenos Aires, Argentina</p>
            <Link
              href="https://www.tumarca.ar"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Desarrollado por TuMarca.ar
            </Link>
          </div>
        </div>
      </footer>

      {/* Modal compartir (solo si el navegador no soporta compartir nativo) */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="relative w-full max-w-sm bg-slate-900/95 rounded-2xl p-6 border border-white/10 shadow-2xl shadow-purple-900/40"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-medium">Compartir</h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-2 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {shareOptions.map((o) => (
                <button
                  key={o.label}
                  onClick={o.onClick}
                  className="w-full flex items-center gap-4 p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors"
                >
                  <span className={`w-10 h-10 rounded-lg bg-gradient-to-br ${o.box} flex items-center justify-center text-white`}>
                    <Icon d={o.path} filled={o.filled} className="w-5 h-5" />
                  </span>
                  <span className="text-left">
                    <span className="block text-white font-medium">{o.label}</span>
                    <span className="block text-xs text-slate-400">{o.sub}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Footer;