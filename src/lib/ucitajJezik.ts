import deRijeci from '../jezici/de.json?url&no-inline';
import deOpisi from '../jezici/opisi-de.json?url&no-inline';
import hrRijeci from '../jezici/hr.json?url&no-inline';
import hrOpisi from '../jezici/opisi-hr.json?url&no-inline';
import { jezik, JEZICI, postaviRijeci, prevedi, type Jezik } from './jezik';

/** Which language was picked, and getting its lists. Apart from jezik.ts because only a browser can load them: the tests read the app's code without one. */
const KLJUC = 'musculus-jezik';
const jeJezik = (x: string | null): x is Jezik => JEZICI.some(([j]) => j === x);

function odabrani(): Jezik {
  try {
    const j = localStorage.getItem(KLJUC);
    return jeJezik(j) ? j : 'en';
  } catch { return 'en'; }
}

const LISTE = { hr: { rijeci: hrRijeci, opisi: hrOpisi }, de: { rijeci: deRijeci, opisi: deOpisi } };
const SPREMNIK = 'musculus-jezici';

/**
 * A list, kept on the phone so that the language is there without a connection too. Only the languages somebody uses are
 * downloaded, so the service worker doesn't carry them for everybody. Right after an update with no connection the list
 * of the last version still does: the few new texts are in English until the next start.
 */
async function lista<T>(adresa: string): Promise<T> {
  const spremnik = await window.caches?.open(SPREMNIK).catch(() => undefined);
  const spremljena = await spremnik?.match(adresa);
  if (spremljena) return spremljena.json() as Promise<T>;
  const ista = adresa.replace(/-[^-]*$/, ''), stare = (await spremnik?.keys())?.filter((k) => new URL(k.url).pathname.replace(/-[^-]*$/, '') === ista) ?? [];
  try {
    const r = await fetch(adresa);
    if (!r.ok) throw new Error(`${r.status}`);
    await spremnik?.put(adresa, r.clone()).catch(() => undefined);
    for (const k of stare) void spremnik?.delete(k);
    return await r.json() as T;
  } catch (e) {
    const stara = stare[0] && await spremnik?.match(stare[0]);
    if (stara) return stara.json() as Promise<T>;
    throw e;
  }
}

export async function ucitajJezik(): Promise<void> {
  const j = odabrani();
  if (j === 'en') return;
  try {
    postaviRijeci(j, await lista(LISTE[j].rijeci));
    document.documentElement.lang = j;
    void zaObavijesti();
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
  await (await window.caches?.open(SPREMNIK))?.put('/__obavijesti', Response.json(tekstovi)).catch(() => undefined);
}
