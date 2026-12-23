import { useEffect, useRef } from 'react';

/** The app installed from the APK runs in Android's Chrome, and so does the website there. */
export const ANDROID = /Android/.test(navigator.userAgent);

/**
 * What a file picker may show. Android greys out files whose type it reports differently (a .csv often comes as
 * text/comma-separated-values, a backup from a chat as "unknown"), so there every file can be picked; what's inside is checked anyway.
 */
export const vrsteDatoteka = (vrste: string): string | undefined => (ANDROID ? undefined : vrste);

/**
 * Marks the page while the keyboard is up in a browser that shrinks the page for it (Firefox, Samsung Internet, older
 * Chrome). Chrome lays the keyboard over the page and iPhone moves the page, so there it never happens.
 */
export function pratiTipkovnicu(): void {
  let najvisa = window.innerHeight;
  let sirina = window.innerWidth;
  window.addEventListener('resize', () => {
    // Turned on its side: a new height to measure from.
    if (window.innerWidth !== sirina) { sirina = window.innerWidth; najvisa = 0; }
    najvisa = Math.max(najvisa, window.innerHeight);
    const pise = !!document.activeElement?.matches('input, textarea');
    document.documentElement.classList.toggle('tipkovnica', pise && najvisa - window.innerHeight > 140);
  });
}

/** Long presses on links and pictures open the browser's menu ("Open in new tab"); boxes keep theirs, for paste. */
export function bezIzbornika(): void {
  document.addEventListener('contextmenu', (e) => {
    if (!(e.target as Element | null)?.closest?.('input, textarea, .smije-odabir, .greska-tekst')) e.preventDefault();
  });
}

interface Cuvar { onclose: (() => void) | null; destroy(): void }

/**
 * Android's back (the gesture or the button) closes what is open on top instead of leaving the screen under it.
 * iPhone apps have no such back, and older Chrome without CloseWatcher just goes back a screen, as before.
 */
export function useNatrag(otvoreno: boolean, zatvori: () => void): void {
  const zadnji = useRef(zatvori);
  zadnji.current = zatvori;
  useEffect(() => {
    const Klasa = (window as unknown as { CloseWatcher?: new () => Cuvar }).CloseWatcher;
    if (!otvoreno || !ANDROID || !Klasa) return;
    let cuvar: Cuvar | null = null;
    let ziv = true;
    const cuvaj = () => {
      cuvar = new Klasa();
      cuvar.onclose = () => {
        cuvar = null;
        zadnji.current();
        // Still open (a step back inside it, or the person chose to stay): the next back is caught too. At once, not a
        // moment later: a second quick back would slip through and leave the app.
        if (ziv) cuvaj();
      };
    };
    cuvaj();
    return () => { ziv = false; cuvar?.destroy(); };
  }, [otvoreno]);
}
