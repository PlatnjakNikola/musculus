import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { isprazniMobitel, pohraniOvajMobitel, pohranaPrijeSpajanja, sadrzajKopije, spojiKopiju, vratiKopiju } from '../akcije';
import { db } from '../db';
import { provjeriKopiju, type Kopija } from './kopija';
import { procitajObavijesti, promijeniAdresu, zapisiObavijesti } from './obavijesti';
import { najdulje } from './najdulje';
import { javiGresku as prijaviGresku } from './greske';
import { javiPonovno, javiPrijatelje, objaviPodsjetnike, serverZna, zaboraviJavljeno } from './podsjetniciServer';
import { zaboraviPozivnicu } from './pozivnica';
import { povuciZdravlje } from './pristanak';
import { cijiPodaci, procitajRacun, PROMJENA, vlasnikPodataka, zapisiRacun, zapisiVlasnika } from './racun';
import { raspakiraj, type StisnutaKopija } from './stisnuto';
import { supabase } from './supabase';
import { prevedi } from './jezik';

/**
 * The account and the cloud copy. Loaded only for someone who signs in (lib/racun decides).
 *
 * The phone stays the source of truth: everything works offline, and the cloud holds one copy of the whole
 * backup per user. Each save says which revision of that copy the phone last saw; if another phone saved in
 * between, the database refuses, and this phone first puts that copy together with its own (lib/spajanje) and
 * saves the result. It also looks for news when the app opens or comes back to the front. So two phones on one
 * account end up the same and neither loses a workout.
 */

export interface Sazetak {
  treninga: number;
  serija: number;
  zadnjiTrening: string | null;
}

export interface OblakMeta {
  revizija: number;
  spremljeno: string;
  uredaj: string | null;
  sazetak: Partial<Sazetak>;
}

export interface Korisnik {
  id: string;
  email: string;
  ime: string | null;
}

const NEMA_MREZE = prevedi('No connection. Try again when you\'re online.');
export type Sinkronizacija = 'mirno' | 'sprema' | 'ceka-mrezu' | 'greska' | 'sukob';
export type RezultatPrijave = 'vraceno' | 'nova' | 'spremljeno' | 'spojeno' | 'sukob';

export interface StanjeOblaka {
  /** The saved sign-in has been checked. */
  spreman: boolean;
  korisnik: Korisnik | null;
  sinkronizacija: Sinkronizacija;
  greska: string | null;
  /** Workouts here that may not be this account's: the user says whether to put them in it. `oblak` null: the account is empty. */
  sukob: { ovdje: Sazetak; oblak: OblakMeta | null } | null;
  /** A longer action in progress, so buttons can wait. */
  radi: 'prijava' | 'vracanje' | 'spajanje' | 'brisanje' | 'odjava' | null;
  /** How the last sign-in ended, for the screen that started it. */
  rezultat: RezultatPrijave | null;
}

let stanje: StanjeOblaka = { spreman: false, korisnik: null, sinkronizacija: 'mirno', greska: null, sukob: null, radi: null, rezultat: null };
const slusaci = new Set<() => void>();

function postavi(p: Partial<StanjeOblaka>) {
  stanje = { ...stanje, ...p };
  for (const f of slusaci) f();
}

export function useOblak(): StanjeOblaka {
  return useSyncExternalStore((f) => { slusaci.add(f); return () => { slusaci.delete(f); }; }, () => stanje, () => stanje);
}

export const procitajOblak = () => stanje;

// ---------------------------------------------------------------------------------------------------------------

export function sazmi(k: Kopija): Sazetak {
  const treninzi = (k.podaci.treninzi as { zavrseno?: string; datum: string }[]).filter((t) => t.zavrseno);
  const zadnji = treninzi.reduce<string | null>((a, t) => (!a || t.datum > a ? t.datum : a), null);
  return { treninga: treninzi.length, serija: (k.podaci.serije as unknown[]).length, zadnjiTrening: zadnji };
}

