import { useSyncExternalStore } from 'react';
import type { Trening } from '../types';
import { procitajTijek } from './tijek';
import { zvukKrajaOdmora } from './zvuk';
import { prevedi } from './jezik';

/**
 * Notifications on this phone: the end of a rest while the app is closed or the phone locked, a reminder to train, and
 * friends. All are off until turned on here, and the choice belongs to the phone, not the profile: another phone asks again.
 */
export interface Obavijesti {
  odmor: boolean;
  trening: boolean;
  /** Duels, friends moving up and fist bumps. */
  prijatelji: boolean;
  /** When the reminder comes, "17:00". */
  sat: string;
  /** This phone's push address, as the servers need it. */
  pretplata: PushSubscriptionJSON | null;
  /** The old address must go, but couldn't yet (no connection): the next start tries again. */
  novaAdresa?: boolean;
  /** The offer on Today was turned down. */
  odbijeno?: boolean;
}

const KLJUC = 'musculus-obavijesti';
const DOGADAJ = 'musculus-obavijesti';
const PRAZNO: Obavijesti = { odmor: false, trening: false, prijatelji: false, sat: '17:00', pretplata: null };
let zapamceno: { tekst: string | null; stanje: Obavijesti } | null = null;

export function procitajObavijesti(): Obavijesti {
  let tekst: string | null = null;
  try { tekst = localStorage.getItem(KLJUC); } catch { /* storage blocked: off */ }
  if (zapamceno && zapamceno.tekst === tekst) return zapamceno.stanje;
  let stanje = PRAZNO;
  try { if (tekst) stanje = { ...PRAZNO, ...JSON.parse(tekst) }; } catch { stanje = PRAZNO; }
  zapamceno = { tekst, stanje };
  return stanje;
}

export function zapisiObavijesti(x: Partial<Obavijesti>): void {
  try { localStorage.setItem(KLJUC, JSON.stringify({ ...procitajObavijesti(), ...x })); } catch { /* stays as it was */ }
  window.dispatchEvent(new Event(DOGADAJ));
}

const slusaj = (f: () => void) => {
  window.addEventListener(DOGADAJ, f);
  window.addEventListener('storage', f);
  return () => { window.removeEventListener(DOGADAJ, f); window.removeEventListener('storage', f); };
};
export const useObavijesti = () => useSyncExternalStore(slusaj, procitajObavijesti, procitajObavijesti);

/** 'dodaj': an iPhone gives web apps notifications only once they are on the Home Screen. */
export function podrska(): 'moze' | 'dodaj' | 'ne' {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'moze';
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return iphone && !window.matchMedia('(display-mode: standalone)').matches ? 'dodaj' : 'ne';
}

const JAVNI_KLJUC: string = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';
const uBajtove = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pretplati(): Promise<PushSubscriptionJSON> {
  // Without a service worker (a private window) this would wait forever.
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, ne) => setTimeout(() => ne(new Error('no service worker')), 10_000))]);
  const kljuc = uBajtove(JAVNI_KLJUC);
  let s = await reg.pushManager.getSubscription();
  const stari = s?.options.applicationServerKey ? new Uint8Array(s.options.applicationServerKey) : null;
  // Made with another key: the server can't use it any more.
  if (s && (!stari || stari.some((b, i) => b !== kljuc[i]))) { await s.unsubscribe(); s = null; }
  s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kljuc });
  return s.toJSON();
}

/** Asks for permission (has to come straight from a tap) and connects this phone. */
export async function dopusti(): Promise<'da' | 'odbijeno' | 'greska'> {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'odbijeno';
    zapisiObavijesti({ pretplata: await pretplati() });
    return 'da';
  } catch {
    return 'greska';
  }
}

/** On every start: the phone's maker may change the address, and permission can be taken back in the phone's settings. */
export async function osvjeziPretplatu(): Promise<void> {
  const o = procitajObavijesti();
  if (podrska() !== 'moze') return;
  if (o.novaAdresa) return promijeniAdresu();
  if (!(o.odmor || o.trening || o.prijatelji)) return;
  // The address stays: App tells the server to forget it, and needs it to say which one.
  if (Notification.permission !== 'granted') { zapisiObavijesti({ odmor: false, trening: false, prijatelji: false }); return; }
  try {
    const nova = await pretplati();
    if (JSON.stringify(nova) !== JSON.stringify(o.pretplata)) zapisiObavijesti({ pretplata: nova });
  } catch {
    // Offline or a private window: the old address is still the best there is.
  }
}

/**
 * A new address for this phone, so whoever still has the old one can't reach it: signing out without a connection can't
 * tell the server. Only the end of a rest needs an address without an account.
 */
