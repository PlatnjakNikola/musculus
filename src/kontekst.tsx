import { createContext, useContext } from 'react';
import type { Podaci, Pregled } from './stanje';

export interface Stanje {
  p: Podaci;
  pr: Pregled;
}

export const StanjeKontekst = createContext<Stanje | null>(null);

export function useStanje(): Stanje {
  const s = useContext(StanjeKontekst);
  if (!s) throw new Error('useStanje izvan StanjeKontekst');
  return s;
}