/**
 * What to do right after signing in, from what is on this phone (null: nothing yet, the first questions are not
 * answered) and what is in the cloud (null: no copy yet). Two histories are put together on their own only when this
 * phone's is from the same account: someone signing in on a friend's phone is asked first, also into an empty account.
 * A phone without training that nobody knows the owner of has only answers to the first questions: the account's stay.
 */
export function odlukaNakonPrijave(ovdje: Sazetak | null, oblak: OblakMeta | null, poznataRevizija: number, ciji: ReturnType<typeof cijiPodaci>): 'posalji' | 'vrati' | 'spoji' | 'pitaj' | 'nista' {
  if (!ovdje) return oblak ? 'vrati' : 'nista';
  if (!oblak) return ciji === 'tudji' ? 'pitaj' : 'posalji';
  // This phone saved the copy that is there now, so its changes simply go on top.
  if (poznataRevizija > 0 && poznataRevizija === oblak.revizija) return 'posalji';
  if (ciji === 'moji') return 'spoji';
  return ovdje.treninga === 0 && ovdje.serija === 0 ? 'vrati' : 'pitaj';
}

export function opisUredaja(ua = navigator.userAgent): string {
  const sustav = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Computer';
  const app = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone);
  return `${sustav}${app ? ' app' : ' browser'}`;
}

/** Messages from Supabase and the network, in words for the user. */
export function porukaGreske(e: unknown): string {
  const poruka = (e as { message?: string })?.message ?? String(e);
  if (/too large/i.test(poruka)) return prevedi('Your backup is over 5 MB, which is more than the cloud copy holds.');
  if (/timed out/i.test(poruka)) return prevedi('The server didn\'t answer. Try again in a moment.');
  if (/fetch|network|load failed|offline/i.test(poruka)) return NEMA_MREZE;
  // Only an account can be missing: deleted from another phone while this one was still signed in.
  if (/violates foreign key/i.test(poruka)) return prevedi('This account was deleted. Sign out, and sign in again if you want a new one.');
  // The sign-in couldn't be renewed just then, so the database saw a stranger.
  if (/permission denied/i.test(poruka)) return prevedi('Your sign-in couldn\'t be checked. Try again in a moment.');
  if (/not signed in|jwt|token/i.test(poruka)) return prevedi('The sign-in expired. Sign in again.');
  return poruka;
}

const mreznaGreska = (e: unknown) => !navigator.onLine || /fetch|network|load failed|timed? ?out/i.test((e as { message?: string })?.message ?? '');

function korisnikIz(s: Session): Korisnik {
  const m = s.user.user_metadata ?? {};
  return { id: s.user.id, email: s.user.email ?? '', ime: (m.full_name as string) || (m.name as string) || null };
}

async function lokalniSazetak(): Promise<Sazetak | null> {
  if (!(await db.profil.get('ja'))) return null;
  const treninzi = await db.treninzi.toArray();
  const zavrseni = treninzi.filter((t) => t.zavrseno);
  return {
    treninga: zavrseni.length,
    serija: await db.serije.count(),
    zadnjiTrening: zavrseni.reduce<string | null>((a, t) => (!a || t.datum > a ? t.datum : a), null)
  };
}

async function dohvatiMeta(): Promise<OblakMeta | null> {
  const { data, error } = await supabase.from('kopije').select('revizija, spremljeno, uredaj, sazetak').limit(1);
  if (error) throw error;
  return (data?.[0] as OblakMeta | undefined) ?? null;
}

// ---------------------------------------------------------------------------------------------------------------
// Saving

/** Counts the user's changes, to notice one made while a save was on its way. */
let brojac = 0;
let tajmer: ReturnType<typeof setTimeout> | undefined;
let tece: Promise<void> | null = null;
let zelim = { provjeri: false, spremi: false };
let zadnjaProvjera = 0;

function zakazi(ms: number) {
  clearTimeout(tajmer);
  tajmer = setTimeout(() => void spremiSad(), ms);
}

