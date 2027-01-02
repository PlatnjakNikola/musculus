import { useEffect, useRef, useState } from 'react';
import { formatVrijeme } from '../../lib/format';
import { prevedi } from '../../lib/jezik';

/** Seconds left of a rest, never more than the whole of it: the phone's clock can be moved. */
export const ostaloOdmora = (kraj: number, ukupno: number) => Math.min(ukupno, Math.max(0, Math.ceil((kraj - Date.now()) / 1000)));

/** Counts a rest down by itself, so the screen around it doesn't have to be drawn every second. */
export function useOstaloOdmora(kraj: number | null, ukupno: number, onKraj?: () => void): number | null {
  const [, otkucaj] = useState(0);
  const zavrsi = useRef(onKraj);
  zavrsi.current = onKraj;
  useEffect(() => {
    if (kraj === null) return;
    const sat = window.setInterval(() => {
      if (Date.now() >= kraj) { window.clearInterval(sat); zavrsi.current?.(); }
      otkucaj((n) => n + 1);
    }, 250);
    return () => window.clearInterval(sat);
  }, [kraj]);
  return kraj === null ? null : ostaloOdmora(kraj, ukupno);
}

/** One quiet line at the bottom: how long to rest and what comes after it, or what to do now. */
export function OdmorTraka({ kraj, ukupno, tekst, onPreskoci, onKraj }: {
  /** When the rest is over; null when there is none. */
  kraj: number | null;
  ukupno: number;
  tekst: string;
  onPreskoci: () => void;
  onKraj: () => void;
}) {
  const ostalo = useOstaloOdmora(kraj, ukupno, onKraj);
  if (ostalo === null) return <div className="odmor"><span className="odmor-tekst sad" role="status">{tekst}</span></div>;
  return (
    <div className="odmor">
      <b className="odmor-broj" aria-label={prevedi('Rest {0}', formatVrijeme(ostalo))}>{formatVrijeme(ostalo)}</b>
      <span className="odmor-tekst">{tekst}</span>
      <button type="button" onClick={onPreskoci}>{prevedi('Skip')}</button>
      <i className="odmor-crta" style={{ transform: `scaleX(${ostalo / ukupno})` }} />
    </div>
  );
}
