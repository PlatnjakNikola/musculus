import { useEffect, useRef } from 'react';

/** The app installed from the APK runs in Android's Chrome, and so does the website there. */
export const ANDROID = /Android/.test(navigator.userAgent);

/**
 * What a file picker may show. Android greys out files whose type it reports differently (a .csv often comes as
 * text/comma-separated-values, a backup from a chat as "unknown"), so there every file can be picked; what's inside is checked anyway.
 */
export const vrsteDatoteka = (vrste: string): string | undefined => (ANDROID ? undefined : vrste);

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