/** One thing at a time: a check and a save asked for meanwhile wait for the one that runs. Never throws: the state says how it went. */
function obavi(sto: Partial<typeof zelim>): Promise<void> {
  zelim = { ...zelim, ...sto };
  tece ??= (async () => {
    try {
      while (zelim.provjeri || zelim.spremi) {
        const z = zelim;
        zelim = { provjeri: false, spremi: false };
        if (z.provjeri && !(await provjeri())) continue;
        if (z.spremi || procitajRacun().promjena) await spremi();
      }
    } finally {
      tece = null;
    }
  })();
  return tece;
}

/** Saves now (or right after what is already running). */
export function spremiSad(): Promise<void> {
  clearTimeout(tajmer);
  return obavi({ spremi: true });
}

/** Whether everything here is in the account too, after one more try to save it. */
export async function sveSpremljeno(): Promise<boolean> {
  if (procitajRacun().promjena) await spremiSad();
  const { promjena, sukob } = procitajRacun();
  return !promjena && !sukob;
}

/** Brings in what another phone saved since, then saves what this one has. */
export function uskladiSad(): Promise<void> {
  return obavi({ provjeri: true });
}

/**
 * For the League: waits for the saved sign-in to be checked, or a new one to finish, then brings in what another phone
 * saved. What goes out after it is everything the account has, never only what this phone knew.
 */
export async function uskladiZaLigu(): Promise<void> {
  for (let i = 0; i < 150 && (!stanje.spreman || stanje.radi); i++) await new Promise((r) => setTimeout(r, 100));
  await uskladiSad();
}

/** Only for workouts known to be this account's: nothing is ever joined or saved before the sign-in has settled that. */
export const racunSlozen = () => {
  const r = procitajRacun();
  return !!r.email && !r.sukob && !r.prekinuto && !!stanje.korisnik && vlasnikPodataka() === stanje.korisnik.id;
};

/** Looks whether the cloud copy is newer than the one this phone knows, and joins it in. False when it couldn't look. */
async function provjeri(): Promise<boolean> {
  if (!racunSlozen() || !navigator.onLine) return racunSlozen();
  zadnjaProvjera = Date.now();
  try {
    const { data, error } = await supabase.from('kopije').select('revizija').limit(1);
    if (error) throw error;
    const revizija = Number((data?.[0] as { revizija: number } | undefined)?.revizija ?? 0);
    if (revizija && revizija !== procitajRacun().revizija) await povuci();
    return true;
  } catch (e) {
    javiGresku(e);
    return false;
  }
}

/** Fetches the cloud copy and puts it together with this phone; on a phone with nothing yet, simply brings it here. */
async function povuci(): Promise<void> {
  if (!(await db.profil.get('ja'))) return vratiIzOblaka();
  postavi({ sinkronizacija: 'sprema', greska: null });
  const { kopija, revizija } = await dohvatiKopiju();
  const prije = brojac;
  const slati = await spojiKopiju(kopija);
  // Nothing here that the cloud doesn't have: also when the last save got there but its answer didn't (the app was
  // closed right after), so the same copy isn't sent twice.
  const promjena = slati || brojac !== prije;
  zapisiRacun({ revizija, zadnje: new Date().toISOString(), promjena });
  postavi({ sinkronizacija: 'mirno' });
  // Nothing to save, but this phone now knows more than when the league last heard from it.
  if (!promjena) objaviZaLigu();
}

/** The league checks your place against the XP in the cloud copy. A failure here never touches the backup. */
const objaviZaLigu = () => void import('./liga').then((l) => l.objaviRang()).catch(() => undefined);