export async function promijeniAdresu(): Promise<void> {
  zapisiObavijesti({ novaAdresa: true });
  try {
    const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    await s?.unsubscribe();
    zapisiObavijesti({ pretplata: null, novaAdresa: undefined });
    if (procitajObavijesti().odmor) zapisiObavijesti({ pretplata: await pretplati() });
  } catch {
    // Offline: the next start tries again (osvjeziPretplatu).
  }
}

// ---- The end of a rest ----------------------------------------------------------------------------------------------

/** The server takes no longer rest than this (api/odmor.ts). */
const NAJDULJE_S = 1800;
/** Asked once and it isn't set up, or there is no network: this phone tries on its own instead. */
let bezServera = false;

/** When the running rest ends, whichever screen is open; null without one. Undefined until the app has looked. */
let odmorDo: number | null | undefined;
let zvucniKraj: number | undefined;
let zvuk = true;

/**
 * The rest that runs now, or null when it was skipped or the workout is over. It rings when it ends, on any screen, and
 * its end is kept where the service worker can read it, so a skipped rest's message stays quiet.
 */
export function zapamtiOdmor(kraj: number | null): void {
  if (kraj === odmorDo) return;
  odmorDo = kraj;
  window.clearTimeout(zvucniKraj);
  if (kraj) zvucniKraj = window.setTimeout(() => { zvukKrajaOdmora(zvuk); javiOvdje(); }, kraj - Date.now());
  if (!('caches' in window) || !procitajObavijesti().odmor) return;
  void caches.open('musculus-odmor').then((c) => c.put('/__odmor', new Response(String(kraj ?? 0)))).catch(() => undefined);
}

/**
 * Called whenever the app's data changes: a workout finished or deleted anywhere has no rest any more, and after the
 * phone closed the app a rest still running is picked up again on whatever screen it opens.
 */
export function pratiOdmor(t: Trening | undefined, saZvukom: boolean): void {
  zvuk = saZvukom;
  if (!t) zapamtiOdmor(null);
  else if (!odmorDo) zapamtiOdmor(procitajTijek(t)?.odmorDo ?? null);
}

const NAJAVLJEN = 'musculus-odmor-najavljen';

/** The app is being left: the server is asked to say when the running rest is over, once for each rest. */
export function najaviNaOdlasku(): void {
  if (document.visibilityState !== 'hidden' || !odmorDo) return;
  try {
    if (localStorage.getItem(NAJAVLJEN) === String(odmorDo)) return;
    if (najaviKrajOdmora(odmorDo)) localStorage.setItem(NAJAVLJEN, String(odmorDo));
  } catch {
    // Without storage nobody has turned notifications on either.
  }
}

// keepalive: the request has to survive the app going away a moment later.
const trazi = (tijelo: object) => fetch('/api/odmor', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tijelo) });

/**
 * The app is being left with a rest running: the server is asked to say when it's over. False when it wasn't asked: too
 * long a rest can still be asked for the next time the app is left, and until then this phone tries on its own.
 */
export function najaviKrajOdmora(kraj: number, sada = Date.now()): boolean {
  const o = procitajObavijesti();
  const za = Math.round((kraj - sada) / 1000);
  if (!o.odmor || !o.pretplata || za < 3) return false;
  if (za > NAJDULJE_S) { bezServera = true; return false; }
  void trazi({ pretplata: o.pretplata, za, kraj }).then((r) => { bezServera = !r.ok; }, () => { bezServera = true; });
  return true;
}

/** The rest ran out while the app is in the background and still awake (Android), and no server will say so. */
export function javiOvdje(): void {
  if (!bezServera || document.visibilityState !== 'hidden' || !procitajObavijesti().odmor || Notification.permission !== 'granted') return;
  void navigator.serviceWorker.ready.then((r) => r.showNotification(prevedi('Rest is over'), { body: prevedi('Time for your next set.'), tag: 'odmor', icon: '/icon-192.png', badge: '/badge-96.png', data: { put: '/trening' } })).catch(() => undefined);
}

/**
 * A test five seconds from now, long enough to lock the phone, and how it went. 'ne-znam': the phone was locked
 * meanwhile, and the answer with it, so nobody can say from here.
 */
export async function posaljiProbnu(): Promise<{ ishod: 'poslano' | 'ne-znam' | 'mreza' } | { ishod: 'odbijeno'; razlog: string }> {
  const { pretplata } = procitajObavijesti();
  let otisao = false;
  const gledaj = () => { otisao ||= document.visibilityState === 'hidden'; };
  document.addEventListener('visibilitychange', gledaj);
  try {
    const r = await trazi({ pretplata, za: 5, proba: true });
    if (!r.ok) return { ishod: 'odbijeno', razlog: `server ${r.status}` };
    const { razlog } = (await r.json()) as { razlog: string | null };
    return razlog === null ? { ishod: 'poslano' } : { ishod: 'odbijeno', razlog };
  } catch {
    return { ishod: otisao ? 'ne-znam' : 'mreza' };
  } finally {
    document.removeEventListener('visibilitychange', gledaj);
  }
}
