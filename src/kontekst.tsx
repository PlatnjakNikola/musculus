import { createContext, useContext, useEffect, useState } from 'react';
import type { Podaci, Pregled } from './stanje';

export interface Stanje {
  p: Podaci;
  pr: Pregled;
}

export const StanjeKontekst = createContext<Stanje | null>(null);

export function useStanje(): Stanje {
  const s = useContext(StanjeKontekst);
  if (!s) throw new Error('useStanje used outside StanjeKontekst');
  return s;
}

/**
 * True for a moment after a screen opens. A row written just before navigating
 * (a new or finished workout) may not be in the live data yet, so screens wait before redirecting.
 */
export function useJosUcitava(ms = 1500): boolean {
  const [ceka, setCeka] = useState(true);
  useEffect(() => {
    const i = setTimeout(() => setCeka(false), ms);
    return () => clearTimeout(i);
  }, [ms]);
  return ceka;
}