function javiGresku(e: unknown) {
  if (mreznaGreska(e)) {
    postavi({ sinkronizacija: 'ceka-mrezu' });
    if (procitajRacun().promjena) zakazi(120_000);
  } else {
    const rijeci = porukaGreske(e);
    postavi({ sinkronizacija: 'greska', greska: rijeci });
    // One that has words of its own, like a sign-in that expired, is for the person; the rest are for whoever makes the app.
    if (rijeci === ((e as { message?: string })?.message ?? String(e)) || /too large/i.test(String((e as Error)?.message))) void prijaviGresku('sync', e);
  }
}

async function spremi(pokusaj = 0): Promise<void> {
  if (!racunSlozen()) return;
  if (!navigator.onLine) {
    postavi({ sinkronizacija: 'ceka-mrezu' });
    return;
  }
  const prije = brojac;
  postavi({ sinkronizacija: 'sprema', greska: null });
  try {
    const k = await sadrzajKopije();
    // Before the first questions are answered there is nothing to keep.
    if (!(k.podaci.profil as unknown[]).length) {
      postavi({ sinkronizacija: 'mirno' });
      return;
    }
    const { data, error } = await supabase.rpc('spremi_kopiju', { p_podaci: k, p_sazetak: sazmi(k), p_osnova: procitajRacun().revizija, p_uredaj: opisUredaja() });
    if (error) throw error;
    if (data === null) {
      // Another phone saved in between: put the two together and save that. Phones saving over each other's shoulder
      // settle in a try or two; more than that is something else.
      if (pokusaj >= 4) throw new Error(prevedi('The cloud copy could not be saved.'));
      if (await dohvatiMeta()) await povuci();
      else zapisiRacun({ revizija: 0 }); // The copy is gone (deleted from another phone): this one starts a new one.
      return spremi(pokusaj + 1);
    }
    const jos = brojac !== prije;
    zapisiRacun({ revizija: Number(data), zadnje: new Date().toISOString(), promjena: jos });
    postavi({ sinkronizacija: 'mirno' });
    objaviZaLigu();
    if (jos) zakazi(30_000);
  } catch (e) {
    javiGresku(e);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Signing in and out

/** Right after a sign-in: bring the cloud copy here, send this phone's there, or ask when both have one. */
export async function prijavaGotova(): Promise<RezultatPrijave> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error(prevedi('The sign-in did not finish. Try again.'));
  const korisnik = korisnikIz(data.session);
  const r = procitajRacun();
  const drugi = r.email !== korisnik.email;
  const ciji = !drugi && r.revizija > 0 ? 'moji' : cijiPodaci(korisnik);
  // The switches for messages were turned on by whoever was signed in here before; someone else chooses for themselves.
  // And the server is told again: what it knows may be about another account, or gone with a deleted one.
  const o = procitajObavijesti();
  if (drugi && (o.trening || o.prijatelji)) zapisiObavijesti({ trening: false, prijatelji: false });
  javiPonovno();
  zapisiRacun({ email: korisnik.email, ime: korisnik.ime, prekinuto: false, sukob: false, ...(drugi ? { revizija: 0, zadnje: null } : {}) });
  // With another email the app does this itself (App), as soon as the account changes.
  if (!drugi && serverZna().prijatelji) void javiPrijatelje(o.prijatelji).catch(() => undefined);
  // Not "Backed up" yet: that is only true once this phone and the cloud copy have been compared.
  postavi({ korisnik, greska: null, sukob: null, sinkronizacija: 'sprema' });
  let meta: Awaited<ReturnType<typeof dohvatiMeta>>;
  let ovdje: Awaited<ReturnType<typeof lokalniSazetak>>;
  try {
    [meta, ovdje] = await Promise.all([dohvatiMeta(), lokalniSazetak()]);
  } catch (e) {
    postavi({ sinkronizacija: mreznaGreska(e) ? 'ceka-mrezu' : 'greska', greska: porukaGreske(e) });
    throw e;
  }
  const odluka = odlukaNakonPrijave(ovdje, meta, drugi ? 0 : r.revizija, ciji);
  if (odluka !== 'pitaj') zapisiVlasnika(korisnik);
  let rezultat: RezultatPrijave = 'nova';
  if (odluka === 'nista') postavi({ sinkronizacija: 'mirno' });
  if (odluka === 'vrati') {
    if (ovdje && !(await pohranaPrijeSpajanja())) await pohraniOvajMobitel();
    await vratiIzOblaka().catch((e: unknown) => {
      postavi({ sinkronizacija: 'greska', greska: porukaGreske(e) });
      throw e;
    });
    rezultat = 'vraceno';
  } else if (odluka === 'spoji') {
    await uskladiSad();
    if (stanje.sinkronizacija !== 'mirno') throw new Error(stanje.greska ?? prevedi('No connection. Your workouts are put together when you\'re back online.'));
    rezultat = 'spojeno';
  } else if (odluka === 'pitaj') {
    zapisiRacun({ sukob: true });
    postavi({ sinkronizacija: 'sukob', sukob: { ovdje: ovdje!, oblak: meta } });
    rezultat = 'sukob';
  } else if (odluka === 'posalji') {
    zapisiRacun({ promjena: true, ...(meta ? {} : { revizija: 0 }) });
    await spremiSad();
    rezultat = 'spremljeno';
  }
  postavi({ rezultat });
  return rezultat;
}

/** Runs an action with its name in the state (a restore inside a sign-in keeps saying "signing in"). */
async function uz<T>(radi: StanjeOblaka['radi'], f: () => Promise<T>): Promise<T> {
  const prije = stanje.radi;
  postavi({ radi: prije ?? radi, greska: null });
  try {
    return await f();
  } catch (e) {
    postavi({ greska: porukaGreske(e) });
    throw e;
  } finally {
    postavi({ radi: prije });
  }
}

/** Google's button hands over an ID token; the nonce is the one whose hash Google put in it. */
export function prijaviTokenom(token: string, nonce: string): Promise<RezultatPrijave> {
  return uz('prijava', async () => {
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce });
    if (error) throw error;
    return prijavaGotova();
  });
}

