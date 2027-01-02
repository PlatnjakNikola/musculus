import type { Ocjena, PlanVjezba, Serija, Trening, Vjezba } from '../types';
import { opisKardija } from './daljina';
import { cisto, jedinicaZa, LB, tezina } from './jedinice';
import { rezervaSerije } from './rad';

export interface ZadnjaSerija {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  metara?: number;
  pomoc?: number;
  ocjena?: Ocjena;
  rir?: number;
  rpe?: number;
}

export interface Prijedlog {
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  metara?: number;
  pomoc?: number;
  poruka: string;
  /** Lighter than last time on purpose: why, what the lighter weight is for, and last time's weight for someone who would rather stay on it. */
  manje?: { kg: number; razlog: string; cemu: string; ostani: Prijedlog & { kg: number } };
}

/** "8–12", or just "10" when the plan asks for exactly ten. */
export const raspon = (pv: Pick<PlanVjezba, 'repMin' | 'repMax'>) => (pv.repMin === pv.repMax ? String(pv.repMin) : `${pv.repMin}–${pv.repMax}`);

/** The usual step between two weights, in kilos: 2.5 or 5 kg plates and dumbbells every 2 kg, or their 5 and 10 lbs cousins. */
export function korak(v: Vjezba): number {
  if (jedinicaZa(v) === 'lbs') return LB * (v.oprema === 'kettlebell' || (v.donjiDio && !v.poRuci) ? 10 : 5);
  if (v.poRuci) return 2;
  if (v.oprema === 'kettlebell') return 4;
  return v.donjiDio ? 5 : 2.5;
}

/** The smallest jump the equipment allows at this weight: light dumbbells go up by 1 kg, plates by 2.5, kettlebells by 4. */
export function najmanjiKorak(v: Vjezba, kg: number): number {
  if (jedinicaZa(v) === 'lbs') return LB * (v.oprema === 'kettlebell' ? 10 : v.poRuci && kg < 20 * LB ? 2.5 : 5);
  if (v.poRuci) return kg < 10 ? 1 : 2;
  if (v.oprema === 'kettlebell') return 4;
  return 2.5;
}

const naKorak = (kg: number, k: number, smjer: 'gore' | 'dolje' | 'najblize') => {
  const x = kg / k;
  return cisto((smjer === 'gore' ? Math.ceil(x - 1e-6) : smjer === 'dolje' ? Math.floor(x + 1e-6) : Math.round(x)) * k);
};

export interface KontekstProgresije {
  /** Earlier workouts with this exercise, newest first, not counting the last one. */
  ranije?: ZadnjaSerija[][];
  /** Days since the exercise was last done. */
  danaOdZadnjeg?: number;
}

/**
 * Working sets from the last three finished workouts that had this exercise, newest first; `ovajId` is left out. The usual
 * machine and another one are two separate stories: each goes on from its own last time.
 */
export function prosliTreninziVjezbe(treninzi: Trening[], serije: Serija[], vjezbaId: string, ovajId?: number, drugaSprava = false): Serija[][] {
  const r: Serija[][] = [];
  // Its own sets first: Today asks this for every exercise of the day, and most of a long history is other ones.
  const njezine = serije.filter((x) => x.vjezbaId === vjezbaId && !x.zagrijavanje && !!x.drugaSprava === drugaSprava);
  if (!njezine.length) return r;
  for (let i = treninzi.length - 1; i >= 0 && r.length < 3; i--) {
    if (treninzi[i].id === ovajId) continue;
    const s = njezine.filter((x) => x.treningId === treninzi[i].id);
    if (s.length) r.push(s.sort((a, b) => a.id! - b.id!));
  }
  return r;
}

/**
 * What to do today after those workouts. Drop sets are lighter on purpose, so they never move the progression, and it goes
 * by the sets the plan asks for: one more or fewer today changes neither the advice nor the weight.
 */
