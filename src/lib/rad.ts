import { misicVjezbe } from '../data/vjezbe';
import type { Serija, Trening, Vjezba } from '../types';
import { sekundeKardija } from './daljina';
import { danasKljuc, pocetakTjedna } from './vrijeme';

/**
 * How much real training a workout held, as "effective sets". It decides most of a workout's XP, so the person who
 * trains more muscles, closer to failure, with heavier weights earns more, however the week is split.
 *
 * What it rests on:
 * - Muscle growth rises as sets end closer to failure, and sets far from it (5+ reps in reserve) do much less
 *   (Refalo et al. 2023, Robinson et al. 2024). Sets within about 4 reps of failure are the "hard sets" volume is counted in.
 * - Within one session the returns per muscle shrink: about 11 sets for size, far fewer for strength
 *   (Remmert, Pelland et al. 2025). More muscles worked, not endless sets for one, is what adds up.
 * - Light loads grow muscle when taken near failure, but heavier sets build more strength, so load counts a little.
 * - Hard sets are counted from about 6 to 30 reps; very low reps count a bit less for size, very high reps less still.
 */

/** Minutes of cardio that stand in for a missed workout in the league. */
export const KARDIO_UMJESTO_TRENINGA = 15;

/** Days with a finished cardio session of at least that long (day keys): no XP is lost for the workout missed then. */
export function daniKardija(treninzi: Pick<Trening, 'id' | 'datum' | 'zavrseno' | 'vrsta'>[], serije: Pick<Serija, 'treningId' | 'vjezbaId' | 'sekunde' | 'metara'>[],
  vjezbe: Map<string, Vjezba>): string[] {
  const dani = new Map(treninzi.filter((t) => t.zavrseno && t.vrsta === 'oporavak' && t.id !== undefined).map((t) => [t.id!, danasKljuc(new Date(t.datum))]));
  const sekunde = new Map<string, number>();
  for (const s of serije) {
    const dan = dani.get(s.treningId);
    const v = vjezbe.get(s.vjezbaId);
    if (dan && v && misicVjezbe(v) === 'kardio') sekunde.set(dan, (sekunde.get(dan) ?? 0) + sekundeKardija(s, v));
  }
  return [...sekunde].filter(([, n]) => n >= KARDIO_UMJESTO_TRENINGA * 60).map(([dan]) => dan);
}

/** Credit for a set by reps in reserve: 0 to 1 full, then less and less. */
export function zaNapor(rir: number | null): number {
  if (rir === null) return 0.85;
  if (rir <= 1) return 1;
  if (rir <= 2) return 0.9;
  if (rir <= 3) return 0.7;
  if (rir <= 4) return 0.5;
  if (rir <= 5) return 0.3;
  return 0.15;
}

/** Reps in reserve from whatever the set was rated with. */
export function rezervaSerije(s: Pick<Serija, 'rir' | 'rpe' | 'ocjena'>): number | null {
  if (typeof s.rir === 'number') return s.rir;
  if (typeof s.rpe === 'number') return Math.max(0, 10 - s.rpe);
  return s.ocjena === 'lako' ? 3 : s.ocjena === 'taman' ? 1.5 : s.ocjena === 'tesko' ? 0 : null;
}

/** Kilos moved in a set: weight times reps, dumbbells with both hands. */
export const podignuto = (v: Pick<Vjezba, 'tip' | 'poRuci'>, s: Pick<Serija, 'kg' | 'ponavljanja'>) => (v.tip === 'kg' ? (s.kg ?? 0) * (s.ponavljanja ?? 0) * (v.poRuci ? 2 : 1) : 0);

const zaPonavljanja = (p: number) => (p <= 3 ? 0.8 : p <= 5 ? 0.9 : p <= 30 ? 1 : 0.6);

/** Load as a share of the best estimated 1RM: from 40 % up it counts in full by 80 %; lighter sets keep at least 0.8. */
const zaTezinu = (udio: number) => 0.8 + 0.2 * Math.min(1, Math.max(0, (udio - 0.4) / 0.4));

/** Estimated 1RM for comparing loads (Epley, flattened past 15 reps). */
const e1rm = (kg: number, p: number) => kg * (1 + Math.min(15, p) / 30);

/**
 * From this Monday the same work earns the same however the week is split. Weekly sets per muscle are what counts for
 * growth, and at the same weekly sets the number of days hardly matters (Pelland et al. 2024). So a muscle's sets are
 * followed over the whole week, not only inside one workout.
 */
export const POCETAK_POSTENIH_BODOVA = new Date(2026, 11, 28);
export const posteniBodovi = (d: Date | string = new Date()) => new Date(d) >= POCETAK_POSTENIH_BODOVA;

