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

/** An exercise with the short bent EZ bar. */
const jeEz = (v: { id: string; naziv: string }) => /(^|_)ez(_|$)/.test(v.id) || /\bez\b/i.test(v.naziv);

/** The bars that weigh different: the usual barbell, a Smith machine's and the EZ bar. */
export type VrstaSipke = 'obicna' | 'smith' | 'ez';
/** Where each one's weight is kept, in the profile for every workout and in a workout for that one only. */
export const POLJE_SIPKE = { obicna: 'sipka', smith: 'smithSipka', ez: 'ezSipka' } as const;
export type Sipke = { sipka?: number; smithSipka?: number; ezSipka?: number };

export function vrstaSipke(v: { id: string; naziv: string; oprema: string; tip: string }): VrstaSipke | null {
  if (v.tip !== 'kg') return null;
  if (jeSmith(v)) return 'smith';
  return v.oprema !== 'sipka' ? null : jeEz(v) ? 'ez' : 'obicna';
}

/** What a bar usually weighs, in kilos: 20 kg or 45 lbs, an EZ bar 10 kg or 20 lbs. */
export const cestaSipka = (vrsta: VrstaSipke, j: Jedinica) => (vrsta === 'ez' ? (j === 'lbs' ? uKg(20, 'lbs') : 10) : obicnaSipka(j));

/**
 * The bar under an exercise's weight: this workout's when it was changed for it, else the one from Settings. The barbell
 * and the EZ bar have their usual weight until told otherwise; a Smith machine's can be anything, so it's null until asked.
 */
export function sipkaZa(v: Parameters<typeof vrstaSipke>[0], profil: Sipke, trening?: Sipke): number | null {
  const vrsta = vrstaSipke(v);
  if (!vrsta) return null;
  const polje = POLJE_SIPKE[vrsta];
  return trening?.[polje] ?? profil[polje] ?? (vrsta === 'smith' ? null : cestaSipka(vrsta, jedinicaZa(v)));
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
