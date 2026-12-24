import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { BEDRO, GLEZANJ, GOLJENICA, HVAT, NADLAKTICA, naTrupu, okreni, PODLAKTICA, slozi, smjer } from '../../lib/pokret/zglobovi';

/** Which muscles to light up is the exercise's own data; a movement only says how the body goes. */
export type Pokreti = Record<string, Pokret>;

export const RUKA = NADLAKTICA + PODLAKTICA + HVAT;
/** Straight arm down to the wrist, for a flat hand. */
export const RUKA_DLAN = NADLAKTICA + PODLAKTICA;
const TRUP = 0.522;
const RAD = Math.PI / 180;

export const plus = (a: Tocka, b: Tocka): Tocka => [a[0] + b[0], a[1] + b[1]];
const miruj: RukaPoza = { k: [0, 0] };

/** Joints of a pose before its arms are known. */
export const tijelo = (p: Omit<Poza, 'a'> & { a?: RukaPoza }) => slozi({ a: miruj, ...p });
/** A place on the body [to the front, up] from the hip, in the room. */
export const naTijelu = (p: Omit<Poza, 'a'>, m: Tocka): Tocka => naTrupu(tijelo(p).kuk, p.t, p.b ?? 0, m);
/** Where straight hanging arms end. */
export const visi = (p: Omit<Poza, 'a'>, dx = 0): Tocka => {
  const r = tijelo(p).ruka.rame;
  return [r[0] + dx, r[1] - Math.sqrt((RUKA - 0.004) ** 2 - dx * dx)];
};

/** The foot on its ball at x (y above the floor): the ankle goes up and the sole turns by s. */
export const prsti = (x: number, s: number, y = 0): { c: Tocka; s: number } => {
  // The higher the heel, the nearer to the tip of the toes the foot stands.
  const [dx, dy] = okreni([0.122 + 0.05 * Math.min(1, Math.abs(s) / 50), -0.122], -s);
  return { c: [x - dx, y - dy + 0.004], s };
};
export const ravno = (x: number, y = 0): { c: Tocka } => ({ c: [x, y + GLEZANJ] });

/** Shin angle and a place for the shoulder; the hip goes to the back. For lifts from the floor. */
export function prekoRamena(goljenica: number, rame: Tocka, x = 0): Pick<Poza, 'n' | 't' | 'glezanj'> {
  const g: Tocka = [x, GLEZANJ];
  const k = plus(g, [-smjer(goljenica)[0] * GOLJENICA, -smjer(goljenica)[1] * GOLJENICA]);
  const dx = rame[0] - k[0], dy = rame[1] - k[1];
  const D = Math.min(Math.hypot(dx, dy), BEDRO + TRUP - 0.001);
  const smj = Math.atan2(dx, dy) / RAD;
  const q = Math.acos((BEDRO ** 2 + D * D - TRUP ** 2) / (2 * BEDRO * D)) / RAD;
  const w = Math.acos((TRUP ** 2 + D * D - BEDRO ** 2) / (2 * TRUP * D)) / RAD;
  // From the knee up to the hip the thigh leans to the back, from the hip up the trunk leans to the front.
  return { glezanj: g, n: { k: [q - smj, goljenica] }, t: smj + w };
}

/** Lean at which a load on the trunk [front, up] stays over the middle of the foot. */
export function ravnoteza(k: readonly [number, number], teret: Tocka, x = 0.055): number {
  const hx = -smjer(k[1])[0] * GOLJENICA - smjer(k[0])[0] * BEDRO;
  let lo = -20, hi = 80;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (hx + okreni(teret, m)[0] < x) lo = m;
    else hi = m;
  }
  return lo;
}

