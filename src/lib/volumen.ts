import { misicVjezbe } from '../data/vjezbe';
import type { Misic, Serija, Vjezba } from '../types';

/** Muscles that also work, for showing on the body. Exercises from before this list existed get a rough guess. */
export function sporedniMisici(v: Vjezba): Misic[] {
  if (v.istezanje) return [];
  if (v.sporedni) return v.sporedni;
  if (v.raspon || v.kategorija === 'ostalo' || v.kategorija === 'trup') return [];
  switch (misicVjezbe(v)) {
    case 'prsa': return ['triceps', 'prednje_rame'];
    case 'prednje_rame': return ['triceps', 'bocno_rame'];
    case 'lats': return ['biceps', 'straznje_rame'];
    case 'gornja_ledja': return ['biceps', 'straznje_rame'];
    case 'kvadriceps': return ['gluteus', 'aduktori'];
    case 'loza': return ['gluteus', 'donja_ledja'];
    case 'gluteus': return ['loza'];
    case 'donja_ledja': return ['gluteus', 'loza'];
    default: return [];
  }
}

/** Weekly working sets that grow most muscles; small or heavily used-elsewhere muscles need fewer. */
export function preporukaSerija(m: Misic): [number, number] {
  if (m === 'rotatori' || m === 'tibijalis') return [0, 8];
  if (m === 'donja_ledja' || m === 'podlaktice' || m === 'aduktori' || m === 'abduktori' || m === 'kosi' || m === 'trapez') return [4, 12];
  if (m === 'prednje_rame') return [6, 16];
  return [10, 20];
}

/** Working sets per muscle since a date: the main muscle counts 1, a secondary one 0.5. Warm-ups don't count. */
export function serijePoMisicu(serije: Serija[], vjezbe: Map<string, Vjezba>, od: Date, doo?: Date): Partial<Record<Misic, number>> {
  const r: Partial<Record<Misic, number>> = {};
  const dodaj = (m: Misic, n: number) => { r[m] = (r[m] ?? 0) + n; };
  for (const s of serije) {
    if (s.zagrijavanje || !uRazdoblju(s.datum, od, doo)) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.istezanje || v.ukinuta) continue;
    const glavni = misicVjezbe(v);
    if (glavni !== 'kardio') dodaj(glavni, 1);
    for (const m of brojeniSporedni(v)) if (m !== 'kardio') dodaj(m, 0.5);
  }
  return r;
}

/** A set's date from `od` up to, but not including, `doo` (open-ended without it). */
const uRazdoblju = (datum: string, od: Date, doo?: Date) => {
  const d = new Date(datum);
  return d >= od && (!doo || d < doo);
};

/** What gave a muscle its sets in a period: each exercise, its sets and whether the muscle was the main one. */
export function doprinosiMisicu(serije: Serija[], vjezbe: Map<string, Vjezba>, od: Date, m: Misic, doo?: Date): { vjezba: Vjezba; serije: number; glavni: boolean }[] {
  const r = new Map<string, { vjezba: Vjezba; serije: number; glavni: boolean }>();
  for (const s of serije) {
    if (s.zagrijavanje || !uRazdoblju(s.datum, od, doo)) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.istezanje || v.ukinuta) continue;
    const glavni = misicVjezbe(v) === m;
    if (!glavni && !brojeniSporedni(v).includes(m)) continue;
    const z = r.get(v.id) ?? { vjezba: v, serije: 0, glavni };
    z.serije += glavni ? 1 : 0.5;
    r.set(v.id, z);
  }
  return [...r.values()].sort((a, b) => b.serije - a.serije);
}

export type StanjeVolumena = 'nista' | 'malo' | 'taman' | 'puno';

/**
 * Helping muscles that count half a set each: only in compound work. Isolation (a fixed rep range) trains its own
 * muscle as far as weekly sets go, even if others help a little.
 */
export const brojeniSporedni = (v: Vjezba): Misic[] => (v.raspon ? [] : sporedniMisici(v));

export function stanjeVolumena(m: Misic, serija: number): StanjeVolumena {
  const [od, doo] = preporukaSerija(m);
  if (serija <= 0) return 'nista';
  if (serija < od) return 'malo';
  return serija <= doo ? 'taman' : 'puno';
}
