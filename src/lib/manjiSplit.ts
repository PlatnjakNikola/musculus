import { dodajDane, kljucTjedna, pocetakTjedna } from './vrijeme';

export interface PrijedlogSplita {
  /** Workouts in each of the last three weeks, oldest first. */
  tjedni: number[];
  cilj: number;
  /** Days per week to switch to. */
  dana: number;
}

/**
 * Three finished weeks in a row with fewer workouts than the plan's days: the rotation stretches out and each
 * muscle waits too long between sessions, so a split with the days that really happen fits better.
 * A week without any workout (holiday, sickness) or a rest week is not that pattern, so it stops the suggestion.
 * Only weeks that start after `od` count: when the days per week last changed, or the suggestion was turned down.
 */
export function prijedlogManjegSplita(datumi: Date[], cilj: number, sada: Date, od: Date | null, tjedniOdmora: string[] = []): PrijedlogSplita | null {
  if (cilj <= 2) return null;
  const ovaj = pocetakTjedna(sada);
  const tjedni: number[] = [];
  for (let k = 3; k >= 1; k--) {
    const tjedan = dodajDane(ovaj, -7 * k);
    if (od && pocetakTjedna(od).getTime() >= tjedan.getTime()) return null;
    const kljuc = kljucTjedna(tjedan);
    const n = datumi.filter((d) => kljucTjedna(d) === kljuc).length;
    if (n === 0 || n >= cilj || tjedniOdmora.includes(kljuc)) return null;
    tjedni.push(n);
  }
  const dana = Math.min(cilj - 1, Math.max(2, Math.round(tjedni.reduce((a, b) => a + b, 0) / tjedni.length)));
  return { tjedni, cilj, dana };
}
