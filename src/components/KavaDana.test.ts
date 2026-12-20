import { describe, expect, it } from 'vitest';
import { brojKave, salaDana } from './KavaDana';

describe('coffee day joke', () => {
  it('stays the same all day and changes from one day to the next', () => {
    expect(salaDana(new Date('2026-12-20T07:00:00'))).toEqual(salaDana(new Date('2026-12-20T23:30:00')));
    expect(salaDana(new Date('2026-12-20T12:00:00'))).not.toEqual(salaDana(new Date('2026-12-21T12:00:00')));
  });
});

describe('coffee count', () => {
  it('counts 1 to 10, then starts over at 1; none is none', () => {
    expect([0, 1, 2, 9, 10, 11, 12, 20, 21].map(brojKave)).toEqual([0, 1, 2, 9, 10, 1, 2, 10, 1]);
  });
});
