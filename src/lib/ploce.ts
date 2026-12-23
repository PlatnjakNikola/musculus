import type { Jedinica } from '../types';
import { jedinicaZa, uKg } from './jedinice';

/** Standard gym plates, heaviest first, in kilos and in pounds. */
export const PLOCE: Record<Jedinica, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lbs: [45, 35, 25, 10, 5, 2.5] };

/** The usual bar when none is set: 20 kg, or 45 lbs. */
export const obicnaSipka = (j: Jedinica) => (j === 'lbs' ? uKg(45, 'lbs') : 20);

export interface Utovar {
  /** Plates for one side of the bar, heaviest first. */
  poStrani: number[];
  /** The total this loading actually makes; lower than asked when the plates can't make it exactly. */
  ukupno: number;
}

/** A Smith machine exercise: by its id, or by name for one of your own. */
export const jeSmith = (v: { id: string; naziv: string }) => v.id.includes('smith') || /smith/i.test(v.naziv);

/**
 * The bar under an exercise's weight: the barbell from Settings for barbell lifts, the Smith bar for Smith machine
 * lifts (once it is set), none for the rest.
 */
export function sipkaZa(v: { id: string; naziv: string; oprema: string; tip: string }, profil: { sipka?: number; smithSipka?: number }): number | null {
  if (v.tip !== 'kg') return null;
  if (jeSmith(v)) return profil.smithSipka ?? null;
  return v.oprema === 'sipka' ? profil.sipka ?? obicnaSipka(jedinicaZa(v)) : null;
}

/** Plates per side for a barbell total, greedy from the heaviest plate; bar, plates and total in the same unit. Below the bar weight there is nothing to load. */
export function ploceZaKilazu(ukupno: number, sipka = 20, ploce: number[] = PLOCE.kg): Utovar {
  let strana = Math.max(0, (ukupno - sipka) / 2);
  const poStrani: number[] = [];
  for (const p of ploce) {
    while (strana + 1e-9 >= p) {
      poStrani.push(p);
      strana -= p;
    }
  }
  return { poStrani, ukupno: Math.max(sipka, sipka + 2 * poStrani.reduce((a, b) => a + b, 0)) };
}
