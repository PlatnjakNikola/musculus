import { praviTreninzi, type Podaci } from '../stanje';
import type { Serija, Vjezba } from '../types';
import { najboljePoVjezbi, treninziSRekordom } from './analiza';
import { dodajDane } from './vrijeme';

export const DANA = [30, 60, 90] as const;
export type Dana = (typeof DANA)[number];

export interface Brojke {
  treninga: number; serija: number; minuta: number; rekorda: number;
  /** The best set of every exercise done in that time, the ones done most first. */
  najbolje: { v: Vjezba; serija: Serija }[];
}

/** What was done in the last 30, 60 or 90 days. Workouts count as everywhere else (see `praviTreninzi`). */
export function brojke(p: Podaci, dana: Dana, kilaza: number | null, danas = new Date()): Brojke {
  const sutra = dodajDane(new Date(danas.getFullYear(), danas.getMonth(), danas.getDate()), 1);
  const od = dodajDane(sutra, -dana);
  const oni = praviTreninzi(p).filter((t) => { const d = new Date(t.datum); return d >= od && d < sutra; });
  const id = new Set(oni.map((t) => t.id));
  const serije = p.serije.filter((s) => !s.zagrijavanje && id.has(s.treningId));
  const rekordi = treninziSRekordom(p.serije, p.vjezbe, kilaza);
  const koliko = new Map<string, number>();
  for (const s of serije) koliko.set(s.vjezbaId, (koliko.get(s.vjezbaId) ?? 0) + 1);
  return {
    treninga: oni.length,
    serija: serije.length,
    minuta: Math.round(oni.reduce((n, t) => n + (new Date(t.zavrseno!).getTime() - new Date(t.datum).getTime()) / 6e4, 0)),
    rekorda: oni.reduce((n, t) => n + (rekordi.get(t.id!)?.koliko ?? 0), 0),
    najbolje: [...najboljePoVjezbi(serije, p.vjezbe, undefined, undefined, kilaza)]
      .sort(([a], [b]) => koliko.get(b)! - koliko.get(a)!)
      .map(([v, n]) => ({ v: p.vjezbe.get(v)!, serija: n.serija }))
  };
}
