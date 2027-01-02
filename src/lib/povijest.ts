import type { Serija, Trening, Vjezba } from '../types';
import { treninziSRekordom, type RekordTreninga } from './analiza';
import { danasKljuc } from './vrijeme';
import { lokala } from './jezik';

/** "2026-12", the month a date belongs to on this phone's clock. */
export const mjesecKljuc = (d: Date) => danasKljuc(d).slice(0, 7);
export const pomakniMjesec = (kljuc: string, n: number) => {
  const [g, m] = kljuc.split('-').map(Number);
  return mjesecKljuc(new Date(g, m - 1 + n, 1));
};

/** The days of a month in rows of seven from Monday, with nulls before the first and after the last. */
export function daniMjeseca(kljuc: string): (Date | null)[] {
  const [g, m] = kljuc.split('-').map(Number);
  const prazno = (new Date(g, m - 1, 1).getDay() + 6) % 7;
  const n = new Date(g, m, 0).getDate();
  const dani: (Date | null)[] = [...Array(prazno).fill(null), ...Array.from({ length: n }, (_, i) => new Date(g, m - 1, i + 1))];
  while (dani.length % 7) dani.push(null);
  return dani;
}

/** Everything the history list needs about one workout, worked out once for all of them. */
export interface Zapis {
  t: Trening;
  dan: string;
  /** Working sets, and minutes from start to finish. */
  serija: number;
  minuta: number;
  /** The best record set in it, when there was one. */
  rekord?: RekordTreninga;
  /** Working sets by exercise, in the order done. */
  vjezbe: Map<string, Serija[]>;
  /** What a search looks through: name, exercises, note and date, lower case. */
  tekst: string;
}

const obican = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function zapisi(treninzi: Trening[], serije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): Zapis[] {
  const poTreningu = new Map<number, Map<string, Serija[]>>();
  for (const s of serije) {
    if (s.zagrijavanje) continue;
    const m = poTreningu.get(s.treningId) ?? new Map<string, Serija[]>();
    m.set(s.vjezbaId, [...(m.get(s.vjezbaId) ?? []), s]);
    poTreningu.set(s.treningId, m);
  }
  // From the sets, not from the points: past the week's cap, or written down late, a record is still a record.
  const rekordi = treninziSRekordom(serije, vjezbe, kilaza);
  return treninzi.map((t) => {
    const d = new Date(t.datum);
    const v = poTreningu.get(t.id!) ?? new Map<string, Serija[]>();
    return {
      t, dan: danasKljuc(d), vjezbe: v,
      serija: [...v.values()].reduce((a, s) => a + s.length, 0),
      minuta: t.zavrseno ? Math.max(0, (new Date(t.zavrseno).getTime() - d.getTime()) / 60_000) : 0,
      rekord: rekordi.get(t.id!),
      tekst: obican([t.danNaziv, ...[...v.keys()].map((id) => vjezbe.get(id)?.naziv ?? ''), t.biljeska ?? '',
        d.toLocaleDateString(lokala, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })].join(' | '))
    };
  }).reverse();
}

/** Every word typed has to be somewhere in the text, in any order: "bench december". */
export function odgovara(tekst: string, upit: string): boolean {
  const t = obican(tekst);
  return obican(upit).split(/\s+/).filter(Boolean).every((r) => t.includes(r));
}

/** The exercise in a workout that a search is about, when it names one. */
export const trazenaVjezba = (z: Zapis, upit: string, vjezbe: Map<string, Vjezba>): string | undefined =>
  (odgovara(z.t.danNaziv, upit) ? undefined : [...z.vjezbe.keys()].find((id) => odgovara(vjezbe.get(id)?.naziv ?? '', upit)));
