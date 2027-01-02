import { serijeGotovih, type Podaci } from '../stanje';
import type { Serija, Vjezba } from '../types';
import { najboljePoVjezbi, najtezaSerija } from './analiza';
import { najboljeTekst, opisSerije } from './format';

/** Every exercise with finished working sets and its best result in words. */
export function mojiRezultati(p: Podaci, kilaza: number | null): { v: Vjezba; tekst: string }[] {
  const radne = serijeGotovih(p).filter((s) => !s.zagrijavanje);
  const najbolje = najboljePoVjezbi(radne, p.vjezbe, undefined, undefined, kilaza);
  const poVjezbi = new Map<string, Serija[]>();
  for (const s of radne) poVjezbi.set(s.vjezbaId, [...(poVjezbi.get(s.vjezbaId) ?? []), s]);
  return [...poVjezbi].flatMap(([id, serije]) => {
    const v = p.vjezbe.get(id);
    const n = najbolje.get(id);
    // Sets above 10 reps have no 1RM estimate, so those show their heaviest set instead.
    if (!v) return [];
    const usporedive = serije.filter((s) => !s.drugaSprava);
    // Assisted work shows its best set (with the help), since equivalent strict reps mean little in a list.
    return [{ v, tekst: n ? (n.serija.pomoc ? opisSerije(n.serija, v) : najboljeTekst(n.vrijednost, v)) : opisSerije(najtezaSerija(usporedive.length ? usporedive : serije), v) }];
  });
}