/** What is carried, and how the arms hold it. */
export interface Teret { a: RukaPoza; o: readonly Oprema[]; na?: Tocka; /** Lean at the bottom of a squat when the load isn't what decides it. */ nagib?: number }
export const NA_LEDJIMA: Teret = { na: [-0.1, 0.535], a: { c: [-0.1, 0.535], trup: true, z: 0.35, l: [-0.1, -1, 0.1] }, o: [{ v: 'sipka', trup: [-0.1, 0.535] }] };
/** The bar on the front of the shoulders, the elbows up in front of it. */
export const PREDNJI: Teret = { nagib: 17, na: [0.085, 0.5], a: { c: [0.07, 0.56], trup: true, z: 0.3, l: [1, 0.2, -0.45] }, o: [{ v: 'sipka', trup: [0.075, 0.55] }] };
export const ZERCHER: Teret = { nagib: 27, na: [0.2, 0.27], a: { c: [0.2, 0.46], trup: true, z: 0.1, l: [0.35, -1, 0.1] }, o: [{ v: 'sipka', trup: [0.185, 0.27] }] };
export const IZNAD: Teret = { na: [-0.02, 1.09], a: { c: [-0.02, 1.1], trup: true, z: 0.42, l: [0, 0, 1] }, o: [{ v: 'sipka' }] };
export const UZ_TIJELO: Teret = { nagib: 34, na: [0.02, 0.3], a: { k: [0, 3] }, o: [{ v: 'bucica', uz: true, kut: 0 }] };
export const UZ_TIJELO_GIRJE: Teret = { nagib: 34, na: [0.02, 0.3], a: { k: [0, 3] }, o: [{ v: 'girja' }] };
export const GOBLET: Teret = { nagib: 25, na: [0.15, 0.4], a: { c: [0.19, 0.4], trup: true, z: 0.06, l: [0.1, -1, 0.25] }, o: [{ v: 'bucica', uz: true, jedna: true, kut: 90 }] };
export const GOBLET_GIRJA: Teret = { nagib: 25, na: [0.15, 0.4], a: { c: [0.19, 0.45], trup: true, z: 0.06, l: [0.1, -1, 0.25] }, o: [{ v: 'girja', jedna: true }] };
/** One end of each dumbbell on the shoulder, the elbows in front. */
export const NA_RAMENIMA: Teret = { nagib: 19, na: [0.08, 0.5], a: { c: [0.09, 0.6], trup: true, z: 0.22, l: [1, -0.75, 0] }, o: [{ v: 'bucica', uz: true, kut: 8 }] };
export const NA_RAMENIMA_GIRJE: Teret = { nagib: 19, na: [0.08, 0.5], a: { c: [0.115, 0.5], trup: true, z: 0.2, l: [0.4, -1, 0.1] }, o: [{ v: 'girja', kut: 'polica', r: 0.085 }] };
/** Arms straight out to the front, for balance. */
export const NAPRIJED: Teret = { nagib: 36, na: [0.12, 0.36], a: { k: [84, 88], dlan: true }, o: [] };
export const NA_KUKOVIMA: Teret = { nagib: 34, na: [0.02, 0.3], a: { c: [0.05, 0.1], trup: true, z: 0.17, l: [-0.7, 0, 1], dlan: true, s: 30 }, o: [] };
export const NA_PRSIMA: Teret = { nagib: 34, na: [0.1, 0.36], a: { c: [0.13, 0.46], trup: true, z: 0.05, l: [0.2, -1, 0.3], dlan: true, s: 170 }, o: [] };

export const spoji = (...o: Oprema[][]): Oprema[] => o.flat();

/** Kneeling: the shin and the top of the foot on the floor. */
export const KLEK = { k: [0, -90], s: -166 } as const;
export const KLEK_Y = 0.456;
/** Where the ankle rests when kneeling with the knee at x. */
export const gleznjevi = (x: number): Tocka => [x - GOLJENICA, 0.06];

/** On the back with the shoulders at height y and the hip at height hy: how the trunk lies, the head flat. */
export function mostTrup(hy: number, y = 0.125): Pick<Poza, 'kuk' | 't' | 'g'> {
  const k = Math.asin(Math.max(-1, Math.min(1, (y - hy) / TRUP)));
  return { kuk: [TRUP * Math.cos(k), hy], t: -90 + k / RAD, g: Math.max(0, -k / RAD) };
}

/** Stops for a moment in one of the poses: the last one, unless said otherwise. */
export const stanka = (p: Pokret, s: number, i = p.poze.length - 1): Pokret => ({ ...p, poze: [...p.poze.slice(0, i + 1), ...p.poze.slice(i)], s });
