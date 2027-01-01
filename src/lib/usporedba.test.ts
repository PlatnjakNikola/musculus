import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Podaci } from '../stanje';
import type { Serija, Trening } from '../types';
import { usporedi } from './usporedba';

const DANAS = new Date(2027, 2, 31, 12);
const prije = (dana: number, min = 0) => new Date(2027, 2, 31 - dana, 18, min).toISOString();
/** A workout so many days ago: an hour long, three sets of eight of each exercise at its weight. */
const podaci = (treninzi: [number, Record<string, number>, Partial<Trening>?][]): Podaci => ({
  treninzi: treninzi.map(([d, , x], i) => ({ id: i + 1, datum: prije(d), zavrseno: prije(d, 60), danNaziv: 'Push', izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true, ...x }) as Trening),
  serije: treninzi.flatMap(([d, kg], i) => Object.entries(kg).flatMap(([vjezbaId, t]) => [1, 2, 3].map((n) => ({ treningId: i + 1, vjezbaId, redni: n, kg: t, ponavljanja: 8, zagrijavanje: false, datum: prije(d, n * 5) }) as Serija))),
  vjezbe: new Map(VJEZBE.map((v) => [v.id, v]))
}) as unknown as Podaci;
const u = (t: Parameters<typeof podaci>[0], dana: 30 | 60 | 90 = 30) => usporedi(podaci(t), dana, 80, DANAS);

describe('the last days beside as many before them', () => {
  it('counts workouts, sets, minutes and records on each side, the edge day on one side only', () => {
    const r = u([[59, { bench: 60 }], [40, { bench: 62.5 }], [30, { bench: 62.5 }], [29, { bench: 65 }], [3, { bench: 67.5, cucanj: 80 }], [0, { bench: 60 }]]);
    expect(r.sada).toEqual({ treninga: 3, serija: 12, minuta: 180, rekorda: 2 });
    expect(r.prije).toEqual({ treninga: 3, serija: 9, minuta: 180, rekorda: 1 });
  });
  it('sets each exercise only against itself, when it was done on both sides, the biggest gain first', () => {
    const { snaga } = u([[58, { bench: 60, cucanj: 100, vojnicki: 40 }], [10, { bench: 66, cucanj: 105, lateralno: 10, vojnicki: 38 }]]);
    expect(snaga.map((x) => x.v.id)).toEqual(['bench', 'cucanj', 'vojnicki']);
    expect(snaga[0].sada / snaga[0].prije).toBeCloseTo(1.1);
    expect(snaga[2].sada).toBeLessThan(snaga[2].prije);
  });
  it('does not compare with a time before training began, and says from when it will', () => {
    const r = u([[20, { bench: 60 }], [2, { bench: 65 }]]);
    expect(r.prije).toBeNull();
    expect(r.snaga).toEqual([]);
    expect(r.odKada && [r.odKada.getMonth(), r.odKada.getDate()]).toEqual([4, 3]);
    // On that very day it does, and not a day sooner.
    const p = podaci([[20, { bench: 60 }], [2, { bench: 65 }]]);
    expect(usporedi(p, 30, 80, new Date(2027, 4, 2, 23)).prije).toBeNull();
    expect(usporedi(p, 30, 80, new Date(2027, 4, 3, 1)).prije).not.toBeNull();
  });
  it('looks 60 and 90 days back the same way', () => {
    const t: Parameters<typeof podaci>[0] = [[175, { bench: 50 }], [100, { bench: 55 }], [70, { bench: 60 }], [5, { bench: 65 }]];
    expect([u(t, 60).sada.treninga, u(t, 60).prije?.treninga]).toEqual([1, 2]);
    expect([u(t, 90).sada.treninga, u(t, 90).prije?.treninga]).toEqual([2, 2]);
  });
  it('counts a workout as everywhere else: no rest days, no core at home, nothing shorter than it takes', () => {
    const r = u([[58, { bench: 60 }], [9, { bench: 60 }, { vrsta: 'oporavak' }], [8, { bench: 60 }, { vrsta: 'trup' }], [7, { bench: 60 }, { zavrseno: prije(7, 3) }]]);
    expect(r.sada).toEqual({ treninga: 0, serija: 0, minuta: 0, rekorda: 0 });
  });
  it('has nothing to say to someone who hasn\'t trained', () => {
    expect(u([])).toMatchObject({ sada: { treninga: 0 }, prije: null, odKada: null, snaga: [] });
  });
});
