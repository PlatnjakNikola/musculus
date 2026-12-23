import type { TipXp, Trening } from '../types';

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

/** Whole length of a finished workout, in minutes. */
export const minutaTreninga = (t: Pick<Trening, 'datum' | 'zavrseno'>): number =>
  (t.zavrseno ? Math.max(0, (new Date(t.zavrseno).getTime() - new Date(t.datum).getTime()) / 60000) : 0);

/**
 * Whether a finished workout counts as one: for the week, the streak, the plan's next day and the league. The same rule
 * as for XP, so a set and Finish a few seconds later is a test, not training. Its sets still count for ranks and PRs.
 * A workout brought from another app (no exercise list of its own) counts whatever length that app gave it.
 */
export const vrijedi = (t: Pick<Trening, 'datum' | 'zavrseno' | 'xp' | 'vjezbe'>, radnihSerija: number): boolean =>
  radnihSerija > 0 && ((t.xp ?? 0) > 0 || t.vjezbe.length === 0 || minutaTreninga(t) >= XP.minMinuta);

/** A forgotten workout earns XP when it's written down within this many days. */
export const DANA_ZA_NAKNADNO = 7;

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
/**
 * Something on a rest day: a little for moving at all, once a day, and the work in it like any workout (a walk or a
 * run by its minutes; stretches count no work). Inside the daily cap.
 */
export function xpZaOporavak(u: { imaSerija: boolean; efektivneSerije?: number; vecDanas: number; oporavakVecDanas: boolean }): StavkaXp[] {
  let preostalo = Math.max(0, XP.dnevniMax - u.vecDanas);
  const stavke: StavkaXp[] = [];
  const osnova = u.imaSerija && !u.oporavakVecDanas ? Math.min(XP.oporavak, preostalo) : 0;
  if (osnova > 0) stavke.push({ tip: 'oporavak', xp: osnova });
  preostalo -= osnova;
  const rad = Math.min(preostalo, Math.round((u.efektivneSerije ?? 0) * XP.poSeriji));
  if (rad > 0) stavke.push({ tip: 'rad', xp: rad });
  return stavke;
}

export function xpZaTrup(u: { imaTrup: boolean; vecDanas: number; trupVecDanas: boolean }): StavkaXp[] {
  const xp = u.imaTrup && !u.trupVecDanas ? Math.min(XP.trup, Math.max(0, XP.dnevniMax - u.vecDanas)) : 0;
  return xp > 0 ? [{ tip: 'trup', xp }] : [];
}

/**
 * The fair league (see rad.ts for the day it starts): points come from the work, not from the number of visits. Nothing
 * is paid per day any more, so someone who trains twice a week and does more of it is ahead of someone who drops in five
 * times. A warm-up adds a share of the work, new records count the same number a week for everyone, and the bonus for
 * finishing your own plan is one for all.
 */
export const RAD = {
  /** Per effective set of strength work. */
  poSeriji: 10,
  /** Per 5 minutes of cardio. */
  kardio: 6,
  /** Warm-up and joint mobility: a share on top of the work. */
  zagrijavanje: 0.1,
  /** Records that earn points in a week. */
  rekordaTjedno: 6,
  dnevniMax: 450
} as const;

export interface UlazRada {
  /** Effective sets, and how many of them are cardio. */
  efektivne: number;
  kardio: number;
  trajanjeMin: number;
  zagrijan: boolean;
  brojRekorda: number;
  /** Records already paid this week. */
  rekordaUTjednu: number;
  vecDanas: number;
  ispunjavaTjedniCilj: boolean;
}

const zaRad = (efektivne: number, kardio: number) => Math.round(Math.max(0, efektivne - kardio) * RAD.poSeriji + kardio * RAD.kardio);
/** What fits under the day's limit, in order. */
function doGranice(stavke: StavkaXp[], vecDanas: number): StavkaXp[] {
  let preostalo = Math.max(0, RAD.dnevniMax - vecDanas);
  return stavke.map((s) => {
    const xp = Math.min(s.xp, preostalo);
    preostalo -= xp;
    return { ...s, xp };
  }).filter((s) => s.xp > 0);
}

export function xpPoRadu(u: UlazRada): StavkaXp[] {
  if (u.trajanjeMin < XP.minMinuta) return [];
  const rad = zaRad(u.efektivne, u.kardio);
  const rekorda = Math.max(0, Math.min(XP.maxRekorda, u.brojRekorda, RAD.rekordaTjedno - u.rekordaUTjednu));
  const stavke = doGranice([
    { tip: 'rad', xp: rad },
    { tip: 'zagrijavanje', xp: u.zagrijan ? Math.round(rad * RAD.zagrijavanje) : 0 },
    { tip: 'rekord', xp: rekorda * XP.rekord }
  ], u.vecDanas);
  return u.ispunjavaTjedniCilj ? [...stavke, { tip: 'tjedni_cilj', xp: XP.tjedniCilj }] : stavke;
}

/** Core at home: its sets like any others, at most one a minute, so it can't be typed in without doing it. */
export const xpTrupaPoRadu = (u: { efektivne: number; trajanjeMin: number; vecDanas: number }): StavkaXp[] =>
  doGranice([{ tip: 'trup', xp: zaRad(Math.min(u.efektivne, Math.max(1, u.trajanjeMin)), 0) }], u.vecDanas);

/** A rest day: the minutes of cardio like in any workout; mobility and stretching a little, once a day. */
export function xpOporavkaPoRadu(u: { efektivne: number; kardio: number; vecDanas: number; oporavakVecDanas: boolean }): StavkaXp[] {
  const rad = zaRad(u.efektivne, u.kardio);
  return doGranice([rad >= XP.oporavak || u.oporavakVecDanas ? { tip: 'rad', xp: rad } : { tip: 'oporavak', xp: XP.oporavak }], u.vecDanas);
}
