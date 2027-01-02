import { azurirajProfil } from '../akcije';
import { db } from '../db';
import type { Profil } from '../types';
import { jezik } from './jezik';

/**
 * The terms and the privacy policy someone accepted: the later date on top of public/terms.html and privacy.html. When
 * something that matters changes there, raise it, and everyone is asked again on Today (components/Pristanak.tsx).
 */
export const UVJETI = '2027-01-02';
export const NAJMANJE_GODINA = 16;
export const KONTAKT = 'nplatnjak@gmail.com';

/** The same pages in Croatian, for the app or a phone in Croatian. */
const HRVATSKI: Record<Dokument, string> = { terms: 'uvjeti', privacy: 'privatnost', cookies: 'kolacici' };
export type Dokument = 'terms' | 'privacy' | 'cookies';
export const dokument = (d: Dokument): string => `/${jezik === 'hr' || /^hr\b/i.test(navigator.language) ? HRVATSKI[d] : d}.html`;

type Pristanak = NonNullable<Profil['pristanak']>;

/** What still has to be asked: the terms, and for an account also keeping health data in the cloud. */
export function stoTraziti(profil: Pick<Profil, 'pristanak'> | null | undefined, racun: boolean): { uvjeti: boolean; zdravlje: boolean } {
  return { uvjeti: (profil?.pristanak?.uvjeti ?? '') < UVJETI, zdravlje: racun && !profil?.pristanak?.zdravlje };
}

export const prihvaceniUvjeti = (): Pristanak => ({ uvjeti: UVJETI, prihvaceno: new Date().toISOString() });

/** On a new phone someone signs in before there is a profile to write it in, so it waits here until one comes. */
const KLJUC = 'musculus-pristanak';
export async function zapisiPristanak(novo: Partial<Pristanak>): Promise<void> {
  const profil = await db.profil.get('ja');
  if (profil) return azurirajProfil({ pristanak: { ...prihvaceniUvjeti(), ...profil.pristanak, ...novo } });
  try { localStorage.setItem(KLJUC, JSON.stringify(novo)); } catch { /* asked again on Today */ }
}
export async function prenesiPristanak(): Promise<void> {
  try {
    const ceka = localStorage.getItem(KLJUC);
    const profil = ceka && (await db.profil.get('ja'));
    if (!profil) return;
    localStorage.removeItem(KLJUC);
    // The profile that came from the cloud already says so: nothing to change, and nothing to send back.
    const jos = stoTraziti(profil, true);
    if (jos.uvjeti || jos.zdravlje) await zapisiPristanak(JSON.parse(ceka) as Partial<Pristanak>);
  } catch { /* asked again on Today */ }
}
/** With the account gone, nothing of the kind is in the cloud any more; a new account asks again. */
export async function povuciZdravlje(): Promise<void> {
  const p = (await db.profil.get('ja'))?.pristanak;
  if (p?.zdravlje) await azurirajProfil({ pristanak: { uvjeti: p.uvjeti, prihvaceno: p.prihvaceno } });
}
