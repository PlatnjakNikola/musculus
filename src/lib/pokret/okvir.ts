import { pomakDaljih, tockeBok } from './bok';
import { opsegOpreme } from './oprema';
import type { Pokret, Tocka } from './tipovi';
import { pozaU, slozi } from './zglobovi';

export interface Okvir { x0: number; x1: number; y0: number; y1: number; daleko: Tocka }

/** The room a movement takes from its first to its last pose, with what it uses and the floor. */
export function okvirPokreta(p: Pokret): Okvir {
  const o: Okvir = { x0: Infinity, x1: -Infinity, y0: 0, y1: -Infinity, daleko: pomakDaljih(p.poze[0].t) };
  for (let i = 0; i < (p.poze.length > 1 ? 12 : 1); i++) {
    const z = slozi(pozaU(p, p.krug ? i / 12 : i / 22));
    for (const [x, y] of [...tockeBok(z), ...opsegOpreme(z, p.oprema ?? [])]) {
      if (x < o.x0) o.x0 = x;
      if (x > o.x1) o.x1 = x;
      if (y < o.y0) o.y0 = y;
      if (y > o.y1) o.y1 = y;
    }
  }
  return o;
}
