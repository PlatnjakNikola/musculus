import { misicVjezbe } from '../data/vjezbe';
import type { Misic, Serija, Vjezba } from '../types';

/**
 * Muscles that also work hard in a compound lift, at half credit. Isolation work (a fixed rep range, or arms and
 * odds and ends) trains only its own muscle.
 */
export function sporedniMisici(v: Vjezba): Misic[] {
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
  if (m === 'donja_ledja' || m === 'podlaktice' || m === 'aduktori' || m === 'abduktori' || m === 'kosi') return [4, 12];
  if (m === 'prednje_rame') return [6, 16];
  return [10, 20];
}

/** Working sets per muscle since a date: the main muscle counts 1, a secondary one 0.5. Warm-ups don't count. */
export function serijePoMisicu(serije: Serija[], vjezbe: Map<string, Vjezba>, od: Date): Partial<Record<Misic, number>> {
  const r: Partial<Record<Misic, number>> = {};
  const dodaj = (m: Misic, n: number) => { r[m] = (r[m] ?? 0) + n; };
  for (const s of serije) {
    if (s.zagrijavanje || new Date(s.datum) < od) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v) continue;
    dodaj(misicVjezbe(v), 1);
    for (const m of sporedniMisici(v)) dodaj(m, 0.5);
  }
  return r;
}

export type StanjeVolumena = 'nista' | 'malo' | 'taman' | 'puno';

export function stanjeVolumena(m: Misic, serija: number): StanjeVolumena {
  const [od, doo] = preporukaSerija(m);
  if (serija <= 0) return 'nista';
  if (serija < od) return 'malo';
  return serija <= doo ? 'taman' : 'puno';
}
