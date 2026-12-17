import type { Spol, Standard } from '../types';

export const RANGOVI = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'emerald', 'master', 'legend', 'mythic'] as const;
export type Rang = (typeof RANGOVI)[number];

export const RANG_NAZIVI: Record<Rang, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  emerald: 'Emerald',
  master: 'Master',
  legend: 'Legend',
  mythic: 'Mythic'
};

const STUPNJEVI = ['I', 'II', 'III'];

/** Bodyweight-relative standards; the rest (pull-ups, plank) are absolute counts. */
export const RELATIVNI: Standard[] = ['bench', 'squat', 'deadlift', 'ohp', 'row'];

/**
 * Entry thresholds for Silver, Gold, Platinum, Diamond, Emerald and Master; Legend and Mythic continue the last step
 * (see `doMitskog`).
 * Bronze starts at zero. Ratios are estimated 1RM divided by bodyweight,
 * pull-ups are reps, plank is seconds. Calibrated from public standards
 * (Jeff Nippard, Strength Level); treat as a starting point.
 */
export const PRAGOVI: Record<Spol, Record<Standard, number[]>> = {
  m: {
    bench: [0.75, 1.0, 1.25, 1.5, 1.75, 2.0],
    squat: [1.0, 1.25, 1.5, 2.0, 2.5, 2.75],
    deadlift: [1.25, 1.5, 2.0, 2.5, 3.0, 3.25],
    ohp: [0.45, 0.6, 0.75, 0.9, 1.05, 1.2],
    row: [0.6, 0.8, 1.0, 1.2, 1.4, 1.6],
    pullups: [1, 5, 10, 15, 20, 25],
    plank: [30, 60, 90, 120, 150, 180]
  },
  z: {
    bench: [0.4, 0.55, 0.75, 0.9, 1.05, 1.2],
    squat: [0.75, 1.0, 1.25, 1.5, 1.85, 2.1],
    deadlift: [1.0, 1.25, 1.5, 1.9, 2.3, 2.6],
    ohp: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
    row: [0.4, 0.55, 0.7, 0.85, 1.0, 1.15],
    pullups: [1, 3, 6, 9, 12, 15],
    plank: [30, 60, 90, 120, 150, 180]
  }
};

/** Estimated one-rep max (Epley). Sets above 10 reps are too unreliable to count. */
export function procjena1RM(kg: number, ponavljanja: number): number | null {
  if (!(kg > 0) || !(ponavljanja >= 1) || ponavljanja > 10) return null;
  if (ponavljanja === 1) return kg;
  return kg * (1 + ponavljanja / 30);
}

/** Masters-style age allowance: from 40 the result is scaled up a little each year. */
export function dobniKoeficijent(dob: number): number {
  if (dob <= 40) return 1;
  return Math.min(1.5, 1 + 0.012 * (dob - 40));
}

/**
 * Threshold lists are written for Silver to Master (six values). Legend and Mythic, the two rarest ranks, continue the
 * last step twice, so every standard (lifts, muscles, cardio) reaches them the same way.
 */
export function doMitskog(pragovi: number[]): number[] {
  if (pragovi.length !== 6) return pragovi;
  const korak = pragovi[5] - pragovi[4];
  return [...pragovi, pragovi[5] + korak, pragovi[5] + 2 * korak];
}

/** Highest score: nine ranks of three steps, just under 27. */
export const NAJVISE_BODOVA = RANGOVI.length * 3;

/**
 * Continuous score from 0 to just under 27.
 * Every 3 points is one rank, every point one step (I, II, III).
 */
