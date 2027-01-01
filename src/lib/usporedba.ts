import { praviTreninzi, type Podaci } from '../stanje';
import type { Vjezba } from '../types';
import { najboljePoVjezbi, treninziSRekordom } from './analiza';
import { dodajDane } from './vrijeme';

export const DANA = [30, 60, 90] as const;
export type Dana = (typeof DANA)[number];

/** What was done in so many days. */
export interface Razdoblje { treninga: number; serija: number; minuta: number; rekorda: number }
/** The best set of an exercise in both periods, as an estimated 1RM, or as it's measured when it isn't lifted in kilos. */
export interface Pomak { v: Vjezba; prije: number; sada: number }

export interface Usporedba {
  od: Date;
  sada: Razdoblje;
  /** Null while there isn't as much training before it: half a period against a whole one would only flatter. */
  prije: Razdoblje | null;
  /** From when there is something to compare with. */
  odKada: Date | null;
  /** The biggest gains first. Only exercises lifted in kilos and done in both periods, each against itself. */
  snaga: Pomak[];
}

/** The last 30, 60 or 90 days against as many before them. Workouts count as everywhere else (see `praviTreninzi`). */
export function usporedi(p: Podaci, dana: Dana, kilaza: number | null, danas = new Date()): Usporedba {
  const sutra = dodajDane(new Date(danas.getFullYear(), danas.getMonth(), danas.getDate()), 1);
  const od = dodajDane(sutra, -dana), odPrije = dodajDane(od, -dana);
  const pravi = praviTreninzi(p);
  const serije = p.serije.filter((s) => !s.zagrijavanje);
  const rekordi = treninziSRekordom(p.serije, p.vjezbe, kilaza);
  const zbroji = (a: Date, b: Date): Razdoblje => {
    const oni = pravi.filter((t) => { const d = new Date(t.datum); return d >= a && d < b; });
    const id = new Set(oni.map((t) => t.id));
    return {
      treninga: oni.length,
      serija: serije.reduce((n, s) => n + (id.has(s.treningId) ? 1 : 0), 0),
      minuta: Math.round(oni.reduce((n, t) => n + (new Date(t.zavrseno!).getTime() - new Date(t.datum).getTime()) / 6e4, 0)),
      rekorda: oni.reduce((n, t) => n + (rekordi.get(t.id!)?.koliko ?? 0), 0)
    };
  };
  const prvi = pravi.reduce<Date | null>((a, t) => { const d = new Date(t.datum); return !a || d < a ? d : a; }, null);
  // Someone who started a few days into the earlier period has trained through it all the same.
  const ima = !!prvi && prvi < dodajDane(odPrije, 7);
  const najboljeSada = najboljePoVjezbi(serije, p.vjezbe, od, sutra, kilaza);
  const najboljePrije = ima ? najboljePoVjezbi(serije, p.vjezbe, odPrije, od, kilaza) : new Map<string, never>();
  const snaga = [...najboljeSada].flatMap(([id, n]): Pomak[] => {
    const v = p.vjezbe.get(id)!, staro = (najboljePrije as typeof najboljeSada).get(id);
    return v.tip === 'kg' && staro ? [{ v, prije: staro.vrijednost, sada: n.vrijednost }] : [];
  }).sort((a, b) => b.sada / b.prije - a.sada / a.prije);
  return { od, sada: zbroji(od, sutra), prije: ima ? zbroji(odPrije, od) : null, odKada: ima || !prvi ? null : dodajDane(prvi, 2 * dana - 7), snaga };
}
