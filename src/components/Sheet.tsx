import { useEffect, useRef, type ReactNode } from 'react';
import { ANDROID, useNatrag } from '../lib/android';
import { useZamah } from '../lib/zamah';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';

/** The open sheets, the newest last: signing in opens over the account's own window, and Escape closes one at a time. */
const otvoreni: HTMLDivElement[] = [];

/** Bottom sheet dialog. Closes on Escape, on a tap outside and pulled down; an `obavezno` one only through its own buttons. */
export function Sheet({ naslov, onZatvori, children, obavezno = false, cijeli = false, bezNaslova = false, glava, dno = 0 }: {
  naslov: string; onZatvori: () => void; children: ReactNode; obavezno?: boolean;
  /** From the top of the screen to its bottom; only what is under its head scrolls. */
  cijeli?: boolean;
  /** What stays at the top, and whether it takes the title's place beside the X. */
  glava?: ReactNode; bezNaslova?: boolean;
  /** Pixels at the bottom that the keyboard covers. */
  dno?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Callers pass a new function on every render; keep the latest one so focus is set only once, on open.
  const zatvori = useRef(onZatvori);
  zatvori.current = onZatvori;
  useNatrag(!obavezno, onZatvori);
  useZamah(ref, !obavezno && !cijeli, onZatvori);
  useEffect(() => {
    const ja = ref.current!;
    // This runs just after the window is drawn: a box in it that was tapped at once keeps its keyboard.
    const unutra = ja.contains(document.activeElement);
    const prije = unutra ? null : document.activeElement as HTMLElement | null;
    if (!unutra) ja.focus();
    otvoreni.push(ja);
    // On Android with CloseWatcher (useNatrag) Escape already comes as back.
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape' && !obavezno && otvoreni.at(-1) === ja && !(ANDROID && 'CloseWatcher' in window)) zatvori.current(); };
    document.addEventListener('keydown', tipka);
    return () => {
      document.removeEventListener('keydown', tipka);
      otvoreni.splice(otvoreni.indexOf(ja), 1);
      // Not back into a box someone was typing in: on Android that brings the keyboard up again over the screen.
      if (!prije?.matches?.('input, textarea')) prije?.focus?.({ preventScroll: true });
    };
  }, [obavezno]);
  const x = !obavezno && <button type="button" className="ikona-gumb" onClick={onZatvori} aria-label={prevedi('Close')}><Ikona ime="zatvori" velicina={18} /></button>;
  return (
    <div className={`sheet-pozadina${cijeli ? ' cijela' : ''}`} onClick={(e) => { if (e.target === e.currentTarget && !obavezno) onZatvori(); }}>
      <div className={`sheet${cijeli ? ' cijeli' : ''}`} role="dialog" aria-modal="true" aria-label={naslov} tabIndex={-1} ref={ref} style={dno ? { paddingBottom: dno } : undefined}>
        {glava ? (
          <div className="sheet-glava" data-bez-naslova={bezNaslova || undefined}><h2>{naslov}</h2>{x}{glava}</div>
        ) : <div className="red razmak"><h2>{naslov}</h2>{x}</div>}
        {children}
      </div>
    </div>
  );
}
