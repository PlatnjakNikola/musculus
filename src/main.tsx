// Only latin and latin-ext: Croatian letters live in latin-ext, the rest would just bloat the offline cache.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-ext-700.css';
// Titles and big numbers.
import '@fontsource/anton/latin-400.css';
import '@fontsource/anton/latin-ext-400.css';
// Only the first screen and the quote of the day.
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ocistiPohranu, popraviSpojeneVjezbe } from './akcije';
import { pocistiSlike } from './lib/slike';
import { App } from './App';
import { Zastita } from './components/Zastita';
import { ANDROID, bezIzbornika, pratiTipkovnicu } from './lib/android';
import { pitajZaInstalirani, uhvatiApk } from './lib/apk';
import { javiGresku, opisGreske, zapamtiGresku } from './lib/greske';
import { uhvatiPozivnicu } from './lib/pozivnica';

uhvatiApk();
uhvatiPozivnicu();
if (ANDROID) {
  void pitajZaInstalirani();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void pitajZaInstalirani(); });
  pratiTipkovnicu();
  bezIzbornika();
  // Chrome's own "Add to Home screen" bar lies right over the tab bar; the browser's menu still offers it.
  window.addEventListener('beforeinstallprompt', (e) => e.preventDefault());
}

// Everything lives only on this device: ask the browser not to clear it when space runs low.
navigator.storage?.persist?.().catch(() => undefined);
// After a deploy the old page can ask for a file the new version no longer has; a reload picks up the new one.
window.addEventListener('unhandledrejection', (e) => { zapamtiGresku(opisGreske(e.reason)); void javiGresku('app', e.reason); });
// Only our own scripts: what a browser add-on does on the page is not the app's error.
window.addEventListener('error', (e) => { if (e.error && e.filename.startsWith(window.location.origin)) void javiGresku('app', e.error); });
// Safari also calls it a failure when the page is being left while something still loads: a reload then would fight the new page.
let odlazak = -Infinity;
window.addEventListener('beforeunload', () => { odlazak = performance.now(); });
window.addEventListener('vite:preloadError', () => { if (performance.now() - odlazak > 3000) window.location.reload(); });

// A new version takes over as soon as it is downloaded, so the phone never shows an old one for a whole session.
// Only not in the middle of something a reload would lose: a workout or its summary, a plan being edited or brought in,
// the first questions, an open window or a box someone is typing in.
const usredNecega = () => /^\/(trening|kraj|plan|uvoz|povijest\/(novi|\d+\/uredi))/.test(window.location.pathname)
  || !!document.querySelector('[role="dialog"], [data-bez-osvjezavanja], input:focus, textarea:focus');
const azuriraj = registerSW({
  immediate: true,
  onNeedRefresh() {
    const pokusaj = () => {
      if (usredNecega()) return false;
      void azuriraj(true);
      return true;
    };
    if (!pokusaj()) {
      const sat = setInterval(() => pokusaj() && clearInterval(sat), 3000);
    }
  },
  onRegisteredSW(_url, registracija) {
    // An app on the home screen comes back from the background without loading anything: look for a new version then.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registracija?.update().catch(() => undefined);
    });
  }
});

void ocistiPohranu().catch(() => undefined).then(pocistiSlike);
// Old exercise ids are fixed before the first read, so no screen ever meets one. A failure must not block the app.
popraviSpojeneVjezbe().catch((e: unknown) => javiGresku('baza', e)).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Zastita cijela><App /></Zastita>
    </StrictMode>
  );
});