/** Sets of one muscle in a workout: past 10 the later ones do less, past 14 little (Remmert et al. 2025: about 11). */
const uTreningu = (n: number) => (n <= 10 ? 1 : n <= 14 ? 0.6 : 0.25);
/** Sets of one muscle in a week: 20 in full, then half, and past 30 hardly anything (no measurable gain past about 31). */
const uTjednu = (n: number) => (n <= 20 ? 1 : n <= 30 ? 0.5 : 0.15);

/** Before that, per muscle in one session: the first 6 sets full, then 0.7, 0.4, and 0.15 past 14. */
const zaRedniBroj = (n: number) => (n <= 6 ? 1 : n <= 10 ? 0.7 : n <= 14 ? 0.4 : 0.15);

/** Cardio: an effective set per 5 minutes, at most 6 in a workout. */
const KARDIO_MINUTA = 5;
const KARDIO_MAX = 6;

export interface RadTreninga {
  /** Effective sets in the workout, rounded to one decimal. */
  efektivne: number;
  /** Working sets counted (warm-ups and stretches aside). */
  serija: number;
  /** Effective sets per main muscle. */
  poMisicu: Record<string, number>;
}

/**
 * Effective sets of one workout. `ove` are its sets; `ranije` all earlier sets, for the best 1RM each load is
 * compared with (the workout's own best counts too, so a first time is never marked down). `tjedan`: this week's sets
 * before it, which turns on the rules that count a muscle over the week.
 */
export function radTreninga(ove: Serija[], ranije: Serija[], vjezbe: Map<string, Vjezba>, tjedan?: Serija[]): RadTreninga {
  const radne = ove.filter((s) => !s.zagrijavanje).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : (a.id ?? 0) - (b.id ?? 0)));
  // Another machine is held against its own best: its numbers mean something else.
  const sprava = (s: Serija) => s.vjezbaId + (s.drugaSprava ? '*' : '');
  const najbolji = new Map<string, number>();
  for (const s of [...ranije, ...radne]) {
    if (s.zagrijavanje || !s.kg || !s.ponavljanja) continue;
    najbolji.set(sprava(s), Math.max(najbolji.get(sprava(s)) ?? 0, e1rm(s.kg, s.ponavljanja)));
  }
  const brojPoMisicu = new Map<string, number>();
  const prijeUTjednu = new Map<string, number>();
  for (const s of tjedan ?? []) {
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.istezanje || s.zagrijavanje || !(s.ponavljanja || s.sekunde || s.metara)) continue;
    const m = misicVjezbe(v);
    prijeUTjednu.set(m, (prijeUTjednu.get(m) ?? 0) + 1);
  }
  const poMisicu: Record<string, number> = {};
  let ukupno = 0;
  let kardio = 0;
  let serija = 0;
  for (const s of radne) {
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.istezanje) continue;
    const misic = misicVjezbe(v);
    if (misic === 'kardio') {
      kardio += sekundeKardija(s, v) / 60 / KARDIO_MINUTA;
      continue;
    }
    let vrijednost: number;
    if (v.tip === 'vrijeme') {
      if (!s.sekunde) continue;
      vrijednost = zaNapor(rezervaSerije(s)) * (s.sekunde < 10 ? 0.3 : 1);
    } else {
      if (!s.ponavljanja) continue;
      vrijednost = zaNapor(rezervaSerije(s)) * zaPonavljanja(s.ponavljanja);
      if (v.tip === 'kg' && s.kg) vrijednost *= zaTezinu(s.kg / (najbolji.get(sprava(s)) || s.kg));
    }
    // A drop set is half a set: lighter, straight after the last one.
    if (s.drop) vrijednost *= 0.5;
    const n = (brojPoMisicu.get(misic) ?? 0) + 1;
    brojPoMisicu.set(misic, n);
    vrijednost *= tjedan ? Math.min(uTreningu(n), uTjednu((prijeUTjednu.get(misic) ?? 0) + n)) : zaRedniBroj(n);
    poMisicu[misic] = (poMisicu[misic] ?? 0) + vrijednost;
    ukupno += vrijednost;
    serija++;
  }
  if (kardio > 0) {
    const k = Math.min(KARDIO_MAX, kardio);
    poMisicu.kardio = k;
    ukupno += k;
  }
  return { efektivne: Math.round(ukupno * 10) / 10, serija, poMisicu };
}

/** The work in a workout by the rules of its day, from all sets. */
export function radZa(t: Pick<Trening, 'id' | 'datum'>, serije: Serija[], vjezbe: Map<string, Vjezba>): RadTreninga {
  const pocetak = new Date(t.datum);
  const ranije = serije.filter((s) => s.treningId !== t.id && new Date(s.datum) < pocetak);
  const ponedjeljak = pocetakTjedna(pocetak);
  return radTreninga(serije.filter((s) => s.treningId === t.id), ranije, vjezbe, posteniBodovi(t.datum) ? ranije.filter((s) => new Date(s.datum) >= ponedjeljak) : undefined);
}
