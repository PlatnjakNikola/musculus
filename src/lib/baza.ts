import { misicVjezbe } from '../data/vjezbe';
import type { Misic, Oprema, Plan, PlanVjezba, Profil, Vjezba } from '../types';
import { vjezbaUTjednu } from './faze';
import { napraviPlan, SPLITOVI, vratiPlanUUpotrebu } from './plan';
import { planIzPrograma, PROGRAMI, RAZINE, type Program } from './programi';
import { malim, prevedi } from './jezik';

/** Everything ready to pick from: whole plans for the week, and single workouts for a day that asks for something else. */

/** How much each place has: a program fits where its equipment is there. */
const RAZINA_OPREME: Record<Oprema, number> = { bez: 0, doma: 1, teretana: 2 };

// ---------------------------------------------------------------------------------------------------------------
// Plans

/** "Upper and lower, 4 days" without the days, where they are said on their own. */
export const kratkiNaziv = (naziv: string) => naziv.replace(/, \d \S+$/, '');

export interface Ponuda {
  kljuc: string;
  naziv: string;
  /** Workouts a week. */
  dana: number;
  opis: string;
  /** Who it is for, in a few words. */
  kome: string;
  program?: Program;
  plan: Plan;
}

/** Every plan this person can do as it is: the app's own schedules, made for their goal and time, then the known programs. */
export function ponudaPlanova(profil: Profil, vlastite: Vjezba[]): { moguci: Ponuda[]; skriveno: number } {
  const svoji = SPLITOVI.map((s): Ponuda => ({
    kljuc: s.id, naziv: kratkiNaziv(s.naziv), dana: s.dani.length, opis: `${s.opis}.`, kome: prevedi('Made for your goal and time'),
    plan: { ...napraviPlan({ ...profil, daniTjedno: s.dani.length }, vlastite, s.id), pocetak: new Date().toISOString() }
  }));
  const programi = PROGRAMI.map((pr): Ponuda => ({
    kljuc: `program:${pr.id}`, naziv: pr.naziv, dana: pr.daniTjedno, opis: pr.opis, kome: `${RAZINE[pr.razina]}, ${malim(pr.cilj)}`, program: pr, plan: planIzPrograma(pr, profil, vlastite)
  }));
  const sve = [...svoji, ...programi], moguci = sve.filter((x) => x.plan.dani.every((d) => d.vjezbe.length > 0));
  return { moguci, skriveno: sve.length - moguci.length };
}

const potpis = (vjezbe: PlanVjezba[]) => vjezbe.map((v) => `${v.vjezbaId}x${v.serije}`).join();
/** The same workouts in the same order, whatever the plans are called. */
export const istiPlan = (a: Pick<Plan, 'dani'>, b: Pick<Plan, 'dani'>) => a.dani.map((d) => potpis(d.vjezbe)).join('|') === b.dani.map((d) => potpis(d.vjezbe)).join('|');

// ---------------------------------------------------------------------------------------------------------------
// Workouts

export const VRSTE = ['Push', 'Pull', 'Legs', 'Upper', 'Full body', 'Arms'] as const;
export type Vrsta = (typeof VRSTE)[number];
/** As they are called on the screen. */
export const NAZIV_VRSTE: Record<Vrsta, string> = { Push: prevedi('Push'), Pull: prevedi('Pull'), Legs: prevedi('Legs'), Upper: prevedi('Upper'), 'Full body': prevedi('Full body'), Arms: prevedi('Arms') };

const GURA: Misic[] = ['prsa', 'prednje_rame', 'bocno_rame', 'triceps'];
const VUCE: Misic[] = ['lats', 'gornja_ledja', 'trapez', 'straznje_rame', 'biceps', 'podlaktice'];
const NOGE: Misic[] = ['kvadriceps', 'loza', 'gluteus', 'aduktori', 'abduktori', 'donja_ledja'];
const RUKE: Misic[] = ['biceps', 'triceps', 'podlaktice'];

/** The muscles that stand for each kind on the body. */
export const MISICI_VRSTE: Record<Vrsta, Misic[]> = { Push: GURA, Pull: VUCE, Legs: [...NOGE, 'listovi'], Upper: [...GURA, ...VUCE], 'Full body': [...GURA, ...VUCE, ...NOGE, 'listovi'], Arms: RUKE };

/** What kind of workout it is, by the sets each part of the body gets, never by its name. Core and calves belong to all of them. */
export function vrstaTreninga(vjezbe: Pick<PlanVjezba, 'vjezbaId' | 'serije'>[], katalog: Map<string, Vjezba>): Vrsta {
  const serija = (misici: Misic[]) => vjezbe.reduce((z, { vjezbaId, serije }) => {
    const v = katalog.get(vjezbaId);
    return z + (v && !v.istezanje && misici.includes(misicVjezbe(v)) ? serije : 0);
  }, 0);
  const [gura, vuce, noge] = [serija(GURA), serija(VUCE), serija(NOGE)], gore = gura + vuce, sve = gore + noge || 1;
  if (noge / sve >= 0.6) return 'Legs';
  if (noge / sve > 0.12) return 'Full body';
  if (serija(RUKE) / sve >= 0.5) return 'Arms';
  return gura / gore >= 0.6 ? 'Push' : gura / gore <= 0.4 ? 'Pull' : 'Upper';
}

export interface GotovTrening {
  kljuc: string;
  naziv: string;
  /** The plan it comes from. */
  izvor: string;
  vrsta: Vrsta;
  vjezbe: PlanVjezba[];
}

/** "Workout A" says nothing outside its program. */
const imeDana = (naziv: string, izvor: string) => { const m = /^(?:Workout|Day)\s+(\w+)$/.exec(naziv); return m ? `${izvor} ${m[1]}` : naziv; };

/**
 * Single workouts to do instead of the day's own: from the plans this person had, the app's schedules and the programs, each
 * once and none that is in the plan already. Programs in percentages stay out: a day of them alone means little. So does a day
 * with an exercise that is never offered unasked.
 */
export function bazaTreninga(u: { profil: Profil; vlastite: Vjezba[]; katalog: Map<string, Vjezba>; plan?: Plan; mjesto: Oprema }): GotovTrening[] {
  const profil = { ...u.profil, oprema: u.mjesto };
  const vidjeni = new Set(u.plan?.dani.map((d) => potpis(d.vjezbe)));
  const izvori: [string, Plan][] = [
    ...(u.mjesto === u.profil.oprema ? u.profil.stariPlanovi ?? [] : []).map((x): [string, Plan] => [kratkiNaziv(x.splitNaziv), vratiPlanUUpotrebu(x, u.profil, u.vlastite)]),
    ...ponudaPlanova(profil, u.vlastite).moguci.filter((x) => !x.program || (!x.program.trebaMaks && RAZINA_OPREME[x.program.oprema] <= RAZINA_OPREME[u.mjesto])).map((x): [string, Plan] => [x.naziv, x.plan])
  ];
  return izvori.flatMap(([izvor, plan]) => plan.dani.flatMap((d, i) => {
    const vjezbe = d.vjezbe.map((v) => vjezbaUTjednu(v, 1, null)), p = potpis(d.vjezbe);
    if (!vjezbe.length || vidjeni.has(p) || vjezbe.some((v) => u.katalog.get(v.vjezbaId)?.rucno)) return [];
    vidjeni.add(p);
    return [{ kljuc: `${plan.splitId}/${i}`, naziv: imeDana(d.naziv, izvor), izvor, vrsta: vrstaTreninga(vjezbe, u.katalog), vjezbe }];
  }));
}
