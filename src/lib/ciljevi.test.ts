import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { glavniCilj, rasponPonavljanja } from './plan';

const bench = VJEZBE.find((v) => v.id === 'bench')!;

describe('several goals at once', () => {
  it('muscle or strength shape the lifting; weight loss and health ride along', () => {
    expect(glavniCilj(['mrsavljenje', 'misici'])).toBe('misici');
    expect(glavniCilj(['mrsavljenje', 'snaga'])).toBe('snaga');
    expect(glavniCilj(['zdravlje', 'mrsavljenje'])).toBe('mrsavljenje');
    expect(glavniCilj(['zdravlje'])).toBe('zdravlje');
  });

  it('strength and muscle together sit between the two', () => {
    expect(rasponPonavljanja('snaga', 'glavna', bench)).toEqual([4, 6]);
    expect(rasponPonavljanja('misici', 'glavna', bench)).toEqual([6, 10]);
    expect(rasponPonavljanja('misici', 'glavna', bench, ['snaga', 'misici'])).toEqual([5, 8]);
    expect(rasponPonavljanja('misici', 'glavna', bench, ['mrsavljenje', 'misici'])).toEqual([6, 10]);
  });
});
