import { tockeBok } from './bok';
import { opsegOpreme } from './oprema';
import type { Oprema } from './tipovi';
import type { Tijelo } from './zglobovi';

export interface Okvir { x0: number; x1: number; y0: number; y1: number }

/** The room a body takes from the side, with what it uses and the floor. */
export function okvirBok(z: Tijelo, oprema: readonly Oprema[]): Okvir {
  const o: Okvir = { x0: Infinity, x1: -Infinity, y0: 0, y1: -Infinity };
  for (const [x, y] of [...tockeBok(z), ...opsegOpreme(z, oprema)]) {
    if (x < o.x0) o.x0 = x;
    if (x > o.x1) o.x1 = x;
    if (y < o.y0) o.y0 = y;
    if (y > o.y1) o.y1 = y;
  }
  return o;
}
