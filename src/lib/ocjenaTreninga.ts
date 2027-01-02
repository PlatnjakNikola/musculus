import type { Serija, Trening, Vjezba } from '../types';
import { rekordiUTreningu, vrijednostSerije } from './analiza';
import { prevedi } from './jezik';

/**
 * What a set is compared with last time by. Over 10 reps there is no 1RM estimate good enough for a rank or a PR, but
 * for the same exercise a week later the formula still says which set was better.
 */
const zaUsporedbu = (v: Vjezba, s: Serija, kilaza?: number | null): number | null =>
  vrijednostSerije(v, s, kilaza) ?? (v.tip === 'kg' && s.kg && s.ponavljanja ? s.kg * (1 + s.ponavljanja / 30) : null);

export interface OcjenaTreninga {
  /** 0 to 100. */
  bodovi: number;
  naziv: string;
  /** Working sets done and planned. */
  serije: number;
  plan: number;
  /** Exercises that beat the last time they were done, out of all done. */
  bolje: number;
  vjezbi: number;
  rekordi: number;
}

const NAZIVI: [number, string][] = [[90, prevedi('Outstanding')], [78, prevedi('Strong')], [62, prevedi('Solid')], [45, prevedi('Steady')], [0, prevedi('Light')]];

/**
 * A score for one workout out of 100: how much of the plan got done (55), how the exercises compare with the last
 * time each was done (35), and new records (up to 10). An exercise done for the first time, or on another machine, counts as a good start.
 */
export function ocijeniTrening(t: Trening, sveSerije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): OcjenaTreninga {
  const radne = (s: Serija) => !s.zagrijavanje && !s.drop, usporedive = (s: Serija) => radne(s) && !s.drugaSprava;
  const ove = sveSerije.filter((s) => s.treningId === t.id && radne(s));
  const plan = t.vjezbe.reduce((n, v) => n + v.serije, 0);
  const dovrseno = plan ? Math.min(1, ove.length / plan) : ove.length ? 1 : 0;
  const pocetak = new Date(t.datum).getTime();

  const najbolja = (serije: Serija[], v: Vjezba) => serije.map((s) => zaUsporedbu(v, s, kilaza)).reduce((a, x) => (a === null || (x !== null && x > a) ? x : a), null);
  let zbroj = 0;
  let bolje = 0;
  const ids = [...new Set(ove.map((s) => s.vjezbaId))];
  for (const id of ids) {
    const v = vjezbe.get(id);
    if (!v) continue;
    const sad = najbolja(ove.filter((s) => s.vjezbaId === id && usporedive(s)), v);
    // The last earlier workout with this exercise.
    const ranije = sveSerije.filter((s) => s.vjezbaId === id && s.treningId !== t.id && usporedive(s) && new Date(s.datum).getTime() < pocetak);
    const zadnjiId = ranije.reduce<Serija | null>((z, s) => (!z || s.datum > z.datum ? s : z), null)?.treningId;
    const prije = zadnjiId === undefined ? null : najbolja(ranije.filter((s) => s.treningId === zadnjiId), v);
    if (prije === null || sad === null) { zbroj += 0.8; continue; }
    // With assistance the value is below zero until the first strict rep, so there is no share of it to compare.
    const omjer = prije > 0 ? sad / prije : sad > prije ? 2 : sad === prije ? 1 : 0;
    if (omjer >= 1.005) { zbroj += 1; bolje++; } else if (omjer >= 0.98) zbroj += 0.75; else zbroj += 0.4;
  }
  const napredak = ids.length ? zbroj / ids.length : 0;
  const rekordi = t.id === undefined ? 0 : rekordiUTreningu(t.id, sveSerije, vjezbe, kilaza).length;
  const bodovi = Math.round(55 * dovrseno + 35 * napredak + Math.min(10, rekordi * 5));
  return { bodovi, naziv: NAZIVI.find(([od]) => bodovi >= od)![1], serije: ove.length, plan, bolje, vjezbi: ids.length, rekordi };
}
