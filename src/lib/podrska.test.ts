import { afterEach, describe, expect, it } from 'vitest';
import { postaviRijeci } from './jezik';
import { adresaPlacanja, podrskaVidljiva, PODRSKA, proba } from './podrska';

const prije = { ...PODRSKA };
afterEach(() => { Object.assign(PODRSKA, prije); postaviRijeci('en', {}); });

describe('supporting the app', () => {
  it('is shown to the owner alone until it is turned on', () => {
    expect([null, undefined, '', 'ana@example.com', 'NPlatnjak@gmail.com'].map(podrskaVidljiva)).toEqual([false, false, false, false, true]);
    PODRSKA.svima = true;
    expect(podrskaVidljiva(null)).toBe(true);
  });
  it('goes to Stripe in the language of the app, and says when it is only a test', () => {
    Object.assign(PODRSKA, { tri: '', svoj: '' });
    expect([adresaPlacanja('tri'), proba()]).toEqual([null, false]);
    Object.assign(PODRSKA, { tri: 'https://buy.stripe.com/test_abc', svoj: 'https://buy.stripe.com/test_def' });
    postaviRijeci('hr', {});
    expect([adresaPlacanja('svoj'), proba()]).toEqual(['https://buy.stripe.com/test_def?locale=hr', true]);
  });
  it('is never open to everybody with a test address', () => {
    Object.assign(PODRSKA, prije);
    expect(PODRSKA.svima && (proba() || !PODRSKA.tri || !PODRSKA.svoj)).toBe(false);
  });
});
