import type { Profil, Trening } from '../types';
import { dodajDane, kljucTjedna, pocetakTjedna } from './vrijeme';

/** Weeks of training in a row before the body gets a week off. */
export const TJEDANA_DO_ODMORA = 8;

export interface StanjeOdmora {
  /** This week is the rest week. */
  uOdmoru: boolean;
  /** Which training week of the block this is (1 to 8); 0 in the rest week. */
  tjedanBloka: number;
  /** Week keys (Monday dates) of the rest weeks so far, this one included. */
  tjedniOdmora: string[];
}

export const BEZ_ODMORA: StanjeOdmora = { uOdmoru: false, tjedanBloka: 0, tjedniOdmora: [] };

/**
 * After eight weeks in a row with training, the next week is a rest week. A week without training already
 * rested the body, so the count starts again after it. Training anyway in the rest week does not count
 * toward the next eight: the block starts again the Monday after.
 */
export function stanjeOdmora(datumi: Date[], sada: Date, nakon = TJEDANA_DO_ODMORA): StanjeOdmora {
  if (!datumi.length) return { uOdmoru: false, tjedanBloka: 1, tjedniOdmora: [] };
  const tjedni = new Set(datumi.map(kljucTjedna));
  const ovaj = pocetakTjedna(sada).getTime();
  const odmori: string[] = [];
  let zaredom = 0;
  for (let t = pocetakTjedna(new Date(Math.min(...datumi.map((d) => d.getTime())))); t.getTime() < ovaj; t = dodajDane(t, 7)) {
    const k = kljucTjedna(t);
    if (zaredom >= nakon) {
      odmori.push(k);
      zaredom = 0;
    } else {
      zaredom = tjedni.has(k) ? zaredom + 1 : 0;
    }
  }
  if (zaredom >= nakon) return { uOdmoru: true, tjedanBloka: 0, tjedniOdmora: [...odmori, kljucTjedna(sada)] };
  return { uOdmoru: false, tjedanBloka: zaredom + 1, tjedniOdmora: odmori };
}

/**
 * The rest weeks the plan waited in; the streak goes on over them too. Turning rest weeks on or off never changes what is
 * behind: a week nobody trained in was a rest, and one with a workout was one only if they were on at the time.
 */
export function pauze(profil: Pick<Profil, 'tjedanOdmora' | 'izmjene'>, treninzi: Pick<Trening, 'datum' | 'vrsta'>[], sada = new Date()): string[] {
  const datumi = treninzi.filter((t) => !t.vrsta).map((t) => new Date(t.datum));
  const trenirani = new Set(datumi.map(kljucTjedna));
  const ukljuceni = profil.tjedanOdmora !== false;
  const promjena = profil.izmjene?.tjedanOdmora;
  const prijePromjene = (t: string) => promjena !== undefined && t < kljucTjedna(new Date(promjena));
  return stanjeOdmora(datumi, sada).tjedniOdmora.filter((t) => !trenirani.has(t) || (prijePromjene(t) ? !ukljuceni : ukljuceni));
}

/** The rest week for this profile and history: the short home core session is extra and does not count as training. */
export function odmorZa(profil: Pick<Profil, 'tjedanOdmora'>, treninzi: Pick<Trening, 'datum' | 'vrsta'>[], sada = new Date()): StanjeOdmora {
  if (profil.tjedanOdmora === false) return BEZ_ODMORA;
  return stanjeOdmora(treninzi.filter((t) => !t.vrsta).map((t) => new Date(t.datum)), sada);
}
