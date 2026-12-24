import { useSyncExternalStore } from 'react';
import { danasKljuc } from './vrijeme';

/**
 * The Android app (android/) is only a shell that opens this website, so nearly every change reaches it by itself. A new
 * APK is needed for the shell alone: its icon, name, permissions. The shell says its number in the address it opens
 * (?apk=6); an older one is shown a screen that downloads the new file (components/NovaVerzija.tsx).
 *
 * Same as versionCode in android/app/build.gradle and as the signed public/Musculus.apk; apk.test.ts checks both.
 */
export const NAJNOVIJI_APK = 6;
export const APK_VERZIJA = '1.5';

/** The versions by the number they say; for one that isn't here the phone is asked (`pitajZaInstalirani`). */
const VERZIJE: Record<number, string> = { 5: '1.4', [NAJNOVIJI_APK]: APK_VERZIJA };

/** Shells before 1.4 don't say their number. */
const BEZ_BROJA = 4;
/** What Chrome gives as the referrer of a page opened by the shell. */
const PAKET = 'android-app://hr.platnjak.musculus';
const KLJUC = 'musculus-apk';
const KASNIJE = 'musculus-apk-kasnije';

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
}
/**
 * What is known about the Android app. A shell that says its number is believed. Otherwise the installed version
 * decides: not every browser says that a page was opened by the shell, and one that forgot its number isn't old.
 */
export function stanjeApka(shell: number | null, inst: string | null, samostalno: boolean): StanjeApka {
  if (shell !== null && shell >= NAJNOVIJI_APK) return { uAppu: true, verzija: APK_VERZIJA, star: false };
  if (inst) return { uAppu: shell !== null || samostalno, verzija: inst, star: starijaVerzija(inst, APK_VERZIJA) };
  return { uAppu: shell !== null, verzija: shell === null ? null : VERZIJE[shell] ?? null, star: shell !== null };
}

const slusaci = new Set<() => void>();
let stanje: StanjeApka | null = null;
const samostalno = () => window.matchMedia?.('(display-mode: standalone)').matches ?? false;
const procitaj = (): StanjeApka => (stanje ??= stanjeApka(ovaj, instalirana, samostalno()));
/** Asks the phone once, after the app has started; whoever shows the version hears about it. */
export async function pitajZaInstalirani(): Promise<void> {
  try {
    const a = await (navigator as SaAplikacijama).getInstalledRelatedApps?.();
    const v = a?.find((x) => x.id === PAKET.slice('android-app://'.length))?.version;
    if (!v) return;
    instalirana = v;
    stanje = null;
    slusaci.forEach((s) => s());
  } catch { /* not in this browser: what the opening said is all there is */ }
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
