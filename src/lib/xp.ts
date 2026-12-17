import type { TipXp } from '../types';

export const XP = {
  /** For a plan workout done, on top of the work in it; an extra workout gets less. */
  trening: 30,
  dodatni: 15,
  /** Per effective set (see rad.ts): most of a workout's XP. */
  poSeriji: 6,
  zagrijavanje: 20,
  trup: 20,
  oporavak: 15,
  rekord: 40,
  maxRekorda: 3,
  tjedniCilj: 150,
  mjerenje: 20,
  test: 50,
  dnevniMax: 300,
  minMinuta: 15
} as const;

export interface UlazXp {
  izPlana: boolean;
  /** Effective sets: working sets weighted by effort, load and reps, with diminishing returns per muscle. */
  efektivneSerije: number;
  trajanjeMin: number;
  zagrijavanjeIZglobovi: boolean;
  imaTrup: boolean;
  brojRekorda: number;
  /** XP already earned today from earlier workouts, without weekly bonuses. */
  vecDanas: number;
  /** This workout completes the weekly goal for the first time this week. */
  ispunjavaTjedniCilj: boolean;
}

export interface StavkaXp {
  tip: TipXp;
  xp: number;
}

/**
 * XP for a finished workout, fair however the week is split: most of it comes from effective sets, so more muscles
 * trained, closer to failure and heavier, earn more, while extra sets for one muscle earn less and less. A plan workout
 * adds a little for turning up, a warm-up and core a little more, and each new estimated 1RM a bonus.
 * Capped per day; under 15 minutes earns nothing.
 */
export function xpZaTrening(u: UlazXp): StavkaXp[] {
  if (u.trajanjeMin < XP.minMinuta) return [];
  const stavke: StavkaXp[] = [];
  stavke.push(u.izPlana ? { tip: 'trening', xp: XP.trening } : { tip: 'dodatni', xp: XP.dodatni });
  const rad = Math.round(u.efektivneSerije * XP.poSeriji);
  if (rad > 0) stavke.push({ tip: 'rad', xp: rad });
  if (u.zagrijavanjeIZglobovi) stavke.push({ tip: 'zagrijavanje', xp: XP.zagrijavanje });
  if (u.imaTrup) stavke.push({ tip: 'trup', xp: XP.trup });
  const rekordi = Math.min(XP.maxRekorda, u.brojRekorda);
  if (rekordi > 0) stavke.push({ tip: 'rekord', xp: rekordi * XP.rekord });

  // Daily cap applies to everything except the weekly bonus.
  let preostalo = Math.max(0, XP.dnevniMax - u.vecDanas);
  const ograniceno = stavke.map((s) => {
    const xp = Math.min(s.xp, preostalo);
    preostalo -= xp;
    return { ...s, xp };
  }).filter((s) => s.xp > 0);

  if (u.ispunjavaTjedniCilj) ograniceno.push({ tip: 'tjedni_cilj', xp: XP.tjedniCilj });
  return ograniceno;
}

/** The short core session at home: the core points once a day, inside the daily cap, nothing for the weekly goal. */
/** Mobility or a walk on a rest day: a little, once a day. */
export function xpZaOporavak(u: { imaSerija: boolean; vecDanas: number; oporavakVecDanas: boolean }): StavkaXp[] {
  const xp = u.imaSerija && !u.oporavakVecDanas ? Math.min(XP.oporavak, Math.max(0, XP.dnevniMax - u.vecDanas)) : 0;
  return xp > 0 ? [{ tip: 'oporavak', xp }] : [];
}

export function xpZaTrup(u: { imaTrup: boolean; vecDanas: number; trupVecDanas: boolean }): StavkaXp[] {
  const xp = u.imaTrup && !u.trupVecDanas ? Math.min(XP.trup, Math.max(0, XP.dnevniMax - u.vecDanas)) : 0;
  return xp > 0 ? [{ tip: 'trup', xp }] : [];
}
