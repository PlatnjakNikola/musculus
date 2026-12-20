import { describe, expect, it } from 'vitest';
import { salaDana } from './KavaDana';

describe('coffee day joke', () => {
  it('stays the same all day and changes from one day to the next', () => {
    expect(salaDana(new Date('2026-12-20T07:00:00'))).toEqual(salaDana(new Date('2026-12-20T23:30:00')));
    expect(salaDana(new Date('2026-12-20T12:00:00'))).not.toEqual(salaDana(new Date('2026-12-21T12:00:00')));
  });
});
