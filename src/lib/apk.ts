import { danasKljuc } from './vrijeme';

/**
 * The Android app (android/) is only a shell that opens this website, so nearly every change reaches it by itself. A new
 * APK is needed for the shell alone: its icon, name, permissions. The shell says its number in the address it opens
 * (?apk=5); an older one is shown a screen that downloads the new file (components/NovaVerzija.tsx).
 *
 * Same as versionCode in android/app/build.gradle and as the signed public/Musculus.apk; apk.test.ts checks both.
 */
export const NAJNOVIJI_APK = 5;
export const APK_VERZIJA = '1.4';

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

/** Put off for this opening; the next one, or the next day, asks again. */
export function odgodiApk(): void {
  try { sessionStorage.setItem(KASNIJE, danasKljuc()); } catch { /* it comes back on the next load */ }
}

export function trebaNoviApk(): boolean {
  if (ovaj === null || ovaj >= NAJNOVIJI_APK || !navigator.onLine) return false;
  try { return sessionStorage.getItem(KASNIJE) !== danasKljuc(); } catch { return true; }
}
