import type { Serija, Trening } from '../types';
import { sekundeKardija } from './daljina';
import type { Nacrti, PlanZag } from './redovi';

/**
 * Where the open workout stands on screen: the exercise, the rest timer, a running stopwatch, the numbers typed and not
 * done yet, the warm-up sets changed by hand and the exercises skipped today.
 * Kept outside the screen, so going back to Today, or Android closing the app while music is open, loses none of it.
 */
export interface Tijek {
  idx: number;
  odmorDo: number | null;
  odmorUkupno: number;
  stoperica: { vjezbaId: string; kljuc: string; od: number } | null;
  /** By exercise. */
  nacrti: Record<string, Nacrti>;
  zag: Record<string, PlanZag[]>;
  /** Exercises left out today: the workout goes on without them, unless a set of one is logged after all. */
  preskocene: string[];
  /** Exercises that stay at last time's weight although a lighter one was suggested. */
  ostaju: string[];
}

const KLJUC = 'musculus-tijek';
/** The start time too: after a restore or a fresh start, ids are used again by other workouts. */
const oznaka = (t: Pick<Trening, 'id' | 'datum'>) => `${t.id}|${t.datum}`;

/** What was saved for this workout, made safe to use now: a rest that ran out meanwhile is simply over. */
export function procitajTijek(t: Pick<Trening, 'id' | 'datum' | 'vjezbe'> | undefined, sada = Date.now()): Tijek | null {
  if (!t) return null;
  const popis = (x: unknown) => (Array.isArray(x) ? x.map(String) : []);
  const poVjezbi = <T>(x: unknown, uredi: (y: unknown) => T): Record<string, T> => (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, uredi(y)])) : {});
  const niz = <T>(x: unknown) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') as T[] : []);
  try {
    // An app updated in the middle of a workout finds the older shape: the stopwatch a bare number, and the exercises whose warm-up sets were skipped.
    const z = JSON.parse(localStorage.getItem(KLJUC) ?? 'null') as (Omit<Tijek, 'stoperica'> & { trening: string; stoperica: Tijek['stoperica'] | number; bezRampe?: string[] }) | null;
    if (!z || z.trening !== oznaka(t)) return null;
    const idx = Math.min(Math.max(0, Math.trunc(Number(z.idx) || 0)), Math.max(0, t.vjezbe.length - 1));
    const st = typeof z.stoperica === 'number' ? { vjezbaId: t.vjezbe[idx]?.vjezbaId, kljuc: 'radna-0', od: z.stoperica } : z.stoperica;
    return {
      idx,
      odmorDo: typeof z.odmorDo === 'number' && z.odmorDo > sada ? z.odmorDo : null,
      odmorUkupno: Number(z.odmorUkupno) || 120,
      stoperica: st && typeof st.vjezbaId === 'string' && typeof st.od === 'number' && st.od <= sada ? { vjezbaId: st.vjezbaId, kljuc: String(st.kljuc), od: st.od } : null,
      nacrti: poVjezbi(z.nacrti, (y) => { const n = (y ?? {}) as Partial<Nacrti>; return { zag: niz(n.zag), radna: niz(n.radna), drop: niz(n.drop) }; }),
      zag: { ...Object.fromEntries(popis(z.bezRampe).map((id) => [id, []])), ...poVjezbi(z.zag, (y) => niz<PlanZag>(y)) },
      preskocene: popis(z.preskocene),
      ostaju: popis(z.ostaju)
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
 * finished the next morning is an hour long, and its points land on the day it was done. Never before the last set: the
 * phone's clock can be set back in the middle of a workout.
 */
export function krajTreninga(serije: Pick<Serija, 'datum'>[], sada = new Date()): Date {
  const zadnja = Math.max(0, ...serije.map((s) => new Date(s.datum).getTime()));
  return new Date(zadnja > 0 && sada.getTime() - zadnja > ZABORAVLJEN_MIN * 60_000 ? zadnja + 5 * 60_000 : Math.max(zadnja, sada.getTime()));
}

/** No warm-up takes this long: a workout opened that long before its first set was opened and left. */
const OSTAVLJEN_MIN = 120;
/** An hour is enough when the first set is on another day, because then it also decides which day was trained. */
const OSTAVLJEN_DO_SUTRA_MIN = 60;
/** What a workout that was opened and left gets before its first set, for the warm-up. */
const PRIPREMA_MIN = 15;

type SerijaSVremenom = Pick<Serija, 'vjezbaId' | 'datum' | 'sekunde' | 'metara'>;
const trajala = (s: SerijaSVremenom) => sekundeKardija(s, { id: s.vjezbaId }) * 1000;
/** How long the sets written down by time or distance took together, ms. */
export const trajaleZajedno = (serije: SerijaSVremenom[]): number => serije.reduce((a, s) => a + trajala(s), 0);

/**
 * The latest a workout with these sets can have begun: with its first one, or as long before the last one as they took
 * together. A run timed on a watch is typed in when it's over, so the workout is as long as the run, not as the typing.
 */
export const najkasnijiPocetak = (serije: SerijaSVremenom[]): number => {
  const kad = serije.map((s) => new Date(s.datum).getTime());
  return Math.min(...kad, Math.max(...kad) - trajaleZajedno(serije));
};

/**
 * When a workout really began: when it was opened, or shortly before its first set when it was opened and left. So one
 * opened on Sunday and trained on Wednesday is Wednesday's. Without a set yet, one that was left begins now.
 */
export function pocetakTreninga(otvoren: string, serije: SerijaSVremenom[], sada = new Date()): Date {
  const o = new Date(otvoren);
  // A run is written down once, at its end.
  const prva = serije.length ? Math.min(...serije.map((s) => new Date(s.datum).getTime() - trajala(s))) : sada.getTime();
  const ostavljen = prva - o.getTime() > (new Date(prva).toDateString() === o.toDateString() ? OSTAVLJEN_MIN : OSTAVLJEN_DO_SUTRA_MIN) * 60_000;
  const satUnatrag = serije.some((s) => new Date(s.datum) < o);
  if (!serije.length) return ostavljen ? sada : o;
  // The warm-up never takes it back to the day before.
  const pocetak = ostavljen || satUnatrag ? Math.max(prva - PRIPREMA_MIN * 60_000, new Date(prva).setHours(0, 0, 0, 0)) : o.getTime();
  return new Date(Math.min(pocetak, najkasnijiPocetak(serije)));
}

/** A workout really going on. One left open since this morning, or last week, holds nothing back. */
export const usredTreninga = (t: Pick<Trening, 'datum'> | undefined, sada = Date.now()): boolean => !!t && sada - Date.parse(t.datum) < 4 * 3600_000;
