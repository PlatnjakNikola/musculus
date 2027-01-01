import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija } from '../types';
import type { CiljDana, StavkaDana } from './danas';
import { nagradeDana } from './nagrade';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
const stavka = (id: string, kg: number, ponavljanja: number, proslo?: number): StavkaDana =>
  ({ v: vjezbe.get(id)!, pv: { vjezbaId: id, serije: 3, repMin: 6, repMax: 10 }, kg, ponavljanja, ...(proslo ? { proslo: { kg: proslo, ponavljanja } } : {}) });
const serija = (vjezbaId: string, kg: number, ponavljanja: number) => ({ id: 1, treningId: 1, vjezbaId, redni: 0, kg, ponavljanja, zagrijavanje: false, datum: '2026-12-20T10:00:00Z' }) as Serija;
const BENCH = stavka('bench', 60, 8), KOSI = stavka('smith_kosi', 47.5, 7, 45);
type U = Parameters<typeof nagradeDana>[0];
const dana = (x: Partial<U> = {}) => nagradeDana({
  stavke: [BENCH, KOSI], velika: { boss: false, cilj: null }, koraci: new Map(), serije: [serija('bench', 60, 8)], vjezbe, kilaza: 80,
  imaZnacke: new Set(['prvi_trening', 'prvi_tjedan', 'treninga_10', 'niz_4']), poslije: { brojTreninga: 20, nizTjedana: 5 }, ovajTjedan: 1, tjedno: 4,
  liga: { divizija: 0, xp: 0, velicina: 300 }, ...x
});
const vrste = (x: Partial<U> = {}) => dana(x).male.map((n) => n.vrsta);

describe('nagradeDana', () => {
  it('on a plain day offers a record a rep away and the heavier weight, no big one', () => {
    const { znacka, male } = dana();
    expect(znacka).toBeNull();
    expect(male).toMatchObject([{ vrsta: 'pr', kg: 60, ponavljanja: 9 }, { vrsta: 'kg', vise: 2.5 }]);
  });
  it('gives the big card to a badge this workout brings, and the small one when a boss waits', () => {
    const poslije = { brojTreninga: 50, nizTjedana: 5 };
    expect(dana({ poslije }).znacka?.id).toBe('treninga_50');
    const uzBossa = dana({ poslije, velika: { boss: true, cilj: null } });
    expect(uzBossa.znacka).toBeNull();
    expect(uzBossa.male.map((n) => n.vrsta)).toEqual(['znacka', 'pr']);
  });
  it('says the last workout of the week once: as the badge the first time, as a full week later', () => {
    expect(vrste({ ovajTjedan: 3 })[0]).toBe('tjedan');
    const prvi = dana({ ovajTjedan: 3, imaZnacke: new Set(['prvi_trening', 'treninga_10', 'niz_4']) });
    expect(prvi.znacka?.id).toBe('prvi_tjedan');
    expect(prvi.male.map((n) => n.vrsta)).not.toContain('tjedan');
  });
  it('promises a light only when the workout surely brings it, and none while a boss waits', () => {
    const blizu = { divizija: 1, xp: 270, velicina: 300 };
    expect(dana({ liga: blizu }).male[0]).toEqual({ vrsta: 'svjetlo', xp: 30 });
    expect(vrste({ liga: { ...blizu, xp: 100 } })).not.toContain('svjetlo');
    expect(vrste({ liga: { ...blizu, divizija: 2 } })).not.toContain('svjetlo');
    expect(vrste({ liga: blizu, velika: { boss: true, cilj: null } })).not.toContain('svjetlo');
  });
  it('the workout that opens the league says only that up big: its badge stands small, and a closed league promises no light', () => {
    const { znacka, male } = dana({ velika: { otvaraLigu: true, boss: false, cilj: null }, liga: null, poslije: { brojTreninga: 50, nizTjedana: 5 } });
    expect(znacka).toBeNull();
    expect(male.map((n) => n.vrsta)).toEqual(['znacka', 'pr']);
    expect(vrste({ liga: null })).not.toContain('svjetlo');
  });
  it('has one prize an exercise, and nothing to promise where nothing is known', () => {
    const cilj = { stavka: BENCH, kg: 60, ponavljanja: 9, pr: true } as CiljDana;
    expect(vrste({ velika: { boss: true, cilj } })).toEqual(['kg']);
    expect(dana({ serije: [], stavke: [stavka('bench', 60, 8)] }).male).toEqual([]);
  });
});
