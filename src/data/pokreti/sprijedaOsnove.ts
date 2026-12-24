import type { OpremaPrednja } from '../../lib/pokret/opremaPrednja';
import { sloziPrednji, type PokretPrednji, type PozaPrednja, type UdP } from '../../lib/pokret/pozaPrednja';
import type { Tocka } from '../../lib/pokret/tipovi';
import { okreni } from '../../lib/pokret/zglobovi';

/** What the movements seen from the front start from. */
export type BezRuku = Omit<PozaPrednja, 'a'>;
export const STOJI: BezRuku = { kuk: [0, 0.905], n: { c: [0.12, 0.128] } };
export const MIRNA: UdP = { k: [10, 6] };
export const P = (a: PozaPrednja, b: PozaPrednja, o: Partial<PokretPrednji> = {}): PokretPrednji => ({ pogled: 'prednji', poze: [a, b], ...o });
/** Weight over one bent leg, its knee over the foot; the other leg stays straight where it stood. */
export function uStranu(a: (x: number, y: number) => UdP, o: Partial<PokretPrednji> = {}): PokretPrednji {
  const m = { c: [0.17, 0.128] as const };
  return {
    pogled: 'prednji', ...o,
    poze: [
      // Feet together on the side of the leg that stays.
      { kuk: [0.08, 0.9], n: { c: [0.02, 0.128] }, m, a: a(0.08, 0.9), e: a(-0.08, 0.9) },
      { kuk: [-0.31, 0.808], t: 2, kt: 0.97, n: { c: [0.5, 0.19], kr: [0.84, 0.97] }, m, a: a(-0.31, 0.808), e: a(0.31, 0.808) },
      { kuk: [-0.55, 0.6], t: 4, kt: 0.9, n: { c: [0.76, 0.128], kr: [0.5, 0.92] }, m, a: a(-0.55, 0.6), e: a(0.55, 0.6) }
    ]
  };
}
/** On one forearm and the edge of the foot (or the knee), the body one line and the legs on top of each other. */
export function bocniUpor(kut: number, o: { koljena?: boolean; b?: number } = {}): BezRuku {
  const r = (Math.PI / 180) * kut, vratY = 0.3 + 0.193 * Math.sin(r) + 0.073 * Math.cos(r), kr: [number, number] = o.koljena ? [1, 0.04] : [1, 1];
  return { kuk: [0, vratY - 0.598 * Math.cos(r)], t: kut, b: o.b ?? 0, n: { k: [kut - (o.koljena ? 11 : 9), kut - (o.koljena ? 11 : 9)], kr }, m: { k: [-kut, -kut], kr } };
}
/** The hips of a side plank sink towards the floor; the forearm and the feet stay where they are. Both ends of the movement. */
export function bokDolje(p: BezRuku, dolje: number, b: number): [BezRuku, BezRuku] {
  const g = sloziPrednji({ ...p, a: { k: [0, 0] } }), vrat = (kuk: Tocka, t: number): Tocka => { const z = okreni([0, 0.25], t + b * 0.35), w = okreni([0, 0.348], t + b); return [kuk[0] + z[0] + w[0], kuk[1] + z[1] + w[1]]; };
  const y = p.kuk[1] - dolje;
  let lo = 40, hi = 150;
  for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (vrat([0, y], t)[1] > g.vrat[1]) lo = t; else hi = t; }
  const kuk: Tocka = [g.vrat[0] - vrat([0, y], lo)[0], y];
  const noge = { n: { c: [-g.l.glezanj[0], g.l.glezanj[1]], unutra: 0.5 }, m: { c: [g.d.glezanj[0], g.d.glezanj[1]], unutra: 0.5 } } as const;
  return [{ ...p, ...noge }, { kuk, t: lo, b, ...noge }];
}
export const PODLAKTICA_POD: UdP = { k: [0, 80], kr: [1, 0.45] };
export const GORE: UdP = { k: [180, 180] };
export const STOLICA: OpremaPrednja = { v: 'klupa', x: 0, w: 0.5, y: 0.47 };
export const SJEDI: BezRuku = { kuk: [0, 0.57], n: { k: [14, 0], kr: [0.2, 1] } };
/** Both hands on one thing at (x, y) of the picture. */
export const zajedno = (x: number, y: number, r = 0.045): Pick<PozaPrednja, 'a' | 'e'> => ({ a: { c: [-(x - r), y] }, e: { c: [x + r, y] } });
