import { useSyncExternalStore } from 'react';
import { ANDROID } from './android';
import { danasKljuc } from './vrijeme';

/**
 * The Android app (android/) is only a shell that opens this website, so nearly every change reaches it by itself. A new
 * APK is needed for the shell alone: its icon, name, permissions. The shell says its number in the address it opens
 * (?apk=7); an older one is shown a screen that updates it (components/NovaVerzija.tsx). From 1.6 on the app also looks
 * for a new version by itself, says so in a notification, and downloads and installs it on one tap.
 *
 * Same as versionCode in android/app/build.gradle, as public/apk.json (what the app itself asks for) and as the signed
 * public/Musculus.apk, which public/Musculus.zip holds as well; apk.test.ts checks them all.
 */
export const NAJNOVIJI_APK = 8;
export const APK_VERZIJA = '1.7';

/** The first app that updates itself; for the ones before it the browser downloads the file. */
const SAM_SE_AZURIRA = 7;
const SAM_OD = '1.6';
/** Opens the app's own update screen (android/…/AzuriranjeActivity.java). */
export const AZURIRAJ_SAM = 'intent://azuriraj#Intent;scheme=musculus;package=hr.platnjak.musculus;end';

/** The versions by the number they say; for one that isn't here the phone is asked (`pitajZaInstalirani`). */
const VERZIJE: Record<number, string> = { 5: '1.4', 6: '1.5', 7: '1.6', [NAJNOVIJI_APK]: APK_VERZIJA };

/** Shells before 1.4 don't say their number. */
const BEZ_BROJA = 4;
/** What Chrome gives as the referrer of a page opened by the shell. */
const PAKET = 'android-app://hr.platnjak.musculus';
const KLJUC = 'musculus-apk';
const KASNIJE = 'musculus-apk-kasnije';
/** "This isn't the Android app": said once, for a site added to the home screen from the browser. */
const NIJE_APP = 'musculus-apk-nije';

/** Which shell opened this page, null for the website. `zapamceno` is the last number a shell on this phone has said. */
export function apkStranice(upit: string, referrer: string, zapamceno: string | null): number | null {
  const broj = /[?&]apk=(\d{1,4})(&|$)/.exec(upit);
  if (broj) return Number(broj[1]);
  if (referrer !== PAKET && !referrer.startsWith(`${PAKET}/`)) return null;
  // Opened from a link or a notification: the shell passes that address on, without its number.
  return Number(zapamceno) || BEZ_BROJA;
}

let ovaj: number | null = null;

/** Called before the app starts: remembers the shell's number and takes it out of the address. */
export function uhvatiApk(): void {
  let zapamceno: string | null = null;
  let sesija: string | null = null;
  try {
    zapamceno = localStorage.getItem(KLJUC);
    sesija = sessionStorage.getItem(KLJUC);
  } catch { /* storage blocked: worked out from this opening alone */ }
  // A reload (a new version of the site) keeps what the opening said.
  ovaj = apkStranice(location.search, document.referrer, zapamceno) ?? (Number(sesija) || null);
  if (ovaj === null) return;
  const upit = new URLSearchParams(location.search);
  const rekao = upit.has('apk');
  try {
    sessionStorage.setItem(KLJUC, String(ovaj));
    if (rekao) localStorage.setItem(KLJUC, String(ovaj));
  } catch { /* asked again next time */ }
  if (rekao) {
    upit.delete('apk');
    history.replaceState(history.state, '', `${location.pathname}${upit.size ? `?${upit}` : ''}${location.hash}`);
  }
}

/** The version Android says is installed, null when it can't or won't say. */
let instalirana: string | null = null;
/** The phone was asked and didn't say that the site itself was added to the home screen from the browser. */
let nijeIzPreglednika = false;

/**
 * Chrome can say which version of the app is on the phone, when the app and the site name each other: the site in its
 * manifest (`related_applications`), the app in `asset_statements`, which only 1.5 and newer have right.
 */
