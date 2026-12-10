import type { Vjezba } from '../types';

export interface ZagrijavajucaSerija {
  kg: number;
  ponavljanja: number;
}

/** The ramp before the first working set: 10 reps at 40 %, 5 at 60 %, 3 at 80 % of the working weight. */
const RAMPA = [[0.4, 10], [0.6, 5], [0.8, 3]] as const;

/** The general warm-up and joint mobility the app suggests; each user can write their own in Settings. */
export const PREDLOZENO_ZAGRIJAVANJE = '5 min on a bike, treadmill or brisk walk';
export const PREDLOZENO_RAZGIBAVANJE = [
  'Neck: slow circles, 5 each way',
  'Shoulders: big arm circles, 10 forward and 10 back',
  'Elbows and wrists: circles, 10 each way',
  'Hips: standing hip circles, 10 each way',
  'Knees: gentle circles, then 10 slow half squats',
  'Ankles: circles, 10 each way on each foot'
];

/**
 * Warm-up sets for a working weight, rounded down to a step that exists (bar, plates, dumbbells) and never
 * below the empty bar. Sets that would repeat a weight are dropped, and a weight too light to ramp gets none.
 */
export function zagrijavajuce(radnaKg: number, korak: number, najmanje = korak): ZagrijavajucaSerija[] {
  if (!(radnaKg > najmanje + korak)) return [];
  const serije: ZagrijavajucaSerija[] = [];
  for (const [udio, ponavljanja] of RAMPA) {
    const kg = Math.max(najmanje, Math.floor((radnaKg * udio) / korak) * korak);
    if (kg >= radnaKg || serije.some((s) => s.kg === kg)) continue;
    serije.push({ kg, ponavljanja });
  }
  return serije;
}

/**
 * Every compound lift with weight (bench, every squat, deadlifts, presses, rows, leg press) gets its warm-up sets
 * before the first working set, every time, even when an earlier lift already worked the same muscles.
 */
export const obaveznoZagrijavanje = (v: Vjezba): boolean => !!v.standard && v.tip === 'kg';
