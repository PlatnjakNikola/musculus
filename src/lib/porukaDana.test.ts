import { describe, expect, it } from 'vitest';
import { porukaDana, tjedanRijecima, type UlazPoruke } from './porukaDana';

const u = (x: Partial<UlazPoruke> = {}): UlazPoruke => ({ stanje: 'trening', danas: new Date(2026, 11, 28, 9), ukupno: 20, ovajTjedan: 0, tjedno: 4, danaOdZadnjeg: 2, ...x });

describe('porukaDana', () => {
  it('stays the same all day and is another one the next day', () => {
    expect(porukaDana(u({ danas: new Date(2026, 11, 28, 23, 59) }))).toBe(porukaDana(u({ danas: new Date(2026, 11, 28, 0, 1) })));
    expect(porukaDana(u({ danas: new Date(2026, 11, 29) }))).not.toBe(porukaDana(u()));
  });
  it('answers what happened before it picks one for the date', () => {
    expect(porukaDana(u({ propusten: 'Tuesday', ovajTjedan: 1 }))).toBe('Tuesday is gone. Today is not.');
    expect(porukaDana(u({ ovajTjedan: 3, propusten: 'Tuesday' }))).toBe('One more and the week is yours.');
    expect(porukaDana(u({ danaOdZadnjeg: 12, propusten: 'Tuesday' }))).toBe('Look who is back. Good.');
    expect(porukaDana(u({ ukupno: 0, danaOdZadnjeg: undefined }))).toBe('First one. Everybody starts here.');
    expect(porukaDana(u({ ovajTjedan: 4 }))).toBe('The week is already yours. This one is extra.');
  });
  it('praises a finished workout for what it brought', () => {
    expect(porukaDana(u({ stanje: 'gotovo', ovajTjedan: 4, rekord: true }))).toBe('That was a PR. Now go eat.');
    expect(porukaDana(u({ stanje: 'gotovo', ovajTjedan: 4 }))).toBe('All 4 done. The week is yours.');
    // Once a week is no streak of workouts to celebrate.
    expect(porukaDana(u({ stanje: 'gotovo', ovajTjedan: 1, tjedno: 1 }))).not.toContain('All');
  });
  it('always says what kind of day a day off is', () => {
    for (let i = 0; i < 14; i++) {
      const danas = new Date(2026, 11, 14 + i);
      expect(porukaDana(u({ stanje: 'odmor', danas }))).toMatch(/^Rest day\./);
      expect(porukaDana(u({ stanje: 'oporavak', danas }))).toMatch(/^Recovery day\./);
    }
  });
});

describe('tjedanRijecima', () => {
  const kaze = (...x: Parameters<typeof tjedanRijecima>) => tjedanRijecima(...x).join('');
  it('counts down only while the whole week is still possible', () => {
    expect(kaze(0, 4, true)).toBe('4 workouts to go this week');
    expect(kaze(0, 4, false)).toBe('0 of 4 done this week');
    expect(kaze(3, 4, true)).toBe('3 of 4 done this week');
  });
  it('says when it is all done', () => {
    expect(kaze(4, 4, true)).toBe('All 4 done this week');
    expect(kaze(5, 4, true)).toBe('All 4 done this week');
    expect(kaze(1, 1, true)).toBe('Done for this week');
  });
});
