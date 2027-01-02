import type { Profil, Trening } from '../types';
import type { Suparnik } from './liga';
import type { StanjeOdmora } from './odmor';
import type { TjedanPlana } from './racun';
import { danasKljuc, dodajDane, kljucTjedna, pocetakTjedna } from './vrijeme';
import { mn } from './format';
import { prevedi } from './jezik';

/**
 * This week and the last one against the plan, as Today shows it ("3 of 4"). The plan of a week is the one it had on its
 * last day, so changing it on Monday doesn't touch the week that just ended.
 */
export function tjedniPlana(treninzi: Pick<Trening, 'datum'>[], profil: Pick<Profil, 'daniTjedno' | 'rasporedi'>, odmor: StanjeOdmora, sada: Date): TjedanPlana[] {
  const ovaj = pocetakTjedna(sada);
  return [ovaj, dodajDane(ovaj, -7)].map((pon) => {
    const t = kljucTjedna(pon);
    const kraj = danasKljuc(dodajDane(pon, 6));
    const tada = profil.rasporedi?.reduce<number | null>((r, x) => (r === null || x.od <= kraj ? x.tjedno : r), null);
    return {
      t,
      plan: Math.max(1, Math.min(7, (pon === ovaj ? null : tada) ?? profil.daniTjedno)),
      gotovo: Math.min(30, treninzi.filter((x) => kljucTjedna(new Date(x.datum)) === t).length),
      odmor: odmor.tjedniOdmora.includes(t)
    };
  });
}

/** Days left in the week of a duel, today included. */
export const danaDoKraja = (sada: Date): number => 7 - ((sada.getDay() + 6) % 7);

const postotak = (plan: number, gotovo: number) => Math.min(100, Math.round((100 * gotovo) / plan));
const jos = (n: number) => (n === 1 ? prevedi('One more workout') : prevedi('{0} more workouts', n));

/** How the duel stands for you, in a sentence that says what to do about it. */
export function presuda(ljudi: Suparnik[]): string {
  const ja = ljudi.find((c) => c.ja);
  const drugi = ljudi.filter((c) => !c.ja);
  if (!ja || !drugi.length) return prevedi('Your opponent left. A new duel starts on Monday.');
  if (ja.odmor) return prevedi('Your rest week: no duel, just recover.');
  const igraju = drugi.filter((c) => !c.odmor);
  if (!igraju.length) return prevedi('{0} is on a rest week, so there\'s no duel this time.', drugi[0].ime);
  const naj = [...igraju].sort((a, b) => b.postotak - a.postotak)[0];
  const nedovrseni = igraju.filter((c) => c.postotak < 100);
  if (ja.postotak === 100) {
    if (!nedovrseni.length) return igraju.length === 1 ? prevedi('You both finished the week: a win each.') : prevedi('Everyone finished the week: a win each.');
    return prevedi('Your week is done, so the win is yours. {0} can still earn one too.', nedovrseni.map((c) => c.ime).join(` ${prevedi('and')} `));
  }
  if (ja.postotak > naj.postotak) return prevedi('You\'re ahead. Finish your week and nobody can take it.');
  const plan = ja.plan ?? 1;
  if (naj.postotak === 100) return prevedi('{0} is done. {1} and you win too.', naj.ime, jos(plan - ja.gotovo));
  let treba = 1;
  while (postotak(plan, ja.gotovo + treba) <= naj.postotak) treba++;
  if (ja.postotak === naj.postotak) return ja.postotak === 0 ? prevedi('Nobody has started yet. Go first.') : prevedi('Dead level. {0} and you\'re in front.', jos(treba));
  return prevedi('{0} is ahead. {1} and you\'re in front.', naj.ime, jos(treba));
}

/** The same people in two leagues play one duel, not two. Without the server's mark they are told apart by name. */
export function bezDuplih<T extends { par?: string; ljudi: { ime: string }[] }>(dvoboji: T[]): T[] {
  const vidjeni = new Set<string>();
  return dvoboji.filter((d) => {
    const k = d.par ?? d.ljudi.map((c) => c.ime).sort().join('|');
    return !vidjeni.has(k) && !!vidjeni.add(k);
  });
}

/** "just now", "3 h ago", "yesterday", "5 days ago". */
export function prijeKoliko(iso: string, sada = new Date()): string {
  const d = new Date(iso);
  const min = Math.floor((sada.getTime() - d.getTime()) / 60_000);
  if (min < 60) return min < 5 ? prevedi('just now') : prevedi('{0} min ago', min);
  // Also past midnight: something from two hours ago isn't "yesterday" yet.
  if (min < 12 * 60) return prevedi('{0} h ago', Math.floor(min / 60));
  const dana = Math.round((new Date(sada.getFullYear(), sada.getMonth(), sada.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5);
  return dana === 0 ? prevedi('{0} h ago', Math.floor(min / 60)) : dana === 1 ? prevedi('yesterday') : prevedi('{0} ago', mn(dana, 'day'));
}
