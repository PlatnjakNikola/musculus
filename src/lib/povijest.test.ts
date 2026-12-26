import { describe, expect, it } from 'vitest';
import { mapaVjezbi } from '../stanje';
import type { Serija, Trening } from '../types';
import { pomak } from '../components/GrafRanga';
import { rekordiUTreningu, rekordneSerije, treninziSRekordom } from './analiza';
import { daniMjeseca, odgovara, pomakniMjesec, trazenaVjezba, zapisi } from './povijest';

const vjezbe = mapaVjezbi([]);
const serija = (treningId: number, vjezbaId: string, zagrijavanje = false, kg = 60) => ({ treningId, vjezbaId, redni: 1, kg, ponavljanja: 8, zagrijavanje, datum: `2026-1${treningId}-03T17:10:00` }) as Serija;
const trening = (id: number, datum: string, danNaziv: string, biljeska?: string) => ({ id, datum, zavrseno: new Date(new Date(datum).getTime() + 3_600_000).toISOString(), danNaziv, biljeska }) as Trening;

describe('history', () => {
  it('marks the workouts with a record straight from the sets, the same ones their summary names', () => {
    let x = 7;
    const slucajno = (n: number) => { x = (x * 48271) % 2147483647; return x % n; };
    const serije = Array.from({ length: 240 }, (_, i) => {
      const treningId = 1 + Math.floor(i / 6);
      return { ...serija(treningId, ['bench', 'cucanj', 'sklekovi'][slucajno(3)], slucajno(5) === 0, 60 + slucajno(8) * 2.5), ponavljanja: 5 + slucajno(5), datum: new Date(Date.UTC(2026, 0, treningId * 2, 17, i % 6)).toISOString() };
    });
    const ids = [...new Set(serije.map((s) => s.treningId))];
    const rekordni = treninziSRekordom(serije, vjezbe);
    expect(rekordni.size).toBeGreaterThan(3);
    expect(ids.filter((id) => rekordni.has(id))).toEqual(ids.filter((id) => rekordiUTreningu(id, serije, vjezbe).length > 0));
  });

  it('stamps the sets that were a record the moment they were done, in the workouts whose summary names one', () => {
    const u = (id: number, treningId: number, min: number, kg: number, x: Partial<Serija> = {}) => ({ ...serija(treningId, 'bench', false, kg), id, datum: `2026-1${treningId}-03T17:${10 + min}:00`, ...x }) as Serija;
    const sve = [u(1, 1, 0, 60), u(2, 2, 0, 80, { zagrijavanje: true }), u(3, 2, 1, 60), u(4, 2, 2, 62.5), u(5, 2, 3, 62.5), u(6, 2, 4, 65), u(7, 2, 5, 40, { vjezbaId: 'cucanj' })];
    // Not a warm-up, not a tie, and not an exercise done for the first time: there is nothing to beat yet.
    expect([...rekordneSerije(2, sve, vjezbe)]).toEqual([4, 6]);
    expect(rekordiUTreningu(2, sve, vjezbe)).toHaveLength(1);
    expect(rekordneSerije(1, sve, vjezbe).size).toBe(0);
    expect(rekordneSerije(3, sve, vjezbe).size).toBe(0);
  });

  it('says how far a rank moved in steps, or in a share of the next one', () => {
    expect([pomak(3.1, 3.37).kratko, pomak(3, 4).kratko, pomak(3.2, 5.9).kratko, pomak(5, 4.4).kratko, pomak(5, 2.5).kratko, pomak(3, 3.004).kratko]).toEqual(['+27%', '+1 step', '+2 steps', '−60%', '−2 steps', 'same']);
    expect(pomak(3.1, 3.37).recenica).toBe('up 27% of a step');
  });

  it('lays a month out in whole weeks from Monday', () => {
    const p = daniMjeseca('2026-12');
    expect([p.length % 7, p.findIndex((d) => d), p.filter(Boolean).length]).toEqual([0, 1, 31]);
    expect(daniMjeseca('2027-02')).toHaveLength(28);
    expect(daniMjeseca('2028-02').filter(Boolean)).toHaveLength(29);
    expect([pomakniMjesec('2026-12', 1), pomakniMjesec('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
  });

  it('newest first, without counting warm-ups, and knows what a search is about', () => {
    const z = zapisi([trening(1, '2026-11-03T17:00:00', 'Push', 'Desno rame, žuta traka'), trening(2, '2026-12-08T17:00:00', 'Legs')],
      [serija(1, 'bench', true), serija(1, 'bench'), serija(1, 'cucanj'), serija(2, 'cucanj'), serija(2, 'cucanj', false, 65)], vjezbe);
    expect(z.map((x) => [x.t.id, x.serija, x.minuta, !!x.rekord])).toEqual([[2, 2, 60, true], [1, 2, 60, false]]);
    const nadji = (upit: string) => z.filter((x) => odgovara(x.tekst, upit)).map((x) => x.t.id);
    expect([nadji('bench'), nadji('zuta rame'), nadji('december 2026'), nadji('tuesday'), nadji('  '), nadji('zumba')]).toEqual([[1], [1], [2], [2, 1], [2, 1], []]);
    expect(trazenaVjezba(z[1], 'bench', vjezbe)).toBe('bench');
    expect(trazenaVjezba(z[1], 'push', vjezbe)).toBeUndefined();
  });
});
