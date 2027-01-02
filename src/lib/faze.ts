import type { Faza, Plan, PlanVjezba } from '../types';
import { cisto } from './jedinice';
import { dodajDane, kljucTjedna, pocetakTjedna } from './vrijeme';
import { prevedi } from './jezik';

export interface MjestoUPlanu {
  /** Week of the plan, from 1, counting on through repeats. */
  tjedan: number;
  /** Week within the current cycle of phases, from 1. */
  tjedanCiklusa: number;
  ukupnoCiklus: number;
  faza: Faza | null;
  /** Week within the phase, from 1. */
  tjedanFaze: number;
}

/** Where a date falls in the plan: which week, and which phase when the plan has phases (they repeat in order). */
export function mjestoUPlanu(plan: Pick<Plan, 'faze' | 'pocetak'>, sada = new Date(), tjedniOdmora: string[] = []): MjestoUPlanu {
  const pocetak = plan.pocetak ? new Date(plan.pocetak) : sada;
  // By calendar days, not hours: a plan started on a Monday evening turns to its second week on Monday morning.
  const ponoc = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dana = Math.round((ponoc(sada) - ponoc(pocetak)) / 864e5);
  // Rest weeks since the start do not move the plan on: after the week off it picks up where it stopped.
  const odmora = tjedniOdmora.filter((k) => k >= kljucTjedna(pocetak) && k < kljucTjedna(sada)).length;
  const tjedan = Math.max(1, Math.floor(dana / 7) + 1 - odmora);
  const faze = plan.faze?.filter((f) => f.tjedana > 0) ?? [];
  const ukupno = faze.reduce((a, f) => a + f.tjedana, 0);
  if (!ukupno) return { tjedan, tjedanCiklusa: tjedan, ukupnoCiklus: 0, faza: null, tjedanFaze: tjedan };
  const uCiklusu = (tjedan - 1) % ukupno;
  let prijeFaze = 0;
  for (const faza of faze) {
    if (uCiklusu < prijeFaze + faza.tjedana) return { tjedan, tjedanCiklusa: uCiklusu + 1, ukupnoCiklus: ukupno, faza, tjedanFaze: uCiklusu - prijeFaze + 1 };
    prijeFaze += faza.tjedana;
  }
  return { tjedan, tjedanCiklusa: uCiklusu + 1, ukupnoCiklus: ukupno, faza: null, tjedanFaze: 1 };
}

/**
 * The plan's start that makes this week the given week: a Monday, so weeks turn over with the calendar.
 * Rest weeks in between do not count, so each one moves the start a week further back.
 */
export function pocetakZaTjedan(tjedan: number, sada = new Date(), tjedniOdmora: string[] = []): string {
  const ovaj = pocetakTjedna(sada);
  let unatrag = tjedan - 1;
  for (let i = 0; i < 60; i++) {
    const n = mjestoUPlanu({ pocetak: dodajDane(ovaj, -7 * unatrag).toISOString() }, sada, tjedniOdmora).tjedan;
    if (n >= tjedan) break;
    unatrag += tjedan - n;
  }
  return dodajDane(ovaj, -7 * unatrag).toISOString();
}

/**
 * The exercise as it is done this week: the wave's entry for the week (per-set targets, or sets and reps),
 * then the phase's set multiplier (a deload halves the sets). Per-set waves already carry their own deload.
 */
export function vjezbaUTjednu(pv: PlanVjezba, tjedan: number, faza: Faza | null): PlanVjezba {
  const val = pv.tjedni?.length ? pv.tjedni[(tjedan - 1) % pv.tjedni.length] : undefined;
  const r: PlanVjezba = { ...pv };
  delete r.tjedni;
  if (val?.setovi?.length) {
    r.setovi = val.setovi.map((s) => ({ ...s }));
    r.serije = val.setovi.length;
    const reps = val.setovi.map((s) => s.ponavljanja);
    r.repMin = Math.min(...reps);
    r.repMax = Math.max(...reps);
    r.amrap = val.setovi.at(-1)?.amrap;
    return r;
  }
  if (val) {
    r.serije = val.serije ?? r.serije;
    r.repMin = val.repMin ?? r.repMin;
    r.repMax = val.repMax ?? r.repMax;
    if (val.posto) r.posto = val.posto;
  }
  if (faza?.serije !== undefined && faza.serije !== 1) r.serije = Math.max(1, Math.round(r.serije * faza.serije));
  return r;
}

/** Ready-made phase layouts for the plan editor. */
export const PREDLOSCI_FAZA: { id: string; naziv: string; opis: string; faze: Faza[] }[] = [
  { id: 'bez', naziv: prevedi('No phases'), opis: prevedi('Every week the same; the weights climb with progression.'), faze: [] },
  {
    id: '3plus1', naziv: prevedi('3 weeks + deload'), opis: prevedi('Three building weeks, then a lighter week with half the sets.'),
    faze: [{ naziv: prevedi('Build'), tjedana: 3, napor: prevedi('1 to 2 reps in reserve') }, { naziv: prevedi('Deload'), tjedana: 1, serije: 0.5, napor: prevedi('Easy, 3 or more reps in reserve') }]
  },
  {
    id: 'blokovi', naziv: prevedi('Foundation, build, strength, cut'), opis: prevedi('Four blocks of 4 to 6 weeks with a deload between them.'),
    faze: [
      { naziv: prevedi('Foundation'), tjedana: 4, napor: prevedi('2 to 3 reps in reserve') },
      { naziv: prevedi('Build'), tjedana: 6, napor: prevedi('2 reps in reserve') },
      { naziv: prevedi('Deload'), tjedana: 1, serije: 0.5, napor: prevedi('Easy, 3 or more reps in reserve') },
      { naziv: prevedi('Strength and size'), tjedana: 6, napor: prevedi('1 to 2 reps in reserve') },
      { naziv: prevedi('Deload'), tjedana: 1, serije: 0.5, napor: prevedi('Easy, 3 or more reps in reserve') },
      { naziv: prevedi('Cut'), tjedana: 6, napor: prevedi('1 to 2 reps in reserve') }
    ]
  }
];

/** Rounds a weight to a step that exists, down, so a percentage never asks for a plate nobody has. */
export const zaokruzi = (kg: number, korak: number) => cisto(Math.max(korak, Math.floor(kg / korak + 1e-6) * korak));

/** Working weight for a percentage of 1RM, or null without a 1RM. */
export function kilazaIzPostotka(posto: number, jedanRM: number | null | undefined, korak: number): number | null {
  return jedanRM && jedanRM > 0 ? zaokruzi((jedanRM * posto) / 100, korak) : null;
}