export function prijedlogIzProslih(v: Vjezba, pv: PlanVjezba, prosli: Serija[][], sada = Date.now()): Prijedlog {
  const bezDropa = prosli.map((ss) => ss.filter((s) => !s.drop));
  return prijedlog(v, { ...pv, serije: pv.planirano ?? pv.serije }, bezDropa[0] ?? [], {
    // Besides last time: the two workouts before it (a plateau) and the gap since (a break).
    ranije: bezDropa.slice(1),
    danaOdZadnjeg: prosli[0]?.length ? Math.floor((sada - new Date(prosli[0][0].datum).getTime()) / 864e5) : undefined
  });
}

/**
 * Progressive overload, the way coaches and the ACSM position stand describe it:
 * - Double progression: stay at a weight and add reps until every set reaches the top of the range (or the sets were
 *   easy, 3+ reps left), then add 2.5 % (upper body) or 5 % (lower body), at least one plate or dumbbell step, double
 *   that when the top was passed by 2 or more reps with reps to spare. Then start again at the bottom of the range.
 * - Too few reps: well below the range, take about 4 % off per missing rep so the next session lands in it.
 * - Hard at the bottom of the range: same weight, same reps.
 * - Three workouts at the same weight without one more rep: a plateau, so 10 % off and build back up.
 * - Back after a break: strength holds for about 3 weeks; after that start 10 % lighter, after 6 weeks 20 %.
 * Reps-only exercises add a rep, and once far past the range suggest adding weight or a harder version.
 */
