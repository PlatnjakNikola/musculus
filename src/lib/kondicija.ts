import type { Spol, TipTesta } from '../types';
import { bodovi } from './rang';

/**
 * Silver to Champion entry values for age 20 to 30.
 * Runs in seconds (lower is better, from Running Level's Beginner to Elite),
 * push-ups in reps (ACSM norms). Champion is our own estimate.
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
  milja: '1 milja (1609 m)',
  '5km': '5 km',
  sklekovi: 'Sklekovi do otkaza'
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

export function formatVrijeme(sekunde: number): string {
  const s = Math.round(sekunde);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}

/** Accepts "25:40", "1:02:10" or plain seconds. */
export function parseVrijeme(tekst: string): number | null {
  const t = tekst.trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  const dijelovi = t.split(':').map((d) => Number(d));
  if (dijelovi.some((d) => !Number.isFinite(d))) return null;
  return dijelovi.reduce((acc, d) => acc * 60 + d, 0);
}
