import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error a plain script, without types
import { kljucevi } from '../../scripts/jezici.mjs';
import { OPISI } from '../data/opisi';
import { jezikMobitela, malim, postaviRijeci, prevedi, rijec, type Jezik } from './jezik';

const lista = <T>(ime: string) => JSON.parse(readFileSync(new URL(`../jezici/${ime}.json`, import.meta.url), 'utf8')) as T;
const { svi, neodredeni } = kljucevi() as { svi: Map<string, string[]>; neodredeni: string[] };
const umetci = (s: string) => [...s.matchAll(/\{\d+\}|<\/?\d+>/g)].map(([x]) => x).sort();

afterEach(() => postaviRijeci('en', {}));

describe('texts in the code', () => {
  it('are written out where they are used, so none can be missed', () => {
    // format.ts passes on the word it was given.
    expect(neodredeni.filter((x) => !x.startsWith('lib/format.ts'))).toEqual([]);
  });
});

describe.each(['hr', 'de'] as const)('%s', (jezik: Jezik) => {
  const rijeci = lista<Record<string, string>>(jezik), opisi = lista<Record<string, string[]>>(`opisi-${jezik}`);

  it('has every text, and nothing that is no longer used', () => {
    expect([...svi.keys()].filter((k) => !rijeci[k])).toEqual([]);
    expect(Object.keys(rijeci).filter((k) => !svi.has(k))).toEqual([]);
  });

  it('keeps what is filled in, and the spaces a sentence is joined with', () => {
    const krivo = Object.entries(rijeci).filter(([k, v]) => {
      if (k.startsWith('#')) return v.split('|').length !== (jezik === 'hr' ? 3 : 2);
      const en = k.replace(/#[a-z]+$/, '');
      return `${umetci(en)}` !== `${umetci(v)}` || (en.startsWith(' ') && !v.startsWith(' ')) || (en.endsWith(' ') && !v.endsWith(' ')) || v.includes('—');
    });
    expect(krivo).toEqual([]);
  });

  it('explains every exercise in as many steps as English', () => {
    expect(Object.entries(OPISI).filter(([id, o]) => opisi[id]?.length !== o.koraci.length + 1 || opisi[id].some((x) => !x.trim())).map(([id]) => id)).toEqual([]);
    expect(Object.keys(opisi).filter((id) => !(id in OPISI))).toEqual([]);
  });
});

describe('words with a number', () => {
  it('Croatian has three forms', () => {
    postaviRijeci('hr', { '#set': 'serija|serije|serija' });
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 0, 2.5].map((n) => `${n} ${rijec(n, 'set')}`)).toEqual(
      ['1 serija', '2 serije', '4 serije', '5 serija', '11 serija', '12 serija', '14 serija', '21 serija', '22 serije', '25 serija', '0 serija', '2.5 serije']);
  });
  it('German and English have two, and German nouns stay in capitals', () => {
    postaviRijeci('de', { '#set': 'Satz|Sätze', Legs: 'Beine' });
    expect([1, 2, 0].map((n) => rijec(n, 'set'))).toEqual(['Satz', 'Sätze', 'Sätze']);
    expect(malim(prevedi('Legs'))).toBe('Beine');
    postaviRijeci('en', {});
    expect([rijec(1, 'set'), rijec(3, 'set'), rijec(3, 'person', 'people')]).toEqual(['set', 'sets', 'people']);
  });
});

describe('a text', () => {
  it('takes its parts in any order, and without a translation is in English, its mark left out', () => {
    postaviRijeci('hr', { '{0} instead of {1}': 'Umjesto: {1}, {0}' });
    expect(prevedi('{0} instead of {1}', 'Pull', 'Push')).toBe('Umjesto: Push, Pull');
    expect(prevedi('Light#theme')).toBe('Light');
    expect(prevedi('All {0}#people', 5)).toBe('All 5');
  });
});

describe('the language of a phone', () => {
  it('is the first one in its list that the app speaks, or English', () => {
    expect([['hr-HR', 'en-US'], ['de-AT'], ['en-GB', 'hr'], ['fr-FR', 'de-DE'], ['it-IT'], [], ['HR']].map(jezikMobitela)).toEqual(['hr', 'de', 'en', 'de', 'en', 'en', 'hr']);
  });
});
