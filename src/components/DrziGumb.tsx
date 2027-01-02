import { useEffect, useRef, useState, type ReactNode } from 'react';
import { uzorakDrzanja, VIBRACIJA_GOTOVO, vibriraj } from '../lib/vibracija';
import { prevedi } from '../lib/jezik';

/** How long a hold takes: 1 s is enough that a stray tap never counts, short enough not to feel like waiting. */
export const TRAJANJE_DRZANJA = 1000;

/**
 * A button for something that can't be undone: it fills while held and acts only when full. Letting go early drains it
 * back and nothing happens, so a stray tap never deletes anything. Works with touch, mouse, and Space or Enter held down.
 * Where the phone allows it (Android), it vibrates the whole time it's held and buzzes twice when it's done.
 */
export function DrziGumb({ onPotvrdi, children, className = 'gumb opasan', trajanje = TRAJANJE_DRZANJA }: {
  onPotvrdi: () => void;
  children: ReactNode;
  className?: string;
  trajanje?: number;
}) {
  const [drzi, setDrzi] = useState(false);
  const [gotovo, setGotovo] = useState(false);
  const tajmer = useRef<number | null>(null);
  const potvrdi = useRef(onPotvrdi);
  potvrdi.current = onPotvrdi;

  const pusti = () => {
    if (tajmer.current !== null) {
      window.clearTimeout(tajmer.current);
      vibriraj(0);
    }
    tajmer.current = null;
    setDrzi(false);
  };
  const kreni = () => {
    if (gotovo || tajmer.current !== null) return;
    setDrzi(true);
    vibriraj(uzorakDrzanja(trajanje));
    tajmer.current = window.setTimeout(() => {
      tajmer.current = null;
      setGotovo(true);
      vibriraj(VIBRACIJA_GOTOVO);
      potvrdi.current();
    }, trajanje);
  };
  useEffect(() => () => { if (tajmer.current !== null) window.clearTimeout(tajmer.current); }, []);

  return (
    <button type="button" className={`${className} drzi-gumb${drzi ? ' drzi' : ''}`} style={{ ['--trajanje' as string]: `${trajanje}ms` }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); kreni(); }}
      onPointerUp={pusti} onPointerCancel={pusti} onLostPointerCapture={pusti}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); kreni(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') pusti(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <span className="drzi-puni" aria-hidden="true" />
      <span className="drzi-tekst">{drzi ? prevedi('Keep holding…') : children}</span>
    </button>
  );
}
