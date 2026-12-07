import { useEffect, useRef, type ReactNode } from 'react';
import { Ikona } from './Ikona';

/** Bottom sheet dialog. Closes on Escape and on a tap outside. */
export function Sheet({ naslov, onZatvori, children }: { naslov: string; onZatvori: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers pass a new function on every render; keep the latest one so focus is set only once, on open.
  const zatvori = useRef(onZatvori);
  zatvori.current = onZatvori;
  useEffect(() => {
    const prije = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape') zatvori.current(); };
    document.addEventListener('keydown', tipka);
    return () => { document.removeEventListener('keydown', tipka); prije?.focus?.(); };
  }, []);
  return (
    <div className="sheet-pozadina" onClick={(e) => { if (e.target === e.currentTarget) onZatvori(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={naslov} tabIndex={-1} ref={ref}>
        <div className="red razmak">
          <h2>{naslov}</h2>
          <button type="button" className="ikona-gumb" onClick={onZatvori} aria-label="Zatvori"><Ikona ime="zatvori" velicina={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
