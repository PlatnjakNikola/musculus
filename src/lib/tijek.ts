import type { Serija, Trening } from '../types';

/**
 * Where the open workout stands on screen: the exercise, the rest timer, a running stopwatch, and the exercises and
 * warm-up sets skipped today.
 * Kept outside the screen, so going back to Today, or Android closing the app while music is open, loses none of it.
 */
export interface Tijek {
  idx: number;
  odmorDo: number | null;
  odmorUkupno: number;
  stoperica: number | null;
  bezRampe: string[];
  /** Exercises left out today: the workout goes on without them, unless a set of one is logged after all. */
  preskocene: string[];
}

const KLJUC = 'musculus-tijek';
/** The start time too: after a restore or a fresh start, ids are used again by other workouts. */
const oznaka = (t: Pick<Trening, 'id' | 'datum'>) => `${t.id}|${t.datum}`;

/** What was saved for this workout, made safe to use now: a rest that ran out meanwhile is simply over. */
export function procitajTijek(t: Pick<Trening, 'id' | 'datum' | 'vjezbe'> | undefined, sada = Date.now()): Tijek | null {
  if (!t) return null;
  const popis = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
  try {
    const z = JSON.parse(localStorage.getItem(KLJUC) ?? 'null') as (Tijek & { trening: string }) | null;
    if (!z || z.trening !== oznaka(t)) return null;
    return {
      idx: Math.min(Math.max(0, Math.trunc(Number(z.idx) || 0)), Math.max(0, t.vjezbe.length - 1)),
      odmorDo: typeof z.odmorDo === 'number' && z.odmorDo > sada ? z.odmorDo : null,
      odmorUkupno: Number(z.odmorUkupno) || 120,
      stoperica: typeof z.stoperica === 'number' && z.stoperica <= sada ? z.stoperica : null,
      bezRampe: popis(z.bezRampe),
      preskocene: popis(z.preskocene)
    };
  } catch {
    return null;
  }
}

export function zapisiTijek(t: Pick<Trening, 'id' | 'datum'>, tijek: Tijek): void {
  try {
    localStorage.setItem(KLJUC, JSON.stringify({ trening: oznaka(t), ...tijek }));
  } catch {
    // Without storage the workout still works; only coming back starts at the first exercise.
  }
}

/** A workout left open longer than this after its last set was forgotten, not still going. */
const ZABORAVLJEN_MIN = 120;

/**
 * When a workout really ended: now, or 5 minutes after its last set when nobody pressed Finish for hours. So one
 * finished the next morning is an hour long, and its points land on the day it was done.
 */
export function krajTreninga(serije: Pick<Serija, 'datum'>[], sada = new Date()): Date {
  const zadnja = Math.max(0, ...serije.map((s) => new Date(s.datum).getTime()));
  return zadnja > 0 && sada.getTime() - zadnja > ZABORAVLJEN_MIN * 60_000 ? new Date(zadnja + 5 * 60_000) : sada;
}

/** A workout really going on. One left open since this morning, or last week, holds nothing back. */
export const usredTreninga = (t: Pick<Trening, 'datum'> | undefined, sada = Date.now()): boolean => !!t && sada - Date.parse(t.datum) < 4 * 3600_000;