const OZNAKA_PREUSMJERAVANJA = 'musculus-prijava';

/** The way around Google's button when it does not load: off to Google and back to this page. */
export async function prijaviPreusmjeravanjem(): Promise<void> {
  // Google's page can't open without a network, and the app would be left behind for the browser's own error.
  if (!navigator.onLine) return postavi({ greska: NEMA_MREZE });
  sessionStorage.setItem(OZNAKA_PREUSMJERAVANJA, '1');
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${location.origin}${location.pathname}`, queryParams: { prompt: 'select_account' } }
  });
  if (error) {
    sessionStorage.removeItem(OZNAKA_PREUSMJERAVANJA);
    postavi({ greska: porukaGreske(error) });
  }
}

async function dohvatiKopiju(): Promise<{ kopija: Kopija; revizija: number }> {
  const { data, error } = await supabase.from('kopije').select('podaci, revizija').limit(1);
  if (error) throw error;
  const red = data?.[0] as { podaci: Kopija | StisnutaKopija; revizija: number } | undefined;
  if (!red) throw new Error(prevedi('There is no copy in the cloud yet.'));
  return { kopija: provjeriKopiju(await raspakiraj(red.podaci)), revizija: Number(red.revizija) };
}

/** Replaces what is on this phone with the cloud copy. */
export async function vratiIzOblaka(): Promise<void> {
  await uz('vracanje', async () => {
    const { kopija, revizija } = await dohvatiKopiju();
    await vratiKopiju(kopija, false);
    zapisiRacun({ revizija, zadnje: new Date().toISOString(), promjena: false, sukob: false });
    postavi({ sinkronizacija: 'mirno', sukob: null });
  });
}

async function ucitajSukob(): Promise<void> {
  try {
    const [meta, ovdje] = await Promise.all([dohvatiMeta(), lokalniSazetak()]);
    if (!ovdje || (!meta && !(stanje.korisnik && cijiPodaci(stanje.korisnik) === 'tudji'))) {
      // The other side is gone (account copy deleted, or this phone emptied): nothing left to choose between.
      zapisiRacun({ sukob: false, ...(meta ? {} : { revizija: 0, promjena: true }) });
      postavi({ sinkronizacija: 'mirno', sukob: null });
      if (!meta) zakazi(1_000);
      return;
    }
    postavi({ sinkronizacija: 'sukob', sukob: { ovdje, oblak: meta } });
  } catch (e) {
    postavi({ sinkronizacija: mreznaGreska(e) ? 'ceka-mrezu' : 'greska', greska: porukaGreske(e) });
  }
}

/**
 * What to do with workouts that were on this phone before signing in: put them in the account, or use only the account's,
 * which means starting empty when there is nothing in it yet.
 */
export async function rijesiSukob(izbor: 'zajedno' | 'racun'): Promise<RezultatPrijave> {
  const { korisnik } = stanje;
  const prazan = !stanje.sukob?.oblak;
  return uz('spajanje', async () => {
    if (izbor === 'racun') {
      await pohraniOvajMobitel();
      if (prazan) {
        await isprazniMobitel();
        zapisiRacun({ revizija: 0, zadnje: null, promjena: false, sukob: false });
        postavi({ sinkronizacija: 'mirno', sukob: null });
      } else await vratiIzOblaka();
      zapisiVlasnika(korisnik);
      return prazan ? 'nova' : 'vraceno';
    }
    if (!prazan) await povuci();
    zapisiVlasnika(korisnik);
    zapisiRacun({ sukob: false, promjena: true });
    postavi({ sukob: null, sinkronizacija: 'mirno' });
    await spremiSad();
    return prazan ? 'spremljeno' : 'spojeno';
  });
}

/**
 * Signs out on this phone only. The workouts stay here; what was not saved yet is saved first. No step may hold it up
 * for good: whatever isn't answered in time counts as no connection.
 */
export async function odjavi(): Promise<void> {
  await uz('odjava', async () => {
    const r = procitajRacun();
    if (r.promjena && !r.sukob && !r.prekinuto) await najdulje(10_000, spremiSad()).catch(() => undefined);
    // Reminders belong to the account: this phone gets none after signing out.
    const [o, zna] = [procitajObavijesti(), serverZna()];
    const javljeno = [
      !(o.trening || zna.trening) || await najdulje(5000, objaviPodsjetnike([])).then((x) => x !== 'greska', () => false),
      !(o.prijatelji || zna.prijatelji) || await najdulje(5000, javiPrijatelje(false)).then((x) => x !== 'greska', () => false)
    ];
    zapisiObavijesti({ trening: false, prijatelji: false });
    zaboraviJavljeno();
    if (javljeno.includes(false)) await najdulje(5000, promijeniAdresu()).catch(() => undefined);
    zapisiRacun(null);
    postavi({ korisnik: null, sinkronizacija: 'mirno', sukob: null, rezultat: null });
    await najdulje(5000, supabase.auth.signOut({ scope: 'local' })).catch(() => undefined);
  });
}

/** Deletes the account and the cloud copy. This phone keeps its data; Settings can delete that separately. */
export async function obrisiRacun(): Promise<void> {
  await uz('brisanje', async () => {
    const { error } = await najdulje(20_000, supabase.rpc('obrisi_racun'));
    if (error) throw error;
    // The server forgot this phone with the account, so a new one starts with these off and tells it again. Only the end
    // of a rest needs an address without an account.
    zapisiObavijesti({ trening: false, prijatelji: false, ...(procitajObavijesti().odmor ? {} : { pretplata: null }) });
    zaboraviJavljeno();
    zaboraviPozivnicu();
    await povuciZdravlje();
    // The workouts that stay here are still this person's, whoever signs in next.
    if (stanje.korisnik && cijiPodaci(stanje.korisnik) === 'moji') zapisiVlasnika((await db.profil.get('ja')) ? { email: stanje.korisnik.email } : null);
    zapisiRacun(null);
    postavi({ korisnik: null, sinkronizacija: 'mirno', sukob: null, rezultat: null });
    await najdulje(5000, supabase.auth.signOut({ scope: 'local' })).catch(() => undefined);
  });
}

// ---------------------------------------------------------------------------------------------------------------

/** The sign-in itself is still on this phone, whether or not it could be renewed just now. */
function prijavaSpremljena(): boolean {
  try {
    return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
  } catch {
    return false;
  }
}

function promjenaSesije(dogadaj: AuthChangeEvent, sesija: Session | null) {
  const r = procitajRacun();
  if (sesija) {
    postavi({ spreman: true, korisnik: korisnikIz(sesija) });
    if (sessionStorage.getItem(OZNAKA_PREUSMJERAVANJA)) {
      // Back from Google's page: finish the sign-in here, and take the code out of the address.
      sessionStorage.removeItem(OZNAKA_PREUSMJERAVANJA);
      const url = new URL(location.href);
      url.searchParams.delete('code');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      void uz('prijava', prijavaGotova).catch(() => undefined);
      return;
    }
    if (!r.email) return;
    // Versions before the merge asked which copy to keep; when this phone had saved to the account, there's no question left.
    if (r.sukob && r.revizija > 0) zapisiRacun({ sukob: false, promjena: true });
    if (procitajRacun().sukob) {
      if (!stanje.sukob) void ucitajSukob();
      return;
    }
    // Here after all: an earlier start without a connection may have taken the sign-in for gone.
    if (r.prekinuto && r.email === sesija.user.email) zapisiRacun({ prekinuto: false, promjena: true });
    const vlasnik = vlasnikPodataka();
    if (vlasnik !== sesija.user.id && !stanje.radi) {
      // Signed in since before the app remembered whose the workouts are; otherwise a sign-in that was cut short.
      if (!vlasnik && r.revizija > 0) zapisiVlasnika(korisnikIz(sesija));
      else return void uz('prijava', prijavaGotova).catch(() => undefined);
    }
    // Phones from before kept only the id.
    if (vlasnik === sesija.user.id) zapisiVlasnika(korisnikIz(sesija));
    if (Date.now() - zadnjaProvjera > PROVJERA_MS) void uskladiSad();
    return;
  }
  postavi({ spreman: true, korisnik: null });
  // Signed in here, but the sign-in is gone without signing out (expired, revoked, storage cleared). Without a connection
  // it can't be renewed and reads as none too; it's still kept then, and comes back with the connection.
  if (r.email && !r.prekinuto && (dogadaj === 'SIGNED_OUT' || (dogadaj === 'INITIAL_SESSION' && !prijavaSpremljena()))) zapisiRacun({ prekinuto: true });
}

/** Coming back to the app looks for news from another phone, but not at every glance. */
const PROVJERA_MS = 15_000;
let pokrenuto = false;

/** Starts listening: for the sign-in, for changes to save, and for the moments to save them. Safe to call again. */
export function pokreni(): void {
  if (pokrenuto) return;
  pokrenuto = true;
  window.addEventListener(PROMJENA, () => {
    brojac++;
    zakazi(30_000);
  });
  // Closing or leaving the app is the last chance before iOS freezes it; a save cut short is retried next time.
  document.addEventListener('visibilitychange', () => {
    const r = procitajRacun();
    if (!r.email) return;
    if (document.visibilityState === 'hidden') {
      if (r.promjena) void spremiSad();
    } else if (r.promjena || Date.now() - zadnjaProvjera > PROVJERA_MS) void uskladiSad();
  });
  window.addEventListener('online', () => {
    if (procitajRacun().email) void uskladiSad();
  });
  // Supabase asks not to await other Supabase calls inside this callback, so the work runs right after it.
  supabase.auth.onAuthStateChange((dogadaj, sesija) => {
    setTimeout(() => promjenaSesije(dogadaj, sesija), 0);
  });
}
