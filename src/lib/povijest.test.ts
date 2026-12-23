import { describe, expect, it } from 'vitest';
import { mapaVjezbi } from '../stanje';
import type { Serija, Trening } from '../types';
import { daniMjeseca, odgovara, pomakniMjesec, trazenaVjezba, zapisi } from './povijest';

const vjezbe = mapaVjezbi([]);
const serija = (treningId: number, vjezbaId: string, zagrijavanje = false) => ({ treningId, vjezbaId, redni: 1, kg: 60, ponavljanja: 8, zagrijavanje, datum: '' }) as Serija;
const trening = (id: number, datum: string, danNaziv: string, biljeska?: string) => ({ id, datum, zavrseno: new Date(new Date(datum).getTime() + 3_600_000).toISOString(), danNaziv, biljeska }) as Trening;

describe('history', () => {
  it('lays a month out in whole weeks from Monday', () => {
    const p = daniMjeseca('2026-12');
    expect([p.length % 7, p.findIndex((d) => d), p.filter(Boolean).length]).toEqual([0, 1, 31]);
    expect(daniMjeseca('2027-02')).toHaveLength(28);
    expect(daniMjeseca('2028-02').filter(Boolean)).toHaveLength(29);
    expect([pomakniMjesec('2026-12', 1), pomakniMjesec('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
  });

  it('newest first, without counting warm-ups, and knows what a search is about', () => {
    const z = zapisi([trening(1, '2026-11-03T17:00:00', 'Push', 'Desno rame, žuta traka'), trening(2, '2026-12-08T17:00:00', 'Legs')],
      [serija(1, 'bench', true), serija(1, 'bench'), serija(2, 'cucanj'), serija(2, 'cucanj')], [{ datum: '', tip: 'rekord', xp: 80, treningId: 2 }], vjezbe);
    expect(z.map((x) => [x.t.id, x.serija, x.minuta, x.rekord])).toEqual([[2, 2, 60, true], [1, 1, 60, false]]);
    const nadji = (upit: string) => z.filter((x) => odgovara(x.tekst, upit)).map((x) => x.t.id);
    expect([nadji('bench'), nadji('zuta rame'), nadji('december 2026'), nadji('tuesday'), nadji('  '), nadji('zumba')]).toEqual([[1], [1], [2], [2, 1], [2, 1], []]);
    expect(trazenaVjezba(z[1], 'bench', vjezbe)).toBe('bench');
    expect(trazenaVjezba(z[1], 'push', vjezbe)).toBeUndefined();
  });
});