export function prijedlog(v: Vjezba, pv: PlanVjezba, zadnje: ZadnjaSerija[], kontekst: KontekstProgresije = {}): Prijedlog {
  const pauza = kontekst.danaOdZadnjeg ?? 0;
  const tjedana = Math.round(pauza / 7);

  if (v.tip === 'vrijeme') {
    const najbolje = Math.max(0, ...zadnje.map((s) => s.sekunde ?? 0));
    if (v.misic === 'kardio') {
      // A plan that says only how far leaves the time to be written down after.
      const cilj = { ...(pv.metara ? { metara: pv.metara } : {}), ...(pv.repMin >= 60 ? { sekunde: pv.repMin } : {}) };
      const prije = zadnje.at(-1);
      if (!prije || !(prije.sekunde || prije.metara)) return { ...(pv.metara || pv.repMin >= 60 ? cilj : { sekunde: 20 * 60 }), poruka: 'First time: go at a pace you could keep talking at, and log how long you went.' };
      if (pv.metara) return { ...cilj, poruka: `Last time ${opisKardija(prije, v)}.` };
      const metara = zadnje.find((s) => s.sekunde === najbolje)?.metara;
      return { ...(najbolje ? { sekunde: najbolje } : {}), ...(metara || !najbolje ? { metara: metara ?? prije.metara } : {}), poruka: `Last time ${opisKardija(najbolje ? { sekunde: najbolje, metara } : prije, v)}.` };
    }
    if (v.istezanje) return { sekunde: najbolje || 30, poruka: 'Ease into it and breathe out slowly. No bouncing, and stop before it hurts.' };
    if (!najbolje) return { sekunde: 30, poruka: 'First time: hold as long as you can with clean form.' };
    if (pauza >= 21) return { sekunde: Math.max(15, najbolje - 10), poruka: `Back after ${tjedana} weeks: ease in at ${Math.max(15, najbolje - 10)} s.` };
    if (najbolje >= 90) return { sekunde: najbolje, poruka: `${najbolje} s is a long hold. Make it harder instead: a tougher version, or add weight.` };
    return { sekunde: najbolje + 5, poruka: `Last time ${najbolje} s. Goal: 5 s more.` };
  }

  // With help: same reps scheme as weights, but the help goes down. At 2.5 kg or less the next step is a strict rep.
  const sPomoci = zadnje.filter((s) => (s.pomoc ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  if (v.tip === 'ponavljanja' && v.pomoc && sPomoci.length) {
    const pomoc = Math.min(...sPomoci.map((s) => s.pomoc!));
    const naPomoci = sPomoci.filter((s) => s.pomoc === pomoc);
    const prva = naPomoci[0].ponavljanja!;
    if (naPomoci.some((s) => s.ocjena === 'tesko')) {
      return { pomoc, ponavljanja: Math.max(pv.repMin, Math.min(pv.repMax, prva)), poruka: 'Last time felt hard. Same assistance, focus on form.' };
    }
    if (naPomoci.length >= pv.serije && naPomoci.every((s) => s.ponavljanja! >= pv.repMax)) {
      const manje = jedinicaZa(v) === 'lbs' ? 5 * LB : 2.5;
      if (pomoc <= manje + 1e-3) return { ponavljanja: 1, poruka: `Last time every set hit ${pv.repMax} with ${tezina(pomoc, v)} of assistance. Try it without assistance.` };
      return { pomoc: cisto(pomoc - manje), ponavljanja: pv.repMin, poruka: `Last time every set hit ${pv.repMax}: assistance −${tezina(manje, v)}.` };
    }
    return { pomoc, ponavljanja: Math.min(pv.repMax, prva + 1), poruka: 'Same assistance, aim for one more rep.' };
  }

  if (v.tip === 'ponavljanja') {
    const najbolje = Math.max(0, ...zadnje.map((s) => s.ponavljanja ?? 0));
    if (!najbolje) {
      return { ponavljanja: pv.repMin, poruka: v.pomoc ? `First time: if ${pv.repMin} clean reps don't happen without help, enter how much the band or machine takes off.` : 'First time: do as many clean reps as you can.' };
    }
    if (pauza >= 21) return { ponavljanja: Math.max(1, najbolje - 2), poruka: `Back after ${tjedana} weeks: start at ${Math.max(1, najbolje - 2)} and build up again.` };
    if (najbolje >= Math.max(pv.repMax + 3, 15)) {
      return { ponavljanja: najbolje, poruka: `${najbolje} reps is well past ${raspon(pv)}. Add weight (a vest, belt or dumbbell) or a harder version to keep growing.` };
    }
    return { ponavljanja: najbolje + 1, poruka: `Best last time: ${najbolje}. Goal: one more.` };
  }

  const radne = zadnje.filter((s) => (s.kg ?? 0) > 0 && (s.ponavljanja ?? 0) > 0);
  if (radne.length === 0) {
    return { ponavljanja: pv.repMin, poruka: `First time: pick a weight you can lift for ${raspon(pv)} clean reps, with 2 or 3 reps left in the tank.` };
  }

  // Only the sets at the top weight decide; lighter back-off sets say nothing about it.
  const kg = Math.max(...radne.map((s) => s.kg!));
  const naKg = radne.filter((s) => s.kg === kg);
  const prvaSerija = naKg[0].ponavljanja!;
  const k = najmanjiKorak(v, kg);
  // At the lightest weight there is no lighter one to go down to.
  const najlaksa = kg <= k + 1e-3;

  // A break: strength holds for about three weeks, then it's safer to come back a bit lighter.
  if (pauza >= 21) {
    if (najlaksa) return { kg, ponavljanja: pv.repMin, poruka: `Back after ${tjedana} weeks: same weight, and stop well before it gets hard.` };
    const udio = pauza >= 42 ? 0.8 : 0.9;
    const novo = cisto(Math.max(k, Math.min(kg - k, naKorak(kg * udio, k, 'najblize'))));
    return {
      kg: novo, ponavljanja: pv.repMin, poruka: `Back after ${tjedana} weeks: ${tezina(novo, v)} to ease in. You'll be back to ${tezina(kg, v)} quickly.`,
      manje: { kg: novo, razlog: `Back after ${tjedana} weeks.`, cemu: 'ease in', ostani: { kg, ponavljanja: pv.repMin, poruka: `Back after ${tjedana} weeks, at the same weight: stop well before it gets hard.` } }
    };
  }

  // Well below the range: about 4 % off per missing rep lands the next session inside it.
  if (prvaSerija <= pv.repMin - 2) {
    if (najlaksa) return { kg, ponavljanja: prvaSerija + 1, poruka: `Last time ${prvaSerija} ${prvaSerija === 1 ? 'rep' : 'reps'}, below ${raspon(pv)}: same weight, aim for one more rep.` };
    const fali = pv.repMin - prvaSerija;
    const novo = cisto(Math.max(k, Math.min(kg - k, naKorak(kg * (1 - 0.04 * fali), k, 'najblize'))));
    return { kg: novo, ponavljanja: pv.repMin, poruka: `Last time ${prvaSerija} ${prvaSerija === 1 ? 'rep' : 'reps'}, below ${raspon(pv)}: ${tezina(novo, v)} to land in the range.` };
  }

  const rezerve = naKg.map(rezervaSerije);
  if (naKg.some((s, i) => s.ocjena === 'tesko' || rezerve[i] === 0) && prvaSerija < pv.repMax) {
    return { kg, ponavljanja: Math.max(pv.repMin, Math.min(pv.repMax, prvaSerija)), poruka: 'Last time felt hard. Same weight, focus on form.' };
  }

  // A plateau: three workouts at this weight and the first set never got a rep further.
  const ranije = (kontekst.ranije ?? []).slice(0, 2).map((ss) => ss.filter((s) => (s.kg ?? 0) > 0 && (s.ponavljanja ?? 0) > 0));
  if (!najlaksa && ranije.length === 2 && ranije.every((ss) => ss.length && Math.max(...ss.map((s) => s.kg!)) === kg)) {
    const prve = ranije.map((ss) => ss.filter((s) => s.kg === kg)[0].ponavljanja!);
    if (prvaSerija <= Math.max(...prve) && prvaSerija < pv.repMax) {
      const novo = cisto(Math.max(k, Math.min(kg - k, naKorak(kg * 0.9, k, 'najblize'))));
      return {
        kg: novo, ponavljanja: pv.repMax, poruka: `Stuck at ${tezina(kg, v)}. Do ${tezina(novo, v)} for a few weeks, then build back up.`,
        manje: { kg: novo, razlog: `${tezina(kg, v)} three times in a row, no extra rep.`, cemu: 'build up', ostani: { kg, ponavljanja: Math.max(pv.repMin, prvaSerija + 1), poruka: 'Same weight, aim for one more rep.' } }
      };
    }
  }

  const sveDoVrha = naKg.length >= pv.serije && naKg.every((s) => s.ponavljanja! >= pv.repMax);
  const lako = naKg.filter((_, i) => (rezerve[i] ?? 0) >= 3).length >= 2 && naKg.every((s) => s.ponavljanja! >= pv.repMin);
  if (sveDoVrha || lako) {
    // Passed the top by two or more with reps to spare: a bigger jump (ACSM: 2 to 10 %).
    const dalekoPreko = prvaSerija >= pv.repMax + 2 && (rezerve[0] === null || rezerve[0] >= 2);
    const posto = (v.donjiDio ? 0.05 : 0.025) * (dalekoPreko ? 2 : 1);
    const novo = cisto(Math.max(kg + k, naKorak(kg * (1 + posto), k, 'najblize')));
    const razlog = sveDoVrha ? `every set hit ${pv.repMax}` : 'the sets felt easy';
    return { kg: novo, ponavljanja: pv.repMin, poruka: `Last time ${razlog}: +${tezina(novo - kg, v)}.` };
  }
  return { kg, ponavljanja: Math.min(pv.repMax, prvaSerija + 1), poruka: 'Same weight, aim for one more rep.' };
}
