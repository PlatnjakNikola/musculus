import type { OpremaPrednja } from '../../lib/pokret/opremaPrednja';
import type { PokretPrednji, PozaPrednja, UdP } from '../../lib/pokret/pozaPrednja';

/** What the movements seen from the front start from. */
export type BezRuku = Omit<PozaPrednja, 'a'>;
export const STOJI: BezRuku = { kuk: [0, 0.905], n: { c: [0.12, 0.128] } };
export const MIRNA: UdP = { k: [10, 6] };
export const P = (a: PozaPrednja, b: PozaPrednja, o: Partial<PokretPrednji> = {}): PokretPrednji => ({ pogled: 'prednji', poze: [a, b], ...o });
/** Weight over one bent leg, the other one straight. */
export function uStranu(a: (x: number, y: number) => UdP, o: Partial<PokretPrednji> = {}): PokretPrednji {
  return P({ kuk: [0, 0.905], n: { c: [0.11, 0.128] }, m: { c: [0.11, 0.128] }, a: a(0, 0.905) }, { kuk: [-0.52, 0.6], t: 4, kt: 0.9, n: { c: [0.72, 0.128] }, m: { c: [0.11, 0.128] }, a: a(-0.52, 0.6), e: a(0.52, 0.6) }, o);
}
export function bocniUpor(kut: number, o: { koljena?: boolean; b?: number } = {}): BezRuku {
  const r = (Math.PI / 180) * kut, vratY = 0.3 + 0.193 * Math.sin(r) + 0.073 * Math.cos(r);
  return { kuk: [0, vratY - 0.598 * Math.cos(r)], t: kut, b: o.b ?? 0, n: { k: [kut, kut], kr: o.koljena ? [1, 0.12] : [1, 1] }, m: { k: [-kut, -kut], kr: o.koljena ? [1, 0.12] : [1, 1] } };
}
export const PODLAKTICA_POD: UdP = { k: [0, 80], kr: [1, 0.45] };
export const GORE: UdP = { k: [180, 180] };
export const STOLICA: OpremaPrednja = { v: 'klupa', x: 0, w: 0.5, y: 0.47 };
export const SJEDI: BezRuku = { kuk: [0, 0.57], n: { k: [14, 0], kr: [0.2, 1] } };
/** Both hands on one thing at (x, y) of the picture. */
export const zajedno = (x: number, y: number, r = 0.045): Pick<PozaPrednja, 'a' | 'e'> => ({ a: { c: [-(x - r), y] }, e: { c: [x + r, y] } });
