import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ligaVidjena, stoJeOtvoreno, type Otvoreno } from './lib/otvoreno';
import { usePozivnica } from './lib/pozivnica';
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

/** Whether the rank and the league are open yet (lib/otvoreno.ts). */
export function useOtvoreno(): Otvoreno {
  const { p } = useStanje();
  const ligaPrije = !!usePozivnica() || ligaVidjena();
  return useMemo(() => stoJeOtvoreno(p, ligaPrije), [p, ligaPrije]);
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
