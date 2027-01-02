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

export async function ucitajJezik(): Promise<void> {
  const j = odabrani();
  if (j === 'en') return;
  try {
    postaviRijeci(j, (await (j === 'hr' ? import('../jezici/hr.json') : import('../jezici/de.json'))).default);
    document.documentElement.lang = j;
  } catch { /* the list couldn't be loaded: English rather than nothing */ }
}

export function odaberiJezik(j: Jezik): void {
  try { localStorage.setItem(KLJUC, j); } catch { /* the phone keeps nothing: English next time */ }
  window.location.reload();
}

/** `Light#theme` and `Light#workout` are both "Light" in English and may differ elsewhere. */
const bezOznake = (s: string) => (s.includes('#') ? s.replace(/#[a-z]+$/, '') : s);

/** The text in the app's language, `{0}`, `{1}` filled in order. */
export function prevedi(tekst: string, ...umetci: (string | number | null | undefined)[]): string {
  const s = rijeci[tekst] ?? bezOznake(tekst);
  return umetci.length ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(umetci[+i] ?? '')) : s;
}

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
  return rijeci[`#${jedan}`]?.split('|')[oblik(n)] ?? (n === 1 ? jedan : vise);
}
