import { porukaGreske, racunSlozen } from './oblak';
import { procitajJavno, procitajLjestvicu, procitajTjedne, type Javno } from './racun';
import { supabase } from './supabase';
import { pripremiIzBaze } from './zaLigu';

/**
 * The league's calls (supabase/migrations/0002_liga.sql). Loaded only for someone signed in. The server works out
 * who is asking from the sign-in, and counts weekly XP from the cloud backup.
 */

export interface ClanGrupe { ime: string; rang: string | null; xp: number; mjesto: number; ja: boolean }
export interface Ishod { tjedan: string; mjesto: number; od: number; xp: number; promjena: -1 | 0 | 1; liga: number; obracunato_u: string }
export interface MojaLiga {
  tjedan: string;
  ime: string;
  vidljiv: boolean;
  liga: number;
  xp: number;
  ishod: Ishod | null;
  grupa: ClanGrupe[] | null;
  gore: number | null;
  dolje: number | null;
}
/** One person in the season's standings. */
export interface RedRanga { ime: string; rang: string | null; liga: number; divizija: number; xp: number; bodovi: number; mjesto: number; ja: boolean }
export interface RangServer {
  sezona: number; ime: string; vidljiv: boolean; mjesto: number | null; od: number;
  oko: RedRanga[] | null; vrh: RedRanga[] | null; legende: RedRanga[] | null;
}
export interface MojaSezona { sezona: number; mjesto: number; od: number }
export interface DotsRed { ime: string; rang: string | null; dots: number; mjesto: number; ja: boolean }
export interface DotsLjestvica { lista: DotsRed[]; mjesto: number | null; od: number }
export interface MalaLigaKratko { id: string; ime: string; vlasnik: boolean; clanova: number; mjesto: number }
export interface ClanMale { clan: number | null; ime: string; rang: string | null; liga: number; divizija: number; xp: number; bodovi: number; dots: number | null; ja: boolean; vlasnik: boolean }
export interface MalaLiga { id: string; ime: string; kod: string; vlasnik: boolean; clanovi: ClanMale[] }
export interface Pozivnica { id: string; ime: string; vlasnik: string | null; clanova: number; clan: boolean; izbacen: boolean }

function poruka(e: { message: string; code?: string }): string {
  // Before 0002 is run in Supabase, the functions don't exist yet.
  if (e.code === 'PGRST202') return 'The league isn\'t set up on the server yet.';
  return porukaGreske(e);
}

async function poziv<T>(ime: string, argumenti?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(ime, argumenti);
  if (error) throw new Error(poruka(error));
  return data as T;
}

/** This week's XP from the backup, plus rank and DOTS, then a place in a group once there is XP. */
export const azurirajLigu = (javno: Javno | null = procitajJavno()) => poziv<null>('azuriraj_ligu', { p_javno: javno });
/**
 * After each backup: your rank and DOTS, and your place on the ladder (the server checks it against the backup's XP). Then the
 * week for the duels; trouble with that never touches the league.
 */
export async function objaviRang(): Promise<void> {
  // Never for workouts that may not be this account's: until that question is answered, nothing of them gets out.
  if (!racunSlozen()) return;
  await pripremiIzBaze();
  await poziv<null>('objavi_rang', { p_stanje: procitajLjestvicu(), p_javno: procitajJavno() });
  await objaviTjedne().catch(() => undefined);
}

// -- Friends: duels, news and fist bumps (supabase/migrations/0007_prijatelji.sql) ---------------------------------------

export interface Suparnik { ime: string; ja: boolean; plan: number | null; gotovo: number; odmor: boolean; postotak: number; pobjeda: number }
/** `par` is the same for the same people in two leagues (from 0009 on). */
export interface Dvoboj { liga: string; par?: string; ljudi: Suparnik[] }
export interface ProsliDvoboj { liga: string; par?: string; pobjeda: boolean; ljudi: { ime: string; ja: boolean; postotak: number; pobjeda: boolean | null }[] }
export interface Vijest { id: number; ime: string; ja: boolean; vrsta: 'liga' | 'rang' | 'tjedan'; sto: string; nastalo: string; saka: number; moja: boolean }
export interface Prijatelji { tjedan: string; dijeli: boolean; ceka: boolean; dvoboji: Dvoboj[]; prosli: ProsliDvoboj[]; vijesti: Vijest[] }

/** The server part isn't there (0007 not run yet): everything about friends stays out of sight until the app starts again. */
let bezPrijatelja = false;
async function prijateljski<T>(ime: string, argumenti?: Record<string, unknown>): Promise<T | null> {
  if (bezPrijatelja) return null;
  const { data, error } = await supabase.rpc(ime, argumenti);
  if (error?.code === 'PGRST202') { bezPrijatelja = true; return null; }
  if (error) throw new Error(poruka(error));
  return data as T;
}
async function objaviTjedne(): Promise<void> {
  const tjedni = procitajTjedne();
  if (tjedni.length) await prijateljski('objavi_tjedne', { p_tjedni: tjedni });
}
export const ucitajPrijatelje = () => prijateljski<Prijatelji>('prijatelji');
/** How many fist bumps there are now; null when it's gone. */
export const udariSaku = (id: number) => prijateljski<number>('saka', { p_vijest: id });
export const postaviDijeljenje = (da: boolean) => prijateljski<null>('postavi_dijeljenje', { p_da: da });
export const rangLigeServer = () => poziv<RangServer>('rang_lige');
/** Your place in the seasons that are over (0012). */
export const mojeSezone = () => poziv<MojaSezona[]>('moje_sezone');
export const mojaLiga = () => poziv<MojaLiga>('moja_liga');
export const postaviIgraca = (ime: string, vidljiv: boolean) => poziv<string>('postavi_igraca', { p_ime: ime, p_vidljiv: vidljiv });
export const dotsLjestvica = () => poziv<DotsLjestvica>('dots_ljestvica');
export const stvoriMaluLigu = (ime: string) => poziv<{ id: string; kod: string }>('stvori_malu_ligu', { p_ime: ime });
export const pozivnica = (kod: string) => poziv<Pozivnica | null>('pozivnica', { p_kod: kod });
export const pridruziSe = (kod: string) => poziv<string>('pridruzi_se', { p_kod: kod });
export const mojeMaleLige = () => poziv<MalaLigaKratko[]>('moje_male_lige');
export const malaLiga = (id: string) => poziv<MalaLiga | null>('mala_liga', { p_id: id });
export const napustiMaluLigu = (id: string) => poziv<null>('napusti_malu_ligu', { p_id: id });
export const preimenujMaluLigu = (id: string, ime: string) => poziv<string>('preimenuj_malu_ligu', { p_id: id, p_ime: ime });
export const obrisiMaluLigu = (id: string) => poziv<null>('obrisi_malu_ligu', { p_id: id });
export const izbaciIzMaleLige = (id: string, clan: number) => poziv<null>('izbaci_iz_male_lige', { p_id: id, p_clan: clan });

export const linkPozivnice = (kod: string) => `${location.origin}/pridruzi/${kod}`;

/** Sends a league's invite link through the phone's share sheet, or copies it; says which happened (null: neither). */
export async function podijeliPozivnicu(ime: string, kod: string): Promise<'podijeljeno' | 'kopirano' | null> {
  const url = linkPozivnice(kod);
  if (navigator.share) {
    try {
      await navigator.share({ title: ime, text: `Join my league "${ime}" on Musculus`, url });
      return 'podijeljeno';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return null;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'kopirano';
  } catch {
    return null;
  }
}
