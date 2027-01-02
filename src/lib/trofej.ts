import type { Spol, Standard } from '../types';
import { PRAGOVI, RELATIVNI } from './rang';
import { prevedi } from './jezik';

type Lift = 'bench' | 'squat' | 'deadlift' | 'ohp' | 'pullups';
export const TROFEJ_VJEZBE: Lift[] = ['bench', 'squat', 'deadlift', 'ohp', 'pullups'];
export const TROFEJ_NAZIVI: Record<Lift, string> = { bench: 'Bench', squat: 'Squat', deadlift: 'Deadlift', ohp: 'Overhead press', pullups: 'Pull-ups' };

/**
 * "Solid" and "brutal" for men after 1, 2 and 3 years of training,
 * as bodyweight ratios (pull-ups in reps). Brutal is roughly the top 5 %,
 * based on the Outlift and Stronger by Science lifter surveys.
 */
const MUSKI: Record<1 | 2 | 3, Record<Lift, [number, number]>> = {
  1: { bench: [0.9, 1.25], squat: [1.15, 1.75], deadlift: [1.5, 2.1], ohp: [0.6, 0.8], pullups: [5, 12] },
  2: { bench: [1.0, 1.4], squat: [1.4, 2.0], deadlift: [1.75, 2.4], ohp: [0.7, 0.9], pullups: [8, 16] },
  3: { bench: [1.15, 1.5], squat: [1.5, 2.2], deadlift: [1.9, 2.6], ohp: [0.75, 1.0], pullups: [10, 20] }
};

function prag(godina: 1 | 2 | 3, lift: Lift, spol: Spol): [number, number] {
  const [s, b] = MUSKI[godina][lift];
  if (spol === 'm') return [s, b];
  const omjer = PRAGOVI.z[lift][1] / PRAGOVI.m[lift][1];
  return [s * omjer, b * omjer];
}

export interface Trofej {
  godina: 1 | 2 | 3;
  zvjezdice: 0 | 1 | 2 | 3;
  solidno: Lift[];
  brutalno: Lift[];
  /** Kilograms (or reps) per lift for this year's levels, for display. */
  ciljevi: Record<Lift, [number, number]>;
}

export function trofej(godina: 1 | 2 | 3, najbolje: Partial<Record<Standard, number>>, kilaza: number | null, spol: Spol): Trofej {
  const solidno: Lift[] = [];
  const brutalno: Lift[] = [];
  const ciljevi = {} as Record<Lift, [number, number]>;
  for (const lift of TROFEJ_VJEZBE) {
    const [s, b] = prag(godina, lift, spol);
    const relativni = RELATIVNI.includes(lift);
    ciljevi[lift] = relativni && kilaza ? [s * kilaza, b * kilaza] : [s, b];
    const v = najbolje[lift];
    if (v === undefined) continue;
    const omjer = relativni ? (kilaza ? v / kilaza : 0) : v;
    if (omjer >= s) solidno.push(lift);
    if (omjer >= b) brutalno.push(lift);
  }
  let zvjezdice: Trofej['zvjezdice'] = 0;
  if (solidno.length >= 3) zvjezdice = 1;
  if (solidno.length === TROFEJ_VJEZBE.length) zvjezdice = 2;
  if (brutalno.length >= 3) zvjezdice = 3;
  return { godina, zvjezdice, solidno, brutalno, ciljevi };
}

export const OPIS_ZVJEZDICA = [prevedi('No stars this time'), prevedi('Solid in 3 of 5 lifts'), prevedi('Solid in all 5 lifts'), prevedi('Brutal in at least 3 of 5 lifts')] as const;

/**
 * The year of training that just ended and has no badge yet, or null. Only years that ended here count: someone who
 * came with two years behind them gets their first one at the end of the third.
 */
export function godinaZaZnacku(staz: number, stazPrije: number, imaju: Iterable<string>): number | null {
  const n = Math.floor(staz / 12);
  if (n < 1 || n <= Math.floor(stazPrije / 12)) return null;
  for (const id of imaju) if (id.startsWith(`godina_${n}_`)) return null;
  return n;
}

/** The badge's id carries its year and stars, so it stays exactly what was earned. */
export const idZnackeGodine = (godina: number, zvjezdice: number) => `godina_${godina}_${zvjezdice}`;

/** The year of training you are in: the first 12 months aim at the year-1 trophy, and so on. */
export function godinaTrofeja(stazMjeseci: number): 1 | 2 | 3 {
  if (stazMjeseci < 12) return 1;
  if (stazMjeseci < 24) return 2;
  return 3;
}
