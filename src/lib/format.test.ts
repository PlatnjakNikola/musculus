import { expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { imeIOprema, iznimkaNapora } from './format';

it('a name and its equipment come apart, and together they are the whole name again', () => {
  expect(imeIOprema({ naziv: 'Hammer Curl (Dumbbell)' })).toEqual(['Hammer Curl', 'Dumbbell']);
  expect(imeIOprema({ naziv: 'Pull-Up' })).toEqual(['Pull-Up', null]);
  expect(imeIOprema({ naziv: 'Curl (left hand)', vlastita: true })).toEqual(['Curl (left hand)', null]);
  for (const v of VJEZBE) {
    const [ime, oprema] = imeIOprema(v);
    expect(oprema ? `${ime} (${oprema})` : ime).toBe(v.naziv);
  }
});

it('a list of old sets says only what was easy or hard, and every RIR or RPE', () => {
  expect(iznimkaNapora({ ocjena: 'taman' })).toBeNull();
  expect(iznimkaNapora({ ocjena: 'tesko' })).toBe('hard');
  expect(iznimkaNapora({ ocjena: 'lako' })).toBe('easy');
  expect(iznimkaNapora({ ocjena: 'taman', rir: 2 })).toBe('2 RIR');
  expect(iznimkaNapora({})).toBeNull();
});
