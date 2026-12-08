/** Standard gym plates in kg, heaviest first. */
export const PLOCE = [25, 20, 15, 10, 5, 2.5, 1.25];

export interface Utovar {
  /** Plates for one side of the bar, heaviest first. */
  poStrani: number[];
  /** The total this loading actually makes; lower than asked when the plates can't make it exactly. */
  ukupno: number;
}

/** Plates per side for a barbell total, greedy from the heaviest plate. Below the bar weight there is nothing to load. */
export function ploceZaKilazu(ukupno: number, sipka = 20, ploce: number[] = PLOCE): Utovar {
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
