/**
 * The app's languages. Every text in the code is in English and is its own key: `prevedi('Start')`. The other languages
 * are lists from those keys to their words (src/jezici), one loaded before anything is drawn, so a text may also stand in
 * a constant. Another language therefore means loading the app again. What is missing from a list is shown in English.
 */
export type Jezik = 'en' | 'hr' | 'de';
export const JEZICI: [Jezik, string][] = [['en', 'English'], ['hr', 'Hrvatski'], ['de', 'Deutsch']];
export const jeJezik = (x: string | null | undefined): x is Jezik => JEZICI.some(([j]) => j === x);
/** The first of the phone's languages that the app speaks: "hr-HR" is Croatian. */
export const jezikMobitela = (popis: readonly string[]): Jezik => popis.map((x) => x.toLowerCase().split('-')[0]).find(jeJezik) ?? 'en';

let rijeci: Record<string, string> = {};
/** The language on the screen now. */
export let jezik: Jezik = 'en';
/** For dates: how the phone's own formatter writes them in this language. */
export let lokala = 'en-GB';

/** Puts a language's words in place; ucitajJezik.ts does it before the app, the tests by hand. */
export function postaviRijeci(j: Jezik, lista: Record<string, string>): void {
  jezik = j;
  rijeci = lista;
  lokala = { en: 'en-GB', hr: 'hr-HR', de: 'de-DE' }[j];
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