type SaAplikacijama = Navigator & { getInstalledRelatedApps?: () => Promise<{ platform: string; id?: string; version?: string }[]> };

const brojevi = (v: string) => v.split('.').map((x) => parseInt(x) || 0);
export function starijaVerzija(a: string, b: string): boolean {
  const [x, y] = [brojevi(a), brojevi(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}

export interface StanjeApka {
  /** Opened as the installed app, not as a page in the browser. */
  uAppu: boolean;
  /** Which one is on the phone; null when there is none, or it doesn't say. */
  verzija: string | null;
  star: boolean;
  /** Updates itself on one tap. */
  sam: boolean;
  /** Only a guess: it looks like the app and says nothing about itself, which the first ones didn't in every browser. */
  mozda: boolean;
}
/**
 * What is known about the Android app. A shell that says its number is believed. Otherwise the installed version
 * decides: not every browser says that a page was opened by the shell, and one that forgot its number isn't old.
 * `nepoznat`: on Android, without a browser around it, and nobody knows where from. Every app since 1.4 says who it is, so
 * this is an older one, or the site added to the home screen by a browser that can't be asked.
 */
export function stanjeApka(shell: number | null, inst: string | null, samostalno: boolean, nepoznat = false): StanjeApka {
  if (shell !== null && shell >= NAJNOVIJI_APK) return { uAppu: true, verzija: APK_VERZIJA, star: false, sam: true, mozda: false };
  if (inst) return { uAppu: shell !== null || samostalno, verzija: inst, star: starijaVerzija(inst, APK_VERZIJA), sam: !starijaVerzija(inst, SAM_OD), mozda: false };
  if (shell !== null) return { uAppu: true, verzija: VERZIJE[shell] ?? null, star: true, sam: shell >= SAM_SE_AZURIRA, mozda: false };
  return { uAppu: nepoznat, verzija: null, star: nepoznat, sam: false, mozda: nepoznat };
}

const slusaci = new Set<() => void>();
let stanje: StanjeApka | null = null;
const samostalno = () => window.matchMedia?.('(display-mode: standalone)').matches ?? false;
const nijeApp = () => { try { return localStorage.getItem(NIJE_APP) !== null; } catch { return false; } };
const procitaj = (): StanjeApka => (stanje ??= stanjeApka(ovaj, instalirana, samostalno(), ANDROID && nijeIzPreglednika && samostalno() && !nijeApp()));
const izracunajPonovno = () => { stanje = null; slusaci.forEach((s) => s()); };
/** Asks the phone after the app has started, and again when it comes back to the front: it may have been updated meanwhile. */
export async function pitajZaInstalirani(): Promise<void> {
  let izPreglednika = false;
  try {
    const a = await (navigator as SaAplikacijama).getInstalledRelatedApps?.();
    instalirana = a?.find((x) => x.id === PAKET.slice('android-app://'.length))?.version ?? instalirana;
    izPreglednika = !!a?.some((x) => x.platform === 'webapp');
  } catch { /* not in this browser: what the opening said is all there is */ }
  nijeIzPreglednika = !izPreglednika;
  izracunajPonovno();
}
export function ovoNijeApp(): void {
  try { localStorage.setItem(NIJE_APP, '1'); } catch { /* asked again next time */ }
  izracunajPonovno();
}
export const useApk = (): StanjeApka => useSyncExternalStore((s) => { slusaci.add(s); return () => slusaci.delete(s); }, procitaj);

/** Put off for this opening; the next one, or the next day, asks again. */
export function odgodiApk(): void {
  try { sessionStorage.setItem(KASNIJE, danasKljuc()); } catch { /* it comes back on the next load */ }
}

export function trebaNoviApk(): boolean {
  const { uAppu, star } = procitaj();
  if (!uAppu || !star || !navigator.onLine) return false;
  try { return sessionStorage.getItem(KASNIJE) !== danasKljuc(); } catch { return true; }
}
