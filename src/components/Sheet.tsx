import { useEffect, useRef, type ReactNode } from 'react';
import { ANDROID, useNatrag } from '../lib/android';
import { Ikona } from './Ikona';

/** Bottom sheet dialog. Closes on Escape and on a tap outside; an `obavezno` one only through its own buttons. */
export function Sheet({ naslov, onZatvori, children, obavezno = false }: { naslov: string; onZatvori: () => void; children: ReactNode; obavezno?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers pass a new function on every render; keep the latest one so focus is set only once, on open.
  const zatvori = useRef(onZatvori);
  zatvori.current = onZatvori;
  useNatrag(!obavezno, onZatvori);
  useEffect(() => {
    const prije = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    // On Android with CloseWatcher (useNatrag) Escape already comes as back.
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape' && !obavezno && !(ANDROID && 'CloseWatcher' in window)) zatvori.current(); };
    document.addEventListener('keydown', tipka);
    return () => {
      document.removeEventListener('keydown', tipka);
      // Not back into a box someone was typing in: on Android that brings the keyboard up again over the screen.
      if (!prije?.matches?.('input, textarea')) prije?.focus?.();
    };
  }, [obavezno]);
  return (
    <div className="sheet-pozadina" onClick={(e) => { if (e.target === e.currentTarget && !obavezno) onZatvori(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={naslov} tabIndex={-1} ref={ref}>
        <div className="red razmak">
          <h2>{naslov}</h2>
          {!obavezno && <button type="button" className="ikona-gumb" onClick={onZatvori} aria-label="Close"><Ikona ime="zatvori" velicina={18} /></button>}
        </div>
        {children}
      </div>
    </div>
  );
}
