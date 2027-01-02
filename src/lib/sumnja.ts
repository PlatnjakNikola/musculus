import type { Profil, Serija, Vjezba } from '../types';
import { rangoviKategorija } from './analiza';
import { mn, trajanjeSerije, uMinutama } from './format';
import { izKg, jedinicaZa, tezina, uKg } from './jedinice';
import { rangoviMisica } from './misicniRang';
import { prevedi } from './jezik';

export type Vrijednosti = Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'metara' | 'pomoc'>;

/** More than this is never saved, whatever the exercise (strong people do pass 500 kg on a leg press). */
export const NAJVISE_KG = 1000;
/** The most help a band or an assisted machine gives, in kilos. */
export const NAJVISE_POMOCI = 200;

/** A set that looks mistyped: what looks off, why, and what was probably meant. */
export interface Sumnja {
  /** "450 kg", "80 reps": the number to look at again. */
  broj: string;
  razlog: string;
  prijedlog?: Vrijednosti;
}

/** The first score that is Titan (rang.ts: 3 points a rank, Titan is the seventh). */
const TITAN = 18;

/** 450 for 45, 7.35 for 73.5: the same digits with the point moved, when that lands near what is usual. */
const pomakniZarez = (n: number, uobicajeno: number) => [n / 10, n * 10, n / 100].find((x) => x >= uobicajeno * 0.75 && x <= uobicajeno * 1.25);

/**
 * Looks at a working set before it is saved. A mistyped weight would hand out a rank, badges and PRs, so anything far
 * from what this person has done asks once; saying it's right saves it. Honest progress never gets near these limits:
 * half as much again as the heaviest set ever, or with no history yet, a first set worth the highest rank.
 */
export function sumnjivaSerija(v: Vjezba, nova: Vrijednosti, prije: Serija[], profil: Pick<Profil, 'spol' | 'godinaRodjenja'>, kilaza: number | null, drugaSprava = false): Sumnja | null {
  const radne = prije.filter((s) => s.vjezbaId === v.id && !s.zagrijavanje && !!s.drugaSprava === drugaSprava);
  const rep = nova.ponavljanja ?? 0;

  if (v.tip === 'vrijeme') {
    const sek = nova.sekunde ?? 0;
    const najdulje = Math.max(0, ...radne.map((s) => s.sekunde ?? 0));
    const granica = uMinutama(v) ? Math.max(120 * 60, najdulje * 2) : Math.max(180, najdulje * 3);
    if (sek <= granica) return null;
    const m = najdulje ? pomakniZarez(sek, najdulje) : undefined;
    return { broj: trajanjeSerije(sek), razlog: najdulje ? prevedi('Your longest so far is {0}.', trajanjeSerije(najdulje)) : prevedi('That\'s very long for a first time.'), prijedlog: m ? { ...nova, sekunde: Math.round(m) } : undefined };
  }

  const najvisePon = Math.max(0, ...radne.map((s) => s.ponavljanja ?? 0));
  if (rep >= 30 && rep > najvisePon * 2 && radne.length) {
    const m = pomakniZarez(rep, najvisePon);
    return { broj: mn(rep, 'rep'), razlog: prevedi('Your most so far is {0}.', najvisePon), prijedlog: m && Number.isInteger(m) ? { ...nova, ponavljanja: m } : undefined };
  }

  if (v.tip === 'kg') {
    const kg = nova.kg ?? 0;
    const najteze = Math.max(0, ...radne.filter((s) => !s.drop).map((s) => s.kg ?? 0));
    if (najteze > 0) {
      const zadnje = radne.reduce((a, s) => (s.datum >= a.datum && !s.drop ? s : a), radne[0]).kg ?? najteze;
      const previse = kg > najteze * 1.5 && kg - najteze > 7.5;
      const premalo = kg < zadnje * 0.2 && zadnje >= 10;
      if (!previse && !premalo) return null;
      const m = pomakniZarez(kg, zadnje);
      const j = jedinicaZa(v);
      return {
        broj: tezina(kg, v),
        razlog: previse ? prevedi('Your heaviest so far is {0}.', tezina(najteze, v)) : prevedi('Last time you did {0}.', tezina(zadnje, v)),
        prijedlog: m ? { ...nova, kg: uKg(izKg(m, j), j) } : undefined
      };
    }
  }
  // Another machine can't hand out a rank, so its first weight is anyone's guess.
  if (radne.length || drugaSprava) return null;

  // The first time: only a set that would already be worth the highest rank.
  const mapa = new Map([[v.id, v]]);
  const sada = new Date();
  const jedna = [{ ...nova, treningId: 0, redni: 1, vjezbaId: v.id, zagrijavanje: false, datum: sada.toISOString() }] as Serija[];
  const bodovi = Math.max(0,
    ...Object.values(rangoviKategorija(jedna, mapa, profil, kilaza, sada)).map((k) => k!.info.bodovi),
    ...Object.values(rangoviMisica(jedna, mapa, profil, kilaza, sada)).map((k) => k!.info.bodovi));
  if (bodovi < TITAN) return null;
  return v.tip === 'kg'
    ? { broj: `${tezina(nova.kg ?? 0, v)} × ${rep}`, razlog: prevedi('That would be Titan, the highest rank, on your first set.') }
    : { broj: mn(rep, 'rep'), razlog: prevedi('That would be Titan, the highest rank, on your first set.') };
}
