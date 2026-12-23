import type { Vjezba } from '../types';
import { serijeGotovih, type Podaci, type Pregled } from '../stanje';
import { padoviRanga, type PadRanga } from './rangCilj';

const KLJUC = 'musculus-pad-ranga';
const oznaka = (x: PadRanga) => `${x.kategorija}|${x.sada.naziv}|${x.dan.toISOString().slice(0, 10)}`;
const odbijeni = (): string[] => { try { return JSON.parse(localStorage.getItem(KLJUC) ?? '[]') as string[]; } catch { return []; } };

/** The nearest rank about to drop, for Today: one at a time, not one the user chose to let go, and not in a rest week. */
export function padZaDanas(p: Podaci, pr: Pregled): (PadRanga & { vjezba: Vjezba }) | null {
  if (pr.odmor.uOdmoru) return null;
  const ne = odbijeni();
  const x = padoviRanga(serijeGotovih(p), p.vjezbe, p.profil, pr.kilaza).find((y) => !ne.includes(oznaka(y)));
  const vjezba = x && p.vjezbe.get(x.serija.vjezbaId);
  return x && vjezba ? { ...x, vjezba } : null;
}

export function odbijPad(x: PadRanga): void {
  try { localStorage.setItem(KLJUC, JSON.stringify([...odbijeni().slice(-9), oznaka(x)])); } catch { /* shown again next time */ }
}
