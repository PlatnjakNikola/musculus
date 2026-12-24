import type { OpremaPrednja } from './opremaPrednja';
import type { Strana, TijeloPrednje, UdoviPrednji } from './prednji';
import type { Tocka } from './tipovi';
import { okreni, sm } from './zglobovi';

/** Lengths of the front drawing, in metres. */
const BEDRO = 0.397, GOLJENICA = 0.384, NAD = 0.246, POD = 0.262;
export const RUKA_P = NAD + POD;

/**
 * A limb seen from the front. Angles go out from the body: 0 straight down, 90 to the side, 180 up. A limb that points at
 * you looks shorter by `kr` (upper, lower part). Or a place for the hand or the ankle (x to the outside), and the joint
 * between goes out, or in with `unutra`.
 */
export interface UdP { k?: readonly [number, number]; kr?: readonly [number, number]; c?: Tocka; unutra?: number }

export interface PozaPrednja {
  /** Middle of the hips. */
  kuk: Tocka;
  /** Lean of the hips and, on top of it, of the chest and the head, to the right of the picture. */
  t?: number; b?: number; g?: number;
  /** Trunk and head as long as they look: 1 upright, less when bent towards you. */
  kt?: number; kg?: number;
  /** Shoulders up; `r2` for the picture's right one when it stays down. */
  r?: number; r2?: number;
  /** Legs and arms on the picture's left; the right ones are the same, mirrored, unless given. */
  n: UdP; m?: UdP;
  a: UdP; e?: UdP;
}

export interface PokretPrednji {
  pogled: Strana;
  poze: readonly PozaPrednja[];
  krug?: boolean;
  s?: number;
  oprema?: readonly OpremaPrednja[];
  dlan?: boolean;
  /** Arms (legs) behind the trunk instead of in front of it. */
  rukeIza?: boolean; nogeIza?: boolean;
  /** The feet are hidden: turned away, or under the hands. */
  bezStopala?: boolean;
  /** Seen from above, lying: there is no floor to stand on. */
  odozgo?: boolean;
}

const RAD = Math.PI / 180;

function ud(p: UdP, od: Tocka, s: -1 | 1, L1: number, L2: number): [Tocka, Tocka] {
  const [q1, q2] = p.kr ?? [1, 1], a = L1 * q1, b = L2 * q2;
  if (p.c) {
    const c: Tocka = [s * p.c[0], p.c[1]], dx = c[0] - od[0], dy = c[1] - od[1], D0 = Math.hypot(dx, dy) || 1e-6, D = Math.min(D0, a + b - 0.0005);
    const ux = dx / D0, uy = dy / D0, daleko = sm(0.02, 0.26, D);
    const pravo = Math.max(-a, Math.min(a, (a * a - b * b + D * D) / (2 * D)));
    const h = Math.sqrt(Math.max(0, a * a - pravo * pravo)) * (1 - 2 * (p.unutra ?? 0)) * daleko, q = D / 2 + (pravo - D / 2) * daleko;
    // The joint between bends to the outside of the body. A hand in front of the shoulder, or one that crosses its height,
    // has the elbow pointing at you, so it never jumps from one side to the other.
    const nx = -uy * s, ny = ux * s, zn = Math.tanh(3.5 * nx * s);
    return [[od[0] + ux * q + nx * h * zn, od[1] + uy * q + ny * h * zn], [od[0] + ux * D, od[1] + uy * D]];
  }
  const [k1, k2] = p.k ?? [0, 0];
  const j: Tocka = [od[0] + s * Math.sin(k1 * RAD) * a, od[1] - Math.cos(k1 * RAD) * a];
  return [j, [j[0] + s * Math.sin(k2 * RAD) * b, j[1] - Math.cos(k2 * RAD) * b]];
}

export function sloziPrednji(p: PozaPrednja): TijeloPrednje {
  const t = p.t ?? 0, b = p.b ?? 0, kt = p.kt ?? 1, plus = (a: Tocka, c: Tocka): Tocka => [a[0] + c[0], a[1] + c[1]];
  const struk = plus(p.kuk, okreni([0, 0.25 * kt], t + b * 0.35));
  const vrat = plus(struk, okreni([0, 0.348 * kt], t + b));
  const strana = (s: -1 | 1): UdoviPrednji => {
    const kuk = plus(p.kuk, okreni([s * 0.113, 0], t)), rame = plus(vrat, okreni([s * 0.193, -0.073 * kt + ((s < 0 ? p.r : p.r2 ?? p.r) ?? 0)], t + b));
    const [koljeno, glezanj] = ud(s < 0 ? p.n : p.m ?? p.n, kuk, s, BEDRO, GOLJENICA);
    const [lakat, saka] = ud(s < 0 ? p.a : p.e ?? p.a, rame, s, NAD, POD);
    return { kuk, koljeno, glezanj, rame, lakat, saka };
  };
  return { l: strana(-1), d: strana(1), zdjelica: p.kuk, struk, vrat, glava: plus(vrat, okreni([0, 0.29 * (p.kg ?? 1)], t + b + (p.g ?? 0))) };
}

const puniUd = (u: UdP): UdP => ({ ...u, kr: u.kr ?? [1, 1] });
/** Every pose with everything written out, so two poses can be mixed: what isn't said is upright, whole and symmetrical. */
export const popuniPrednji = (p: PokretPrednji): PokretPrednji => ({
  ...p,
  poze: p.poze.map((q) => ({ t: 0, b: 0, g: 0, kt: 1, kg: 1, r: 0, r2: q.r ?? 0, ...q, n: puniUd(q.n), m: puniUd(q.m ?? q.n), a: puniUd(q.a), e: puniUd(q.e ?? q.a) }))
});
