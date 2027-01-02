import type { Spol, TipTesta } from '../types';
import { bodovi } from './rang';
import { prevedi } from './jezik';

/**
 * Rookie to Titan entry values for age 20 to 30.
 * Runs in seconds (lower is better, from Running Level's Beginner to Elite),
 * push-ups in reps (ACSM norms). Titan is our own estimate.
 */
const PRAGOVI: Record<Spol, Record<TipTesta, number[]>> = {
  m: {
    milja: [565, 468, 397, 346, 308, 285],
    '5km': [1889, 1579, 1351, 1184, 1060, 990],
    sklekovi: [20, 24, 30, 39, 47, 60]
  },
  z: {
    milja: [640, 540, 464, 408, 365, 330],
    '5km': [2127, 1808, 1567, 1384, 1247, 1140],
    sklekovi: [7, 10, 15, 21, 28, 36]
  }
};

export const TEST_NAZIVI: Record<TipTesta, string> = {
  milja: prevedi('1 mile (1609 m)'),
  '5km': '5 km',
  sklekovi: prevedi('Max push-ups')
};

/** Running times are allowed to get a little slower with age. */
function dobniFaktorTrcanja(dob: number): number {
  if (dob <= 30) return 1;
  if (dob <= 40) return 1 + 0.004 * (dob - 30);
  return 1.04 + 0.008 * (dob - 40);
}

function dobniFaktorSklekova(dob: number): number {
  if (dob <= 30) return 1;
  return Math.max(0.5, 1 - 0.012 * (dob - 30));
}

/** The result a rank starts at, for the person's age: seconds for a run, reps for push-ups. Rookie is 1. */
export function granicaTesta(tip: TipTesta, spol: Spol, dob: number, rang: number): number {
  const p = PRAGOVI[spol][tip][rang - 1];
  return tip === 'sklekovi' ? Math.ceil(p * dobniFaktorSklekova(dob)) : Math.floor(p * dobniFaktorTrcanja(dob));
}

export function bodoviTesta(tip: TipTesta, vrijednost: number, spol: Spol, dob: number): number {
  if (!(vrijednost > 0)) return 0;
  if (tip === 'sklekovi') {
    const pragovi = PRAGOVI[spol].sklekovi.map((p) => p * dobniFaktorSklekova(dob));
    return bodovi(vrijednost, pragovi);
  }
  // Lower time is better: score the speed (1 / time) against speed thresholds.
  const pragovi = PRAGOVI[spol][tip].map((p) => 1 / (p * dobniFaktorTrcanja(dob)));
  return bodovi(1 / vrijednost, pragovi);
}


/** Reads a run time: "25:40", "1:02:10", or whole minutes like "25". Returns seconds. */
export function parseVrijeme(tekst: string): number | null {
  const t = tekst.trim();
  if (/^\d{1,3}$/.test(t)) return Number(t) * 60;
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/.exec(t);
  if (!m || Number(m[3]) >= 60 || (m[1] !== undefined && Number(m[2]) >= 60)) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** Catches typos before they turn into a rank: nobody runs faster than the world record. */
export function provjeriTest(tip: TipTesta, vrijednost: number | null | undefined): string | null {
  if (!vrijednost || !(vrijednost > 0)) return tip === 'sklekovi' ? prevedi('Enter the number of push-ups.') : prevedi('Enter the time as minutes:seconds, e.g. 25:40.');
  if (tip === 'sklekovi') return vrijednost <= 200 && Number.isInteger(vrijednost) ? null : prevedi('Check the number of push-ups.');
  const [min, max] = tip === 'milja' ? [220, 1800] : [750, 5400];
  return vrijednost >= min && vrijednost <= max ? null : prevedi('That time isn\'t possible, check it.');
}
