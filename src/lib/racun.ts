import { useSyncExternalStore } from 'react';
import { uidIz } from './oznake';

/**
 * What the app remembers about the account without loading the sign-in code: who is signed in on this phone, the
 * cloud copy's revision this phone last saw, and whether there are changes not yet saved. The heavy part
 * (lib/oblak, with Supabase) loads only for someone who signs in.
 */
export interface StanjeRacuna {
  email: string | null;
  ime: string | null;
  /** The revision of the cloud copy this phone last saved or restored; 0 before the first. */
  revizija: number;
  /** When the cloud copy was last saved from this phone. */
  zadnje: string | null;
  /** Something changed since the last save. Kept here so a save cut short by closing the app is retried on the next start. */
  promjena: boolean;
  /** Signed in with workouts here that aren't from this account: the app asks what to do with them before saving. */
  sukob: boolean;
  /** The sign-in ended without signing out (revoked or expired); saving waits for a new sign-in. */
  prekinuto: boolean;
}

const KLJUC = 'musculus-oblak';
const DOGADAJ = 'musculus-oblak';
const PRAZNO: StanjeRacuna = { email: null, ime: null, revizija: 0, zadnje: null, promjena: false, sukob: false, prekinuto: false };

let zapamceno: { tekst: string | null; stanje: StanjeRacuna } | null = null;

export function procitajRacun(): StanjeRacuna {
  let tekst: string | null = null;
  try {
    tekst = localStorage.getItem(KLJUC);
  } catch {
    // Storage blocked: behave as signed out.
  }
  if (zapamceno && zapamceno.tekst === tekst) return zapamceno.stanje;
  let stanje = PRAZNO;
  try {
    if (tekst) stanje = { ...PRAZNO, ...JSON.parse(tekst) };
  } catch {
    stanje = PRAZNO;
  }
  zapamceno = { tekst, stanje };
  return stanje;
}

export function zapisiRacun(promjena: Partial<StanjeRacuna> | null): void {
  const novo = promjena === null ? null : { ...procitajRacun(), ...promjena };
  try {
    if (novo) localStorage.setItem(KLJUC, JSON.stringify(novo));
    else localStorage.removeItem(KLJUC);
  } catch {
    // Without storage the account still works until the app closes.
  }
  window.dispatchEvent(new Event(DOGADAJ));
}

export const PROMJENA = 'musculus-promjena';

/** Something the user did was written to the database: it waits to be saved to the cloud. */
export function oznaciPromjenu(): void {
  const r = procitajRacun();
  if (!r.email) return;
  if (!r.promjena) zapisiRacun({ promjena: true });
  window.dispatchEvent(new Event(PROMJENA));
}

const KLJUC_VLASNIKA = 'musculus-vlasnik';

/** Google addresses are the same whatever the capitals. */
const otisak = (email: string) => (email ? uidIz(email.trim().toLowerCase()) : '');

function procitajVlasnika(): string {
  try {
    return localStorage.getItem(KLJUC_VLASNIKA) ?? '';
  } catch {
    return '';
  }
}

/** The account the workouts on this phone belong to; stays after signing out, so signing in again simply carries on. */
export const vlasnikPodataka = (): string | null => procitajVlasnika().split('|')[0] || null;

/**
 * Whose the workouts here are, as far as this phone knows. The id, and next to it a mark made from the email: someone who
 * deleted the account and makes a new one gets another id, and it's still them.
 */
export function cijiPodaci(k: { id: string; email: string }): 'moji' | 'tudji' | 'ne-zna-se' {
  const [id, mail] = procitajVlasnika().split('|');
  if (!id && !mail) return 'ne-zna-se';
  return id === k.id || (!!mail && mail === otisak(k.email)) ? 'moji' : 'tudji';
}

/** Without an id: the account is deleted, and only the mark of the email says whose the workouts were. */
export function zapisiVlasnika(k: { id?: string; email: string } | null): void {
  try {
    if (k) localStorage.setItem(KLJUC_VLASNIKA, `${k.id ?? ''}|${otisak(k.email)}`);
    else localStorage.removeItem(KLJUC_VLASNIKA);
  } catch {
    // Without storage the app asks again at the next sign-in.
  }
}

function pretplati(f: () => void) {
  window.addEventListener(DOGADAJ, f);
  window.addEventListener('storage', f);
  return () => {
    window.removeEventListener(DOGADAJ, f);
    window.removeEventListener('storage', f);
  };
}

/** The account state for screens that only show it (Today's banner), without loading the sign-in code. */
export function useRacun(): StanjeRacuna {
  return useSyncExternalStore(pretplati, procitajRacun, procitajRacun);
}

/** Signed in on this phone, or just back from Google's sign-in page: the sign-in code has work to do. */
export function trebaOblak(): boolean {
  return !!procitajRacun().email || /[?&]code=/.test(location.search);
}

export const ucitajOblak = () => import('./oblak');

/** What the league may show about you besides your name and weekly XP: rank and DOTS. Kept up to date by the app,
 * sent after each backup. */
export interface Javno { rang: string | null; dots: number | null }
/** Your place on the league ladder as the server keeps it (only counts for a boss, never which exercises). */
export interface Ljestvica {
  sezona: number; liga: number; divizija: number; xp: number; najbolji_bodovi: number;
  boss: { potrebno: number; pr: number; treninga: number } | null;
}
let ljestvica: Ljestvica | null = null;
export const postaviLjestvicu = (l: Ljestvica) => { ljestvica = l; };
export const procitajLjestvicu = () => ljestvica;

/** This week and the last one against your plan, for the duels with friends: only counts. */
export interface TjedanPlana { t: string; plan: number; gotovo: number; odmor: boolean }
let tjedni: TjedanPlana[] = [];
export const postaviTjedne = (t: TjedanPlana[]) => { tjedni = t; };
export const procitajTjedne = () => tjedni;

let javno: Javno | null = null;
export const postaviJavno = (j: Javno) => { javno = j; };
export const procitajJavno = () => javno;
