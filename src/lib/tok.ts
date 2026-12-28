import type { PlanVjezba, Serija, Vjezba } from '../types';
import { cisto } from './jedinice';

/** Positions of the superset that exercise i belongs to (just [i] when it stands alone). */
export function grupa(vjezbe: PlanVjezba[], i: number): number[] {
  let od = i;
  while (od > 0 && vjezbe[od].uz) od--;
  let doo = i;
  while (doo + 1 < vjezbe.length && vjezbe[doo + 1].uz) doo++;
  return Array.from({ length: doo - od + 1 }, (_, k) => od + k);
}

/** Drop sets only make sense with a weight to drop. */
export const imaDrop = (pv: PlanVjezba, v: Vjezba | undefined) => !!pv.dropset && v?.tip === 'kg';
/** How many drops come after the last working set. */
export const brojDropova = (pv: PlanVjezba, v: Vjezba | undefined) => (imaDrop(pv, v) ? Math.max(1, pv.dropova ?? 1) : 0);

export interface Napravljeno {
  /** Working sets done today, without warm-ups and drop sets. */
  radne: number;
  drop: number;
}

/** What the next set of one exercise is: a planned one, the drop set, or nothing (done). */
export function sljedecaSerija(pv: PlanVjezba, v: Vjezba | undefined, n: Napravljeno): 'radna' | 'drop' | null {
  if (n.radne < pv.serije) return 'radna';
  if (n.drop < brojDropova(pv, v)) return 'drop';
  return null;
}

/**
 * Where to go after a set of exercise i, and whether a rest comes first.
 * Alone: stay until its sets are done, then the next unfinished exercise. Superset: one set of each in turn,
 * the rest after the last one in the round. A drop set follows its last set straight away. 'kraj' when all is done.
 */
export function nakonSerije(
  vjezbe: PlanVjezba[],
  i: number,
  sljedeca: (j: number) => 'radna' | 'drop' | null
): { idx: number | 'kraj'; odmor: boolean } {
  if (sljedeca(i) === 'drop') return { idx: i, odmor: false };
  const ostaje = (j: number) => sljedeca(j) !== null;
  const g = grupa(vjezbe, i);
  const sljedecaNeGotova = (od: number) => {
    for (let j = od; j < vjezbe.length; j++) if (ostaje(j)) return j;
    for (let j = 0; j < od; j++) if (ostaje(j)) return j;
    return null;
  };
  if (g.length === 1) {
    if (ostaje(i)) return { idx: i, odmor: true };
    const j = sljedecaNeGotova(i + 1);
    return j === null ? { idx: 'kraj', odmor: false } : { idx: j, odmor: true };
  }
  const iza = g.filter((j) => j > i && ostaje(j));
  if (iza.length) return { idx: iza[0], odmor: false };
  const krug = g.filter(ostaje);
  if (krug.length) return { idx: krug[0], odmor: true };
  const j = sljedecaNeGotova(g.at(-1)! + 1);
  return j === null ? { idx: 'kraj', odmor: false } : { idx: j, odmor: true };
}

/** Counts of today's sets per exercise. */
export function napravljeno(serije: Serija[], vjezbaId: string): Napravljeno {
  const ove = serije.filter((s) => s.vjezbaId === vjezbaId && !s.zagrijavanje);
  return { radne: ove.filter((s) => !s.drop).length, drop: ove.filter((s) => s.drop).length };
}

/** About 20 % lighter, on the nearest step that exists on the bar or the rack, and always at least one step lighter. */
export function kilazaDropa(kg: number, korak: number): number {
  const blizu = Math.round((kg * 0.8) / korak) * korak;
  return cisto(Math.max(korak, Math.min(blizu, kg - korak)));
}

/** Rest when the plan doesn't say: heavy lifts that carry a rank 2.5 min, other compounds 2 min, isolation and core 75 s. */
export function zadaniOdmor(v: Vjezba): number {
  if (v.standard && (v.tip === 'kg' || v.pomoc)) return 150;
  if (!v.raspon && v.kategorija !== 'ostalo' && v.kategorija !== 'trup' && v.tip !== 'vrijeme') return 120;
  return 75;
}
