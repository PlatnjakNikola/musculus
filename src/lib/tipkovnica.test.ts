import { describe, expect, it } from 'vitest';
import { utipkaj } from './tipkovnica';

const kg = { najvise: 6, decimale: true }, rep = { najvise: 3, decimale: false };
const niz = (tipke: string[], p = kg, od = '', svjeze = false) => tipke.reduce((t, k, i) => utipkaj(t, k, p, svjeze && i === 0), od);

describe('number pad', () => {
  it('types a weight, with one point at most', () => {
    expect(niz(['6', '2', '.', '5'])).toBe('62.5');
    expect(niz(['6', '.', '.', '5'])).toBe('6.5');
    expect(niz(['.', '5'])).toBe('0.5');
    expect(niz(['0', '7'])).toBe('7');
  });
  it('takes no point and no fourth digit for reps', () => {
    expect(niz(['1', '.', '2'], rep)).toBe('12');
    expect(niz(['1', '2', '3', '4'], rep)).toBe('123');
  });
  it('starts over in a box just opened, and goes on after that', () => {
    expect(niz(['8', '0'], kg, '62.5', true)).toBe('80');
    expect(niz(['brisi'], kg, '62.5', true)).toBe('');
    expect(niz(['brisi'], kg, '62.5')).toBe('62.');
  });
});
