import deRijeci from '../jezici/de.json?url&no-inline';
import deOpisi from '../jezici/opisi-de.json?url&no-inline';
import hrRijeci from '../jezici/hr.json?url&no-inline';
import hrOpisi from '../jezici/opisi-hr.json?url&no-inline';
import { jeJezik, jezik, jezikMobitela, postaviRijeci, prevedi, type Jezik } from './jezik';

/** Which language was picked, and getting its lists. Apart from jezik.ts because only a browser can load them: the tests read the app's code without one. */
const KLJUC = 'musculus-jezik';

/** Somebody new starts in the phone's language. The theme is written down on every start, so with it there but no language this is a phone from before languages, which stays in English. */
function odabrani(): Jezik {
  try {
    const j = localStorage.getItem(KLJUC);
    if (jeJezik(j)) return j;
    const novi = localStorage.getItem('tema-tamna') === null ? jezikMobitela(navigator.languages) : 'en';
    if (novi !== 'en') localStorage.setItem(KLJUC, novi);
    return novi;
  } catch { return 'en'; }
}

const LISTE = { hr: { rijeci: hrRijeci, opisi: hrOpisi }, de: { rijeci: deRijeci, opisi: deOpisi } };
const SPREMNIK = 'musculus-jezici';

/** After the page has settled, so that the start never waits for the phone to write something down. */
const kasnije = (radi: () => Promise<unknown>) => {
  const pokreni = () => setTimeout(() => void radi().catch(() => undefined), 800);
  if (document.readyState === 'complete') pokreni(); else window.addEventListener('load', pokreni, { once: true });
};
/** "/assets/hr" of "/assets/hr-BX2k1.json": the same list in every version. */
const bezOtiska = (adresa: string) => new URL(adresa, location.href).pathname.replace(/-[^-]*$/, '');

/**
 * A list, kept on the phone so that the language is there without a connection too. Only the languages somebody uses are
 * downloaded, so the service worker doesn't carry them for everybody. Right after an update with no connection the list
 * of the last version still does: the few new texts are in English until the next start.
 */
async function lista<T>(adresa: string): Promise<T> {
  const spremnik = await window.caches?.open(SPREMNIK).catch(() => undefined);
  const spremljena = await spremnik?.match(adresa);
  if (spremljena) return spremljena.json() as Promise<T>;
  try {
    const r = await fetch(adresa);
    if (!r.ok) throw new Error(`${r.status}`);
    const tekst = await r.text();
    kasnije(async () => {
      const c = await window.caches?.open(SPREMNIK);
      if (!c) return;
      await c.put(adresa, new Response(tekst, { headers: { 'Content-Type': 'application/json' } }));
      const nova = new URL(adresa, location.href).href;
      for (const k of await c.keys()) if (k.url !== nova && bezOtiska(k.url) === bezOtiska(adresa)) await c.delete(k);
    });
    return JSON.parse(tekst) as T;
  } catch (e) {
    const stara = (await spremnik?.keys())?.find((k) => bezOtiska(k.url) === bezOtiska(adresa)), odgovor = stara && await spremnik?.match(stara);
    if (odgovor) return odgovor.json() as Promise<T>;
    throw e;
  }
}

export async function ucitajJezik(): Promise<void> {
  const j = odabrani();
  if (j === 'en') return;
  try {
    postaviRijeci(j, await lista(LISTE[j].rijeci));
    document.documentElement.lang = j;
    kasnije(async () => {
      await zaObavijesti();
      // How to do the exercises too, before somebody needs it in a gym without a signal.
      if (!(await window.caches?.match(LISTE[j].opisi, { cacheName: SPREMNIK }))) await prevedeniOpisi();
    });
  } catch { /* the list couldn't be loaded: English rather than nothing */ }
}

let opisi: Promise<Record<string, string[]>> | undefined;
/** How to do the exercises, in the app's language: the steps of each, its key point last. Nothing in English, which has its own. */
export function prevedeniOpisi(): Promise<Record<string, string[]>> {
  if (jezik === 'en') return Promise.resolve({});
  opisi ??= lista<Record<string, string[]>>(LISTE[jezik].opisi).catch(() => { opisi = undefined; return {}; });
  return opisi;
}

export async function odaberiJezik(j: Jezik): Promise<void> {
  try { localStorage.setItem(KLJUC, j); } catch { /* the phone keeps nothing: English next time */ }
  if (j === 'en') await window.caches?.delete(SPREMNIK).catch(() => false);
  window.location.reload();
}

/** What the service worker says on its own, when the app is closed (public/push-sw.js). */
async function zaObavijesti(): Promise<void> {
  const tekstovi = {
    odmor: [prevedi('Rest is over'), prevedi('Time for your next set.')],
    proba: [prevedi('Notifications work'), prevedi('This is how the end of a rest will look.')]
  };
  await (await window.caches?.open(SPREMNIK))?.put('/__obavijesti', new Response(JSON.stringify(tekstovi)));
}
