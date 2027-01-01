import { useSyncExternalStore } from 'react';

/**
 * A friend league's invite link (/pridruzi/CODE). The code is kept until it's used, so it survives the first
 * questions and signing in; the League tab then offers to join.
 */
const KLJUC = 'musculus-pozivnica';
const DOGADAJ = 'musculus-pozivnica';

function procitaj(): string | null {
  try {
    return localStorage.getItem(KLJUC);
  } catch {
    return null;
  }
}

function zapisi(kod: string | null) {
  try {
    if (kod) localStorage.setItem(KLJUC, kod);
    else localStorage.removeItem(KLJUC);
  } catch {
    // Without storage the invite is simply not remembered.
  }
  window.dispatchEvent(new Event(DOGADAJ));
}

/** Called before the app starts: an invite link is remembered and the address becomes the League tab. */
export function uhvatiPozivnicu(): void {
  const m = /^\/pridruzi\/([A-Za-z2-9]{8})\/?$/.exec(location.pathname);
  if (!m) return;
  zapisi(m[1].toUpperCase());
  history.replaceState(null, '', '/liga');
}

/** The code in what a friend sent: the whole message, its link, or just the code. */
export const kodPozivnice = (tekst: string): string | null =>
  (/\/pridruzi\/([A-Za-z2-9]{8})(?![A-Za-z0-9])/.exec(tekst) ?? /^([A-Za-z2-9]{8})$/.exec(tekst.trim()))?.[1].toUpperCase() ?? null;

/** An invite pasted in, for when its link opened in another browser than the app. False when there is no whole code in it. */
export function upisiPozivnicu(tekst: string): boolean {
  const kod = kodPozivnice(tekst);
  if (kod) zapisi(kod);
  return !!kod;
}

export const zaboraviPozivnicu = () => zapisi(null);

function pretplati(f: () => void) {
  window.addEventListener(DOGADAJ, f);
  window.addEventListener('storage', f);
  return () => {
    window.removeEventListener(DOGADAJ, f);
    window.removeEventListener('storage', f);
  };
}

export function usePozivnica(): string | null {
  return useSyncExternalStore(pretplati, procitaj, procitaj);
}
