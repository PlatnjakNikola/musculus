import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { daniPlana, planIzPrograma, PROGRAMI } from './programi';
import { jeDanTreninga, manjeDana, MOBILNOST, oporavakZa, predlozeniDani, SETNJA, sljedeciDanTreninga } from './raspored';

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

  it('fewer days keep the ones trained on, and without a favourite those spread best', () => {
    const tjedana = (dani: number[]) => [0, 7, 14].flatMap((k) => dani.map((d) => dan(k + d)));
    expect(manjeDana([0, 1, 2, 3, 4], 3, tjedana([1, 3, 4]))).toEqual([1, 3, 4]);
    expect(manjeDana([0, 1, 2, 3, 4], 3, [])).toEqual([0, 2, 4]);
    expect(manjeDana([0, 1, 2, 3, 4], 2, tjedana([4]))).toEqual([0, 4]);
    expect(manjeDana([0, 2], 3, [])).toEqual([0, 2]);
  });

  it('a program whose workouts take turns asks for its days a week, not for one per workout', () => {
    const profil = { oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
    for (const pr of PROGRAMI) expect(daniPlana(planIzPrograma(pr, profil, [])), pr.id).toBe(pr.daniTjedno);
    // One of four days taken out by hand: three are left.
    const phul = planIzPrograma(PROGRAMI.find((p) => p.id === 'phul')!, profil, []);
    expect(daniPlana({ ...phul, dani: phul.dani.slice(1) })).toBe(3);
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
