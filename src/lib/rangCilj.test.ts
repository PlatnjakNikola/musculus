import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Mjerenje, Profil, Serija } from '../types';
import { rangoviKategorija, ukupniRang } from './analiza';
import { ciljUTreningu, donosi, padoviRanga, povijestRanga } from './rangCilj';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
const profil = { spol: 'm', godinaRodjenja: 1995 } as Profil;
const DAN = 864e5;
let id = 0;
const s = (vjezbaId: string, kg: number | undefined, ponavljanja: number | undefined, prije: number, x: Partial<Serija> = {}): Serija =>
  ({ id: ++id, treningId: 1, vjezbaId, redni: 1, kg, ponavljanja, zagrijavanje: false, datum: new Date(Date.now() - prije * DAN).toISOString(), ...x });
const kat = (serije: Serija[], kilaza = 80) => rangoviKategorija(serije, vjezbe, profil, kilaza);

describe('the goal in the middle of a workout', () => {
  const bench = vjezbe.get('bench')!;
  const cilj = (serije: Serija[], x: { kg?: number; ponavljanja?: number } = {}, v = bench) =>
    ciljUTreningu({ v, kategorije: kat(serije.filter((y) => y.treningId !== 9)), serije, treningId: 9, vjezbe, profil, kilaza: 80, korak: 2.5, ...x });

  it('asks for more reps at today\'s weight, and exactly that set brings the step', () => {
    const c = cilj([s('bench', 70, 6, 3)], { kg: 70, ponavljanja: 8 });
    expect(c.sljedeci!.kg).toBe(70);
    const { kg, ponavljanja, info } = c.sljedeci!;
    expect(donosi(bench, { kg, ponavljanja }, info, profil, 80)).not.toBeNull();
    expect(donosi(bench, { kg, ponavljanja: ponavljanja! - 1 }, info, profil, 80)).toBeNull();
  });

  it('asks for more weight when today\'s would take over 10 reps', () => {
    const c = cilj([s('bench', 70, 10, 3)], { kg: 65, ponavljanja: 8 });
    expect(c.sljedeci!.ponavljanja).toBe(8);
    expect(c.sljedeci!.kg! % 2.5).toBe(0);
    expect(donosi(bench, c.sljedeci!, c.sljedeci!.info, profil, 80)).not.toBeNull();
    expect(donosi(bench, { ...c.sljedeci!, kg: c.sljedeci!.kg! - 2.5 }, c.sljedeci!.info, profil, 80)).toBeNull();
  });

  it('a set already done today moves the goal to the step after it', () => {
    const prije = cilj([s('bench', 70, 6, 3)], { kg: 70 });
    const c = cilj([s('bench', 70, 6, 3), s('bench', prije.sljedeci!.kg, prije.sljedeci!.ponavljanja, 0, { treningId: 9 })], { kg: 70 });
    expect(c.dosegnuto!.naziv).toBe(prije.sljedeci!.info.naziv);
    expect(c.sljedeci!.info.naziv).not.toBe(prije.sljedeci!.info.naziv);
  });

  it('says nothing for a new exercise, or one another lift of the group has left far behind', () => {
    expect(cilj([s('ohp', 40, 5, 3)])).toEqual({ dosegnuto: null, sljedeci: null });
    expect(cilj([s('bench', 40, 5, 3), s('bench_bucice', 45, 8, 3)], { kg: 40 }).sljedeci).toBeNull();
  });

  it('reps and seconds count as they are', () => {
    const c = cilj([s('zgibovi', undefined, 6, 3)], {}, vjezbe.get('zgibovi')!);
    expect(c.sljedeci!.ponavljanja).toBe(7);
    const p = cilj([s('plank', undefined, undefined, 3, { sekunde: 65 })], {}, vjezbe.get('plank')!);
    expect(p.sljedeci!.sekunde).toBe(70);
  });
});

