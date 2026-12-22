import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNatrag } from '../lib/android';
import { Ikona } from './Ikona';

/**
 * A crest up close, over everything: it spins in big on a dark screen in its own glow, with the details under it.
 * Tap outside the details, the cross or Escape to close.
 */
export function Izlog({ sjaj, oznaka, grb, onZatvori, children }: { sjaj: string; oznaka: string; grb: ReactNode; onZatvori: () => void; children: ReactNode }) {
  useNatrag(true, onZatvori);
  useEffect(() => {
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape') onZatvori(); };
    window.addEventListener('keydown', tipka);
    const prije = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tipka);
      document.body.style.overflow = prije;
    };
  }, [onZatvori]);
  return createPortal(
    <div className="izlog" role="dialog" aria-modal="true" aria-label={oznaka} style={{ '--sjaj': sjaj } as CSSProperties}
      onClick={(e) => { if (e.target === e.currentTarget) onZatvori(); }}>
      <button type="button" className="ikona-gumb izlog-zatvori" aria-label="Close" onClick={onZatvori}><Ikona ime="zatvori" velicina={18} /></button>
      <div className="izlog-grb">{grb}</div>
      <div className="izlog-sadrzaj">{children}</div>
    </div>,
    document.body
  );
}
