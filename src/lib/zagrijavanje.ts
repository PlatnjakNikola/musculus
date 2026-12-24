
import type { Vjezba } from '../types';
import { cisto } from './jedinice';

export interface ZagrijavajucaSerija {
  kg: number;
  ponavljanja: number;
}

/** The ramp before the first working set: 10 reps at 40 %, 5 at 60 %, 3 at 80 % of the working weight. */
export const RAMPA = [[0.4, 10], [0.6, 5], [0.8, 3]] as const;

const i = (dijelovi: string[]) => `${dijelovi.slice(0, -1).join(', ')} and ${dijelovi.at(-1)}`;
/** The ramp in words: "40%, 60% and 80% of today's working weight, for 10, 5 and 3 reps". */
export const opisRampe = () => `${i(RAMPA.map(([u]) => `${Math.round(u * 100)}%`))} of today's working weight, for ${i(RAMPA.map(([, n]) => String(n)))} reps`;
/** The ramp in one short line: "40% × 10 · 60% × 5 · 80% × 3". */
export const kratkaRampa = () => RAMPA.map(([u, n]) => `${Math.round(u * 100)}% × ${n}`).join(' · ');

/** A compound lift with a weight: the first one of a workout is worth ramping up to. */
export const jeSlozena = (v: Vjezba) => v.tip === 'kg' && !v.raspon && !v.istezanje && v.misic !== 'kardio'
  && (['potisak', 'vuca', 'noge', 'kuk', 'iznad'] as string[]).includes(v.kategorija);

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
    const kg = cisto(Math.max(najmanje, Math.floor((radnaKg * udio) / korak + 1e-6) * korak));
    if (kg >= radnaKg || serije.some((s) => s.kg === kg)) continue;
    serije.push({ kg, ponavljanja });
  }
  return serije;
}

/**
 * What is left of the ramp after the warm-up sets already done. Each one takes away the row it was, whichever was ticked
 * first; one with a weight or reps of its own stands for the first row left.
 */
export function preostalaRampa(rampa: ZagrijavajucaSerija[], odradene: { kg?: number; ponavljanja?: number }[]): ZagrijavajucaSerija[] {
  const ostaje = [...rampa];
  const svoje = odradene.filter((s) => {
    const i = ostaje.findIndex((z) => z.kg === s.kg && z.ponavljanja === s.ponavljanja);
    if (i >= 0) ostaje.splice(i, 1);
    return i < 0;
  });
  return ostaje.slice(svoje.length);
}