describe('before a rank drops', () => {
  it('announces it two weeks ahead, with the set that keeps it', () => {
    const jaka = s('bench', 90, 5, 75);
    const [p] = padoviRanga([jaka, s('bench', 70, 5, 5)], vjezbe, profil, 80);
    expect([p.kategorija, p.sada.naziv, p.serija]).toEqual(['potisak', kat([jaka]).potisak!.info.naziv, jaka]);
    expect(p.poslije!.naziv).toBe(kat([s('bench', 70, 5, 5)]).potisak!.info.naziv);
    expect(Math.round((p.dan.getTime() - Date.now()) / DAN)).toBe(9);
    // It is the day the app's own rank changes.
    const na = (d: number) => rangoviKategorija([jaka, s('bench', 70, 5, 5)], vjezbe, profil, 80, new Date(p.dan.getTime() + d)).potisak!.info.naziv;
    expect([na(-60_000), na(60_000)]).toEqual([p.sada.naziv, p.poslije!.naziv]);
  });

  it('stays quiet when a later set holds the same step, and when the day is further off', () => {
    expect(padoviRanga([s('bench', 90, 5, 75), s('bench', 89, 5, 5)], vjezbe, profil, 80)).toEqual([]);
    expect(padoviRanga([s('bench', 90, 5, 60), s('bench', 70, 5, 5)], vjezbe, profil, 80)).toEqual([]);
  });

  it('doing the set again takes the warning away', () => {
    const jaka = s('bench', 90, 5, 75);
    expect(padoviRanga([jaka, s('bench', 90, 5, 0)], vjezbe, profil, 80)).toEqual([]);
  });
});

describe('the rank over time', () => {
  const mjerenja: Mjerenje[] = [{ datum: new Date(Date.now() - 100 * DAN).toISOString(), kg: 80 }];
  const godina = Array.from({ length: 30 }, (_, i) => {
    const prije = 205 - i * 7;
    return [s('bench', 60 + i, 5, prije), s('cucanj', 80 + i, 5, prije), s('mrtvo', 90 + i, 5, prije), s('ohp', 35 + i / 2, 5, prije)];
  }).flat();

  it('ends at the rank the app shows now, and grows with the weights', () => {
    const t = povijestRanga(godina, vjezbe, profil, mjerenja);
    expect(t.at(-1)!.ukupno).toBeCloseTo(ukupniRang(kat(godina))!.bodovi, 6);
    expect(t.length).toBeGreaterThan(25);
    expect(t.at(-1)!.ukupno!).toBeGreaterThan(t[0].ukupno!);
  });

  it('a weaker group added later does not bend the overall line down', () => {
    const jednako = ['bench', 'cucanj', 'mrtvo'].flatMap((v) => [s(v, 100, 5, 40), s(v, 100, 5, 1)]);
    const t = povijestRanga([...jednako, s('ohp', 30, 5, 3)], vjezbe, profil, mjerenja);
    expect(t[0].kategorije.iznad).toBeUndefined();
    expect(t[0].ukupno).toBeCloseTo(t.at(-1)!.ukupno!, 6);
    expect(t.at(-1)!.ukupno).toBeCloseTo(ukupniRang(kat([...jednako, s('ohp', 30, 5, 3)]))!.bodovi, 6);
  });

  it('has no overall rank before three groups have a result, and copes with nothing at all', () => {
    expect(povijestRanga([s('bench', 60, 5, 3)], vjezbe, profil, mjerenja).at(-1)).toMatchObject({ ukupno: null, kategorije: { potisak: expect.any(Number) } });
    expect(povijestRanga([], vjezbe, profil, mjerenja)).toEqual([]);
  });

  it('three years stay a line of at most 60 points, worked out quickly', () => {
    const puno = Array.from({ length: 8000 }, (_, i) => s(['bench', 'cucanj', 'mrtvo', 'ohp'][i % 4], 60 + (i % 40), 5, 1090 - i / 7.4));
    const t0 = performance.now();
    const t = povijestRanga(puno, vjezbe, profil, mjerenja);
    expect(t.length).toBeLessThanOrEqual(61);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});
