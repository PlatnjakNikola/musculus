import { describe, expect, it } from 'vitest';
import type { Serija } from '../types';
import { poSerijama, rekordiPoPonavljanjima } from './rekordi';

const s = (kg: number, ponavljanja: number, dan: number) => ({ vjezbaId: 'bench', kg, ponavljanja, zagrijavanje: false, treningId: dan, redni: 1, datum: `2026-12-0${dan}T17:00:00.000Z` }) as Serija;

describe('best weight by reps', () => {
  it('one set is one row, however many rep counts it is the best for', () => {
    expect(poSerijama(rekordiPoPonavljanjima([s(100, 6, 1)]))).toEqual([{ od: 1, do: 6, kg: 100, datum: '2026-12-01T17:00:00.000Z' }]);
  });
  it('a heavier short set and a lighter long one are a row each', () => {
    expect(poSerijama(rekordiPoPonavljanjima([s(110, 2, 1), s(100, 6, 2), s(80, 8, 3)])).map((r) => [r.od, r.do, r.kg])).toEqual([[1, 2, 110], [3, 6, 100], [7, 8, 80]]);
  });
  it('nothing logged, no rows', () => {
    expect(poSerijama([])).toEqual([]);
  });
});