export function bodovi(vrijednost: number, pragoviSest: number[]): number {
  const pragovi = doMitskog(pragoviSest);
  if (!(vrijednost > 0)) return 0;
  if (vrijednost < pragovi[0]) return (3 * vrijednost) / pragovi[0];
  for (let i = 0; i < pragovi.length - 1; i++) {
    if (vrijednost < pragovi[i + 1]) {
      return 3 * (i + 1) + (3 * (vrijednost - pragovi[i])) / (pragovi[i + 1] - pragovi[i]);
    }
  }
  const vrh = pragovi[pragovi.length - 1];
  // Mythic II at +5 %, Mythic III at +10 % above the Mythic threshold.
  return 3 * pragovi.length + Math.min(2.999, (vrijednost - vrh) / (vrh * 0.05));
}

/** Inverse of `bodovi`: the value needed to reach a given score. */
export function vrijednostZaBodove(b: number, pragoviSest: number[]): number {
  const pragovi = doMitskog(pragoviSest);
  if (b <= 0) return 0;
  if (b < 3) return (b / 3) * pragovi[0];
  const i = Math.floor(b / 3) - 1;
  if (i < pragovi.length - 1) {
    const ostatak = b - 3 * (i + 1);
    return pragovi[i] + (ostatak / 3) * (pragovi[i + 1] - pragovi[i]);
  }
  const vrh = pragovi[pragovi.length - 1];
  return vrh + (b - 3 * pragovi.length) * vrh * 0.05;
}

export interface RangInfo {
  rang: Rang;
  stupanj: number; // 0, 1, 2
  bodovi: number;
  naziv: string; // "Gold II"
  /** 0..1 progress toward the next step. */
  napredak: number;
}

export function rangIzBodova(b: number): RangInfo {
  const ogranicen = Math.max(0, Math.min(NAJVISE_BODOVA - 0.001, b));
  const idx = Math.min(RANGOVI.length - 1, Math.floor(ogranicen / 3));
  const stupanj = Math.min(2, Math.floor(ogranicen - idx * 3));
  const rang = RANGOVI[idx];
  return {
    rang,
    stupanj,
    bodovi: ogranicen,
    naziv: `${RANG_NAZIVI[rang]} ${STUPNJEVI[stupanj]}`,
    napredak: ogranicen - Math.floor(ogranicen)
  };
}

/** Score for one result against a standard, adjusted for bodyweight and age. */
export function bodoviZaStandard(
  standard: Standard,
  vrijednost: number,
  spol: Spol,
  kilaza: number | null,
  dob: number
): number | null {
  const koef = dobniKoeficijent(dob);
  if (RELATIVNI.includes(standard)) {
    if (!kilaza || kilaza <= 0) return null;
    return bodovi((vrijednost / kilaza) * koef, PRAGOVI[spol][standard]);
  }
  return bodovi(vrijednost * koef, PRAGOVI[spol][standard]);
}

/** Value of the standard lift needed for a target score (kg for relative standards). */
export function potrebnoZaBodove(
  standard: Standard,
  ciljBodovi: number,
  spol: Spol,
  kilaza: number | null,
  dob: number
): number | null {
  const koef = dobniKoeficijent(dob);
  const v = vrijednostZaBodove(ciljBodovi, PRAGOVI[spol][standard]) / koef;
  if (RELATIVNI.includes(standard)) {
    if (!kilaza) return null;
    return v * kilaza;
  }
  return v;
}

/** Bodyweight-adjusted powerlifting score (DOTS) for the league's strength table. */
export function dots(zbrojKg: number, kilaza: number, spol: Spol): number {
  const k = spol === 'm'
    ? { a: -0.000001093, b: 0.0007391293, c: -0.1918759221, d: 24.0900756, e: -307.75076, min: 40, max: 210 }
    : { a: -0.0000010706, b: 0.0005158568, c: -0.1126655495, d: 13.6175032, e: -57.96288, min: 40, max: 150 };
  const t = Math.max(k.min, Math.min(k.max, kilaza));
  const nazivnik = k.a * t ** 4 + k.b * t ** 3 + k.c * t ** 2 + k.d * t + k.e;
  return (zbrojKg * 500) / nazivnik;
}
