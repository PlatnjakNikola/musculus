import type { Serija, Trening, Vjezba } from '../types';
import { rekordiUTreningu, vrijednostSerije } from './analiza';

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

const NAZIVI: [number, string][] = [[90, 'Outstanding'], [78, 'Strong'], [62, 'Solid'], [45, 'Steady'], [0, 'Light']];

/**
 * A score for one workout out of 100: how much of the plan got done (55), how the exercises compare with the last
 * time each was done (35), and new records (up to 10). An exercise done for the first time counts as a good start.
 */
export function ocijeniTrening(t: Trening, sveSerije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): OcjenaTreninga {
  const radne = (s: Serija) => !s.zagrijavanje && !s.drop;
  const ove = sveSerije.filter((s) => s.treningId === t.id && radne(s));
  const plan = t.vjezbe.reduce((n, v) => n + v.serije, 0);
  const dovrseno = plan ? Math.min(1, ove.length / plan) : ove.length ? 1 : 0;
  const pocetak = new Date(t.datum).getTime();

  const najbolja = (serije: Serija[], v: Vjezba) => Math.max(0, ...serije.map((s) => vrijednostSerije(v, s, kilaza) ?? 0));
  let zbroj = 0;
  let bolje = 0;
  const ids = [...new Set(ove.map((s) => s.vjezbaId))];
  for (const id of ids) {
    const v = vjezbe.get(id);
    if (!v) continue;
    const sad = najbolja(ove.filter((s) => s.vjezbaId === id), v);
    // The last earlier workout with this exercise.
    const ranije = sveSerije.filter((s) => s.vjezbaId === id && s.treningId !== t.id && radne(s) && new Date(s.datum).getTime() < pocetak);
    const zadnjiId = ranije.reduce<Serija | null>((z, s) => (!z || s.datum > z.datum ? s : z), null)?.treningId;
    const prije = zadnjiId === undefined ? 0 : najbolja(ranije.filter((s) => s.treningId === zadnjiId), v);
    if (!prije) { zbroj += 0.8; continue; }
    if (sad >= prije * 1.005) { zbroj += 1; bolje++; } else if (sad >= prije * 0.98) zbroj += 0.75; else zbroj += 0.4;
  }
  const napredak = ids.length ? zbroj / ids.length : 0;
  const rekordi = t.id === undefined ? 0 : rekordiUTreningu(t.id, sveSerije, vjezbe, kilaza).length;
  const bodovi = Math.round(55 * dovrseno + 35 * napredak + Math.min(10, rekordi * 5));
  return { bodovi, naziv: NAZIVI.find(([od]) => bodovi >= od)![1], serije: ove.length, plan, bolje, vjezbi: ids.length, rekordi };
}
