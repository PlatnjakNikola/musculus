import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Podaci } from '../stanje';
import type { Serija, Trening } from '../types';
import { brojke } from './brojke';

const DANAS = new Date(2027, 2, 31, 12);
const prije = (dana: number, min = 0) => new Date(2027, 2, 31 - dana, 18, min).toISOString();
/** A workout so many days ago: an hour long, three sets of eight of each exercise at its weight. */
const podaci = (treninzi: [number, Record<string, number>, Partial<Trening>?][]): Podaci => ({
  treninzi: treninzi.map(([d, , x], i) => ({ id: i + 1, datum: prije(d), zavrseno: prije(d, 60), danNaziv: 'Push', izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true, ...x }) as Trening),
  serije: treninzi.flatMap(([d, kg], i) => Object.entries(kg).flatMap(([vjezbaId, t]) => [1, 2, 3].map((n) => ({ treningId: i + 1, vjezbaId, redni: n, kg: t, ponavljanja: 8, zagrijavanje: false, datum: prije(d, n * 5) }) as Serija))),
  vjezbe: new Map(VJEZBE.map((v) => [v.id, v]))
}) as unknown as Podaci;
const b = (t: Parameters<typeof podaci>[0], dana: 30 | 60 | 90 = 30) => brojke(podaci(t), dana, 80, DANAS);

describe('the numbers of the last days', () => {
  it('counts workouts, sets, minutes and records, from the first of those days to today', () => {
    const r = b([[40, { bench: 62.5 }], [30, { bench: 62.5 }], [29, { bench: 65 }], [3, { bench: 67.5, cucanj: 80 }], [0, { bench: 60 }]]);
    expect(r).toMatchObject({ treninga: 3, serija: 12, minuta: 180, rekorda: 2 });
  });
  it('looks 60 and 90 days back the same way', () => {
    const t: Parameters<typeof podaci>[0] = [[175, { bench: 50 }], [89, { bench: 55 }], [59, { bench: 60 }], [5, { bench: 65 }]];
    expect([b(t).treninga, b(t, 60).treninga, b(t, 90).treninga]).toEqual([1, 2, 3]);
  });
  it('gives the best set of each exercise in that time, the ones done most first, without warm-ups', () => {
    const p = podaci([[50, { bench: 90 }], [20, { bench: 70, cucanj: 100 }], [10, { bench: 65, vojnicki: 40 }]]);
    p.serije.push({ treningId: 3, vjezbaId: 'bench', redni: 4, kg: 120, ponavljanja: 8, zagrijavanje: true, datum: prije(10, 30) } as Serija);
    const { najbolje } = brojke(p, 30, 80, DANAS);
    expect(najbolje.map((x) => [x.v.id, x.serija.kg])).toEqual([['bench', 70], ['cucanj', 100], ['vojnicki', 40]]);
  });
  it('counts a workout as everywhere else: no rest days, no core at home, nothing shorter than it takes', () => {
    const r = b([[9, { bench: 60 }, { vrsta: 'oporavak' }], [8, { bench: 60 }, { vrsta: 'trup' }], [7, { bench: 60 }, { zavrseno: prije(7, 3) }]]);
    expect(r).toEqual({ treninga: 0, serija: 0, minuta: 0, rekorda: 0, najbolje: [] });
  });
  it('has only noughts for someone who hasn\'t trained', () => {
    expect(b([])).toEqual({ treninga: 0, serija: 0, minuta: 0, rekorda: 0, najbolje: [] });
  });
});
