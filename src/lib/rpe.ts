import type { Ocjena, Profil, Serija } from '../types';

/** How a set's effort is rated: a quick feel, reps in reserve, or RPE. */
export type NacinOcjene = 'osjecaj' | 'rir' | 'rpe';

/** The way this user rates sets, or null when they'd rather not. */
export const nacinOcjene = (p: Pick<Profil, 'ocjenjivanje'>): NacinOcjene | null => (p.ocjenjivanje === 'bez' ? null : p.ocjenjivanje ?? 'osjecaj');

export const RIR_OPCIJE: { v: number; naziv: string; opis: string }[] = [
  { v: 0, naziv: '0', opis: 'Nothing left' },
  { v: 1, naziv: '1', opis: '1 more rep' },
  { v: 2, naziv: '2', opis: '2 more reps' },
  { v: 3, naziv: '3', opis: '3 more reps' },
  { v: 4, naziv: '4+', opis: '4 or more' }
];

export const RPE_OPCIJE: { v: number; opis: string }[] = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => ({
  v,
  opis: v === 10 ? 'Max effort' : v >= 9.5 ? 'Maybe 1 more' : `${Math.round(10 - v)} more rep${10 - v >= 1.5 ? 's' : ''}`
}));

/**
 * Any rating comes down to the three the progression reads: 3 or more reps left is easy, 1 to 2 is about right,
 * none left is hard. RPE is the same scale seen from the other side (RPE 8 = 2 reps left).
 */
export function ocjenaIzRir(rir: number): Ocjena {
  if (rir >= 3) return 'lako';
  return rir >= 1 ? 'taman' : 'tesko';
}

export const ocjenaIzRpe = (rpe: number): Ocjena => ocjenaIzRir(10 - rpe);

/** One rating of a set, in the way the user rates: the quick feel, reps in reserve, or RPE. */
export type Napor = { ocjena: Ocjena } | { rir: number } | { rpe: number };

/** What a set stores for a rating: reps in reserve and RPE also set the quick feel the progression reads. */
export function poljaNapora(n: Napor): Pick<Serija, 'ocjena' | 'rir' | 'rpe'> {
  if ('rir' in n) return { rir: n.rir, rpe: undefined, ocjena: ocjenaIzRir(n.rir) };
  if ('rpe' in n) return { rpe: n.rpe, rir: undefined, ocjena: ocjenaIzRpe(n.rpe) };
  return { ocjena: n.ocjena, rir: undefined, rpe: undefined };
}

const OSJECAJ: Record<Ocjena, string> = { lako: 'easy', taman: 'just right', tesko: 'hard' };

/** A saved rating in the column of the sets table: just the number under its own heading, with its name when the set was rated another way. */
export function ocjenaUStupcu(n: Napor, nacin: NacinOcjene): string {
  if ('rir' in n) return `${n.rir >= 4 ? '4+' : n.rir}${nacin === 'rir' ? '' : ' left'}`;
  if ('rpe' in n) return `${nacin === 'rpe' ? '' : 'RPE '}${n.rpe}`;
  return OSJECAJ[n.ocjena];
}

/** The rating a saved set has, in the way it was given. */
export function naporSerije(s: Pick<Serija, 'ocjena' | 'rir' | 'rpe'>): Napor | null {
  if (s.rir !== undefined) return { rir: s.rir };
  if (s.rpe !== undefined) return { rpe: s.rpe };
  return s.ocjena ? { ocjena: s.ocjena } : null;
}
