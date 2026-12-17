import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { jeDanTreninga, MOBILNOST, oporavakZa, predlozeniDani, SETNJA, sljedeciDanTreninga } from './raspored';

describe('training and rest days', () => {
  const pon = new Date(2026, 11, 14, 10); // a Monday
  const dan = (n: number) => new Date(2026, 11, 14 + n, 10);

  it('without fixed days every day is a training day', () => {
    expect(jeDanTreninga({}, pon)).toBe(true);
    expect(jeDanTreninga({ daniTreninga: [] }, dan(3))).toBe(true);
    expect(sljedeciDanTreninga({ daniTreninga: [] }, pon)).toBeNull();
  });

  it('Mon, Wed, Fri: Tuesday rests and the next workout is Wednesday; Friday points to Monday', () => {
    const p = { daniTreninga: [0, 2, 4] };
    expect(jeDanTreninga(p, pon)).toBe(true);
    expect(jeDanTreninga(p, dan(1))).toBe(false);
    expect(sljedeciDanTreninga(p, dan(1))!.getDate()).toBe(16);
    expect(sljedeciDanTreninga(p, dan(4))!.getDate()).toBe(21);
  });

  it('suggested days spread the week and keep the count', () => {
    for (let n = 1; n <= 7; n++) expect(predlozeniDani(n)).toHaveLength(n);
    expect(predlozeniDani(3)).toEqual([0, 2, 4]);
  });

  it('recovery uses real exercises, and a sore knee swaps the deep knee bends', () => {
    const ids = new Set(VJEZBE.map((v) => v.id));
    for (const v of [...MOBILNOST.vjezbe, ...SETNJA.vjezbe]) expect(ids.has(v.vjezbaId), v.vjezbaId).toBe(true);
    const koljeno = oporavakZa('mobilnost', ['koljeno']).vjezbe.map((v) => v.vjezbaId);
    expect(koljeno).not.toContain('hip_90_90_stretch');
    expect(koljeno).not.toContain('childs_pose');
    for (const id of koljeno) expect(ids.has(id), id).toBe(true);
  });
});
