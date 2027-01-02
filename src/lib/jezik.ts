import deRijeci from '../jezici/de.json?url&no-inline';
import deOpisi from '../jezici/opisi-de.json?url&no-inline';
import hrRijeci from '../jezici/hr.json?url&no-inline';
import hrOpisi from '../jezici/opisi-hr.json?url&no-inline';

/**
 * The app's languages. Every text in the code is in English and is its own key: `prevedi('Start')`. The other languages
 * are lists from those keys to their words (src/jezici), one loaded before anything is drawn, so a text may also stand in
 * a constant. Another language therefore means loading the app again. What is missing from a list is shown in English.
 */
export type Jezik = 'en' | 'hr' | 'de';
export const JEZICI: [Jezik, string][] = [['en', 'English'], ['hr', 'Hrvatski'], ['de', 'Deutsch']];

const KLJUC = 'musculus-jezik';
const jeJezik = (x: string | null): x is Jezik => JEZICI.some(([j]) => j === x);

let rijeci: Record<string, string> = {};
/** The language on the screen now. */
export let jezik: Jezik = 'en';
/** For dates: how the phone's own formatter writes them in this language. */
export let lokala = 'en-GB';

function odabrani(): Jezik {
  try {
    const j = localStorage.getItem(KLJUC);
    return jeJezik(j) ? j : 'en';
  } catch { return 'en'; }
}

/** Puts a language's words in place; main.tsx does it before the app, the tests by hand. */
export function postaviRijeci(j: Jezik, lista: Record<string, string>): void {
  jezik = j;
  rijeci = lista;
  lokala = { en: 'en-GB', hr: 'hr-HR', de: 'de-DE' }[j];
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

/** `Light#theme` and `Light#workout` are both "Light" in English and may differ elsewhere. */
const bezOznake = (s: string) => (s.includes('#') ? s.replace(/#[a-z]+$/, '') : s);

/** The text in the app's language, `{0}`, `{1}` filled in order. */
export function prevedi(tekst: string, ...umetci: (string | number | null | undefined)[]): string {
  const s = rijeci[tekst] ?? bezOznake(tekst);
  return umetci.length ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(umetci[+i] ?? '')) : s;
}

/** A number already written out, with the decimal mark of the language: "62.5" or "62,5". Both are read when typed. */
export const decimale = (broj: string): string => (jezik === 'en' ? broj : broj.replace('.', ','));
/** 3861 as "3,861"; elsewhere with a space, since a dot and a comma would both look like decimals to somebody. */
export const tisuce = (n: number): string => n.toLocaleString('en').replaceAll(',', jezik === 'en' ? ',' : '\u00a0');

/** A name in the middle of a sentence. German keeps its nouns in capitals. */
export const malim = (s: string): string => (jezik === 'de' ? s : s.toLowerCase());

/** Which of a word's forms goes with a number: Croatian 1 serija, 2 serije, 5 serija; German and English one and more. */
function oblik(n: number): number {
  if (jezik !== 'hr') return n === 1 ? 0 : 1;
  if (!Number.isInteger(n)) return 1;
  const zadnja = n % 10, dvije = n % 100;
  if (zadnja === 1 && dvije !== 11) return 0;
  return zadnja >= 2 && zadnja <= 4 && (dvije < 12 || dvije > 14) ? 1 : 2;
}

/** The word that goes with a number, without the number. The lists keep its forms under `#set`: "serija|serije|serija". */
export function rijec(n: number, jedan: string, vise = `${jedan}s`): string {
  return rijeci[`#${jedan}`]?.split('|')[oblik(n)] ?? (n === 1 ? bezOznake(jedan) : vise);
}
