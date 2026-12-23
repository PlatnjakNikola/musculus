import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import Dexie from 'dexie';
import { useSyncExternalStore } from 'react';
import { sadrzajKopije, vratiKopiju } from '../akcije';
import { db } from '../db';
import { provjeriKopiju, type Kopija } from './kopija';
import { procitajObavijesti, zapisiObavijesti } from './obavijesti';
import { objaviPodsjetnike } from './podsjetniciServer';
import { procitajRacun, zapisiRacun } from './racun';
import { supabase } from './supabase';

/**
 * The account and the cloud copy. Loaded only for someone who signs in (lib/racun decides).
 *
 * The phone stays the source of truth: everything works offline, and the cloud holds one copy of the whole
 * backup per user. Each save says which revision of that copy the phone last saw; if another phone saved in
 * between, the database refuses and the app asks which one to keep, so nothing is ever overwritten silently.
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
  email: string;
  ime: string | null;
}

export type Sinkronizacija = 'mirno' | 'sprema' | 'ceka-mrezu' | 'greska' | 'sukob';
export type RezultatPrijave = 'vraceno' | 'nova' | 'spremljeno' | 'sukob';

export interface StanjeOblaka {
  /** The saved sign-in has been checked. */
  spreman: boolean;
  korisnik: Korisnik | null;
  sinkronizacija: Sinkronizacija;
  greska: string | null;
  sukob: { ovdje: Sazetak; oblak: OblakMeta } | null;
  /** A longer action in progress, so buttons can wait. */
  radi: 'prijava' | 'vracanje' | 'brisanje' | 'odjava' | null;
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
 * answered) and what is in the cloud (null: no copy yet).
 */
export function odlukaNakonPrijave(ovdje: Sazetak | null, oblak: OblakMeta | null, poznataRevizija: number): 'posalji' | 'vrati' | 'pitaj' | 'nista' {
  if (!oblak) return ovdje ? 'posalji' : 'nista';
  if (!ovdje) return 'vrati';
  // This phone saved the copy that is there now, so its changes simply go on top.
  if (poznataRevizija > 0 && poznataRevizija === oblak.revizija) return 'posalji';
  return 'pitaj';
}

export function opisUredaja(ua = navigator.userAgent): string {
  const sustav = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Computer';
  const app = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone);
  return `${sustav}${app ? ' app' : ' browser'}`;
}

/** Messages from Supabase and the network, in words for the user. */
export function porukaGreske(e: unknown): string {
  const poruka = (e as { message?: string })?.message ?? String(e);
  if (/too large/i.test(poruka)) return 'Your backup is over 5 MB, which is more than the cloud copy holds.';
  if (/fetch|network|load failed|offline/i.test(poruka)) return 'No connection. Try again when you\'re online.';
  if (/not signed in|jwt|token/i.test(poruka)) return 'The sign-in expired. Sign in again.';
  return poruka;
}

const mreznaGreska = (e: unknown) => !navigator.onLine || /fetch|network|load failed|timed? ?out/i.test((e as { message?: string })?.message ?? '');

