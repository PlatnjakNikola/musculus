import { imeIOprema } from '../lib/format';
import type { Vjezba } from '../types';

/** An exercise by its name alone. What it's done with stands in the small line under it, and is read out with the name. */
export function ImeVjezbe({ v }: { v: Pick<Vjezba, 'naziv' | 'vlastita'> }) {
  const [ime, oprema] = imeIOprema(v);
  return <>{ime}{oprema && <span className="sr"> ({oprema})</span>}</>;
}
