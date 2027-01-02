import type { Serija } from '../types';

export interface RepRekord {
  ponavljanja: number;
  kg: number;
  datum: string;
  /** Done for exactly this many reps; otherwise implied by a set with more reps at the same weight or more. */
  tocno: boolean;
}

/**
 * Best weight for 1 to 12 reps: a set of 8 at 80 kg also proves 80 kg for 1 to 7 reps.
 * Warm-ups, drop sets and another machine don't count; rep counts with nothing at or above them stay out.
 */
export function rekordiPoPonavljanjima(serije: Serija[], doPonavljanja = 12): RepRekord[] {
  const radne = serije.filter((s) => !s.zagrijavanje && !s.drop && !s.drugaSprava && (s.kg ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  const r: RepRekord[] = [];
  for (let n = 1; n <= doPonavljanja; n++) {
    let najbolja: Serija | undefined;
    for (const s of radne) {
      if (s.ponavljanja! < n) continue;
      if (!najbolja || s.kg! > najbolja.kg! || (s.kg === najbolja.kg && s.datum < najbolja.datum)) najbolja = s;
    }
    if (najbolja) r.push({ ponavljanja: n, kg: najbolja.kg!, datum: najbolja.datum, tocno: najbolja.ponavljanja === n });
  }
  return r;
}

/** Rep counts that share one best set as one row: 100 kg for 6 is the best for 1 to 6, not six times the same line. */
export function poSerijama(rekordi: RepRekord[]): { od: number; do: number; kg: number; datum: string }[] {
  const r: { od: number; do: number; kg: number; datum: string }[] = [];
  for (const x of rekordi) {
    const zadnji = r.at(-1);
    if (zadnji && zadnji.kg === x.kg && zadnji.datum === x.datum) zadnji.do = x.ponavljanja;
    else r.push({ od: x.ponavljanja, do: x.ponavljanja, kg: x.kg, datum: x.datum });
  }
  return r;
}