function korisnikIz(s: Session): Korisnik {
  const m = s.user.user_metadata ?? {};
  return { email: s.user.email ?? '', ime: (m.full_name as string) || (m.name as string) || null };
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

let brojac = 0;
let tihoDo = 0;
let tajmer: ReturnType<typeof setTimeout> | undefined;
let tece: Promise<void> | null = null;
let ponovo = false;

function zakazi(ms: number) {
  clearTimeout(tajmer);
  tajmer = setTimeout(() => void spremiSad(), ms);
}

/** Saves now (or right after a save that is already running). Never throws: the state says how it went. */
export function spremiSad(): Promise<void> {
  clearTimeout(tajmer);
  if (tece) {
    ponovo = true;
    return tece;
  }
  tece = (async () => {
    try {
      do {
        ponovo = false;
        await spremi();
      } while (ponovo);
    } finally {
      tece = null;
    }
  })();
  return tece;
}

async function spremi(pokusaj = 0): Promise<void> {
  const r = procitajRacun();
  if (!r.email || r.sukob || r.prekinuto || !stanje.korisnik) return;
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
    const sazetak = sazmi(k);
    const { data, error } = await supabase.rpc('spremi_kopiju', { p_podaci: k, p_sazetak: sazetak, p_osnova: r.revizija, p_uredaj: opisUredaja() });
    if (error) throw error;
    if (data === null) {
      const meta = await dohvatiMeta();
      // The copy is gone (deleted from another phone): this one starts a new one.
      if (!meta && pokusaj === 0) {
        zapisiRacun({ revizija: 0 });
        return spremi(1);
      }
      if (!meta) throw new Error('The cloud copy could not be saved.');
      zapisiRacun({ sukob: true });
      postavi({ sinkronizacija: 'sukob', sukob: { ovdje: sazetak, oblak: meta } });
      return;
    }
    const jos = brojac !== prije;
    zapisiRacun({ revizija: Number(data), zadnje: new Date().toISOString(), promjena: jos });
    postavi({ sinkronizacija: 'mirno' });
    // The league checks your place against the XP in the copy just saved. A failure here never touches the backup.
    void import('./liga').then((l) => l.objaviRang()).catch(() => undefined);
    if (jos) zakazi(30_000);
  } catch (e) {
    if (mreznaGreska(e)) {
      postavi({ sinkronizacija: 'ceka-mrezu' });
      zakazi(120_000);
    } else {
      postavi({ sinkronizacija: 'greska', greska: porukaGreske(e) });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Signing in and out

/** Right after a sign-in: bring the cloud copy here, send this phone's there, or ask when both have one. */
export async function prijavaGotova(): Promise<RezultatPrijave> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('The sign-in did not finish. Try again.');
  const korisnik = korisnikIz(data.session);
  const r = procitajRacun();
  const drugi = r.email !== korisnik.email;
  zapisiRacun({ email: korisnik.email, ime: korisnik.ime, prekinuto: false, sukob: false, ...(drugi ? { revizija: 0, zadnje: null } : {}) });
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
  const odluka = odlukaNakonPrijave(ovdje, meta, drugi ? 0 : r.revizija);
  let rezultat: RezultatPrijave = 'nova';
  if (odluka === 'nista') postavi({ sinkronizacija: 'mirno' });
  if (odluka === 'vrati') {
    await vratiIzOblaka().catch((e: unknown) => {
      postavi({ sinkronizacija: 'greska', greska: porukaGreske(e) });
      throw e;
    });
    rezultat = 'vraceno';
  } else if (odluka === 'pitaj') {
    zapisiRacun({ sukob: true });
    postavi({ sinkronizacija: 'sukob', sukob: { ovdje: ovdje!, oblak: meta! } });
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

export async function vratiIzOblaka(): Promise<void> {
  await uz('vracanje', async () => {
    const { data, error } = await supabase.from('kopije').select('podaci, revizija').limit(1);
    if (error) throw error;
    const red = data?.[0] as { podaci: Kopija; revizija: number } | undefined;
    if (!red) throw new Error('There is no copy in the cloud yet.');
    const k = provjeriKopiju(red.podaci);
    tihoDo = Number.POSITIVE_INFINITY;
    try {
      await vratiKopiju(k);
    } finally {
      // Dexie reports the restore's own writes a moment later; they are not changes to send back.
      tihoDo = Date.now() + 1500;
    }
    zapisiRacun({ revizija: Number(red.revizija), zadnje: new Date().toISOString(), promjena: false, sukob: false });
    postavi({ sinkronizacija: 'mirno', sukob: null });
  });
}

async function ucitajSukob(): Promise<void> {
  try {
    const [meta, ovdje] = await Promise.all([dohvatiMeta(), lokalniSazetak()]);
    if (!meta || !ovdje) {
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

/** Two phones disagree: keep this one's data (saved over the cloud copy) or the cloud's (replacing this phone's). */
export async function rijesiSukob(izbor: 'ovdje' | 'oblak'): Promise<void> {
  if (izbor === 'oblak') return vratiIzOblaka();
  const meta = await uz(null, dohvatiMeta);
  zapisiRacun({ revizija: meta?.revizija ?? 0, sukob: false, promjena: true });
  postavi({ sukob: null, sinkronizacija: 'mirno' });
  await spremiSad();
}

/** Signs out on this phone only. The workouts stay here; what was not saved yet is saved first. */
export async function odjavi(): Promise<void> {
  await uz('odjava', async () => {
    const r = procitajRacun();
    if (r.promjena && !r.sukob && !r.prekinuto) await spremiSad();
    // Reminders belong to the account: this phone gets none after signing out.
    if (procitajObavijesti().trening) await objaviPodsjetnike([]).catch(() => undefined);
    zapisiObavijesti({ trening: false });
    zapisiRacun(null);
    postavi({ korisnik: null, sinkronizacija: 'mirno', sukob: null, rezultat: null });
    await supabase.auth.signOut({ scope: 'local' });
  });
}

/** Deletes the account and the cloud copy. This phone keeps its data; Settings can delete that separately. */
export async function obrisiRacun(): Promise<void> {
  await uz('brisanje', async () => {
    const { error } = await supabase.rpc('obrisi_racun');
    if (error) throw error;
    zapisiRacun(null);
    postavi({ korisnik: null, sinkronizacija: 'mirno', sukob: null, rezultat: null });
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  });
}

// ---------------------------------------------------------------------------------------------------------------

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
    // Two phones disagreed before the app was closed: show both sides again.
    if (r.email && r.sukob && !stanje.sukob) void ucitajSukob();
    else if (r.email && r.promjena) zakazi(3_000);
    return;
  }
  postavi({ spreman: true, korisnik: null });
  // Signed in here, but the sign-in is gone without signing out (expired, revoked, storage cleared).
  if (r.email && !r.prekinuto && (dogadaj === 'INITIAL_SESSION' || dogadaj === 'SIGNED_OUT')) zapisiRacun({ prekinuto: true });
}

let pokrenuto = false;

/** Starts listening: for the sign-in, for changes to save, and for the moments to save them. Safe to call again. */
export function pokreni(): void {
  if (pokrenuto) return;
  pokrenuto = true;
  Dexie.on('storagemutated', () => {
    if (Date.now() < tihoDo) return;
    brojac++;
    const r = procitajRacun();
    if (!r.email) return;
    if (!r.promjena) zapisiRacun({ promjena: true });
    zakazi(30_000);
  });
  // Closing or leaving the app is the last chance before iOS freezes it; a save cut short is retried next time.
  document.addEventListener('visibilitychange', () => {
    const r = procitajRacun();
    if (!r.email || !r.promjena) return;
    if (document.visibilityState === 'hidden') void spremiSad();
    else zakazi(2_000);
  });
  window.addEventListener('online', () => {
    if (procitajRacun().promjena) zakazi(1_000);
  });
  // Supabase asks not to await other Supabase calls inside this callback, so the work runs right after it.
  supabase.auth.onAuthStateChange((dogadaj, sesija) => {
    setTimeout(() => promjenaSesije(dogadaj, sesija), 0);
  });
}
