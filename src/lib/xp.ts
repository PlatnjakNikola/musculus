import type { TipXp } from '../types';

export const XP = {
  trening: 100,
  dodatni: 50,
  zagrijavanje: 20,
  trup: 20,
  rekord: 50,
  maxRekorda: 3,
  tjedniCilj: 150,
  mjerenje: 20,
  test: 50,
  dnevniMax: 300,
  minMinuta: 15
} as const;

export interface UlazXp {
  izPlana: boolean;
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
  opis: string;
}

/**
 * XP for a finished workout. Effort and smart training earn points, kilograms never do,
 * so nobody is pushed into junk sets. Capped per day; under 15 minutes earns nothing.
 */
export function xpZaTrening(u: UlazXp): StavkaXp[] {
  if (u.trajanjeMin < XP.minMinuta) return [];
  const stavke: StavkaXp[] = [];
  stavke.push(
    u.izPlana
      ? { tip: 'trening', xp: XP.trening, opis: 'Trening iz plana' }
      : { tip: 'dodatni', xp: XP.dodatni, opis: 'Dodatni trening' }
  );
  if (u.zagrijavanjeIZglobovi) stavke.push({ tip: 'zagrijavanje', xp: XP.zagrijavanje, opis: 'Zagrijavanje i zglobovi' });
  if (u.imaTrup) stavke.push({ tip: 'trup', xp: XP.trup, opis: 'Trup blok' });
  const rekordi = Math.min(XP.maxRekorda, u.brojRekorda);
  if (rekordi > 0) stavke.push({ tip: 'rekord', xp: rekordi * XP.rekord, opis: rekordi === 1 ? 'Novi rekord' : `Novi rekordi (${rekordi})` });

  // Daily cap applies to everything except the weekly bonus.
  let preostalo = Math.max(0, XP.dnevniMax - u.vecDanas);
  const ograniceno = stavke.map((s) => {
    const xp = Math.min(s.xp, preostalo);
    preostalo -= xp;
    return { ...s, xp };
  }).filter((s) => s.xp > 0);

  if (u.ispunjavaTjedniCilj) ograniceno.push({ tip: 'tjedni_cilj', xp: XP.tjedniCilj, opis: 'Tjedni cilj ispunjen' });
  return ograniceno;
}

export function zbroj(stavke: { xp: number }[]): number {
  return stavke.reduce((a, s) => a + s.xp, 0);
}
