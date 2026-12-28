import { afterEach, describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { PlanVjezba, Serija } from '../types';
import { postaviJedinice } from './jedinice';
import { bezNacrta, dostignuto, opisReda, prekrij, preostali, procitajRed, rampaDo, sloziVjezbu, tekstKutije, uKutije, zagrijavanjeZa, type Nacrt, type VjezbaTreninga } from './redovi';

const v = (id: string) => VJEZBE.find((x) => x.id === id)!;
let id = 0;
const s = (vjezbaId: string, kg: number | undefined, ponavljanja: number, x: Partial<Serija> = {}): Serija =>
  ({ id: ++id, treningId: 9, vjezbaId, redni: id, kg, ponavljanja, ocjena: 'taman', zagrijavanje: false, datum: new Date(Date.UTC(2026, 11, 28, 18, 0, id)).toISOString(), ...x });
const slozi = (vjezbaId: string, u: { pv?: Partial<PlanVjezba>; ove?: Serija[]; prosle?: Serija[]; trening?: object; profil?: object; zag?: { kg?: number; ponavljanja: number }[]; preskocena?: boolean } = {}): VjezbaTreninga =>
  sloziVjezbu({ j: 0, pv: { vjezbaId, serije: 3, repMin: 8, repMax: 12, ...u.pv }, v: v(vjezbaId), trening: u.trening ?? {}, profil: u.profil ?? {}, ove: u.ove ?? [], prosli: u.prosle ? [u.prosle] : [], ranije: u.prosle ?? [], zag: u.zag, preskocena: u.preskocena ?? false });
const pise = (x: VjezbaTreninga) => x.redovi.map((r) => `${r.oznaka}${r.s ? '*' : ''} ${x.kutije.map((k) => tekstKutije(x, r, k) || '-').join('x')}`);
afterEach(() => postaviJedinice({}));

describe('the rows of an exercise', () => {
  it('first the warm-up sets, then every working set and the drop, each with a suggestion', () => {
    const x = slozi('bench', { pv: { dropset: true }, prosle: [s('bench', 100, 8)] });
    expect(pise(x)).toEqual(['W 40x10', 'W 60x5', 'W 80x3', '1 100x9', '2 100x9', '3 100x9', 'D 80x-']);
    expect(x.redovi.map((r) => r.kljuc)).toEqual(['zag-0', 'zag-1', 'zag-2', 'radna-0', 'radna-1', 'radna-2', 'drop-0']);
  });
  it('a set keeps its row when it gets done, and the ones after it follow its weight', () => {
    const x = slozi('bench', { prosle: [s('bench', 100, 8)], ove: [s('bench', 105, 6)] });
    expect(pise(x)).toEqual(['1* 105x6', '2 105x6', '3 105x6']);
    expect(x.redovi.map((r) => [r.kljuc, r.n])).toEqual([['radna-0', -1], ['radna-1', 0], ['radna-2', 1]]);
  });
  it('nothing to go by: a barbell starts with the empty bar, a dumbbell with empty boxes', () => {
    expect(pise(slozi('bench'))).toEqual(['W 20x10', '1 -x8', '2 -x8', '3 -x8']);
    const x = slozi('lateralno', { pv: { serije: 1 } });
    expect(x.redovi).toHaveLength(1);
    expect(procitajRed(x, x.redovi[0])).toEqual({ kutija: 'kg' });
  });
  it('more than one drop, each lighter than the one before', () => {
    expect(pise(slozi('lateralno', { pv: { serije: 1, dropset: true, dropova: 2 }, ove: [s('lateralno', 20, 10)] }))).toEqual(['1* 20x10', 'D 16x-', 'D 12x-']);
  });
  it('done when its working sets and drops are, whatever warm-up sets are left; a skipped one asks for nothing', () => {
    const x = slozi('bench', { pv: { serije: 1 }, ove: [s('bench', 60, 8)], zag: [{ kg: 20, ponavljanja: 10 }] });
    expect(x.gotova).toBe(true);
    expect(preostali(x)).toEqual([]);
    expect(preostali(slozi('bench', { preskocena: true }))).toEqual([]);
  });
  it('nobody is asked how hard it was who turned that off, and never for a hold', () => {
    expect(slozi('bench').ocjenjuje).toBe(true);
    expect(slozi('bench', { profil: { ocjenjivanje: 'bez' } }).ocjenjuje).toBe(false);
    expect(slozi('plank').ocjenjuje).toBe(false);
  });
  it('a plan in percentages: weights from the 1RM, and an all-out set leaves the reps to be typed', () => {
    const pv = { setovi: [{ posto: 65, ponavljanja: 5 }, { posto: 85, ponavljanja: 5, amrap: true }], serije: 2 };
    const x = slozi('bench', { pv, profil: { maksimumi: { bench: 120 }, zagSerije: false } });
    expect(pise(x)).toEqual(['1 77.5x5', '2 100x-']);
    expect(x.redovi[1].amrap).toBe(true);
    expect(slozi('bench', { pv }).jedanRM).toBeNull();
  });
});

describe('a Smith machine', () => {
  const prosle = [s('smith_kosi', 50, 8, { sipka: 20 })];
  it('shows only the plates: last time\'s total on today\'s bar, a done set on its own', () => {
    const x = slozi('smith_kosi', { prosle, trening: { smithSipka: 10 }, ove: [s('smith_kosi', 48, 8, { sipka: 8 })] });
    expect(pise(x)[0]).toBe('1* 40x8');
    expect(pise(x)[1]).toBe('2 38x8');
    expect(uKutije(prosle[0], x, x.sipka)).toEqual({ kg: '40', rep: '8' });
    expect(procitajRed(x, x.redovi[1], { kg: '30' })).toEqual({ serija: { kg: 40, ponavljanja: 8 } });
  });
  it('asks for the bar until somebody says, and offers 10 kg', () => {
    expect(slozi('smith_kosi', { prosle })).toMatchObject({ pitaSipku: true, sipka: 10 });
    expect(slozi('smith_kosi', { prosle, trening: { smithSipka: 10 } }).pitaSipku).toBe(false);
    expect(slozi('smith_kosi', { prosle, profil: { smithSipka: 12 } })).toMatchObject({ pitaSipku: false, sipka: 12 });
  });
  it('warms up with plates that exist, whatever the bar weighs', () => {
    for (const sipka of [8, 10, 12, 20]) for (const z of rampaDo(60, v('smith_kosi'), sipka)) expect(((z.kg - sipka) / 2.5) % 1, `${sipka}: ${z.kg}`).toBeCloseTo(0);
    expect(rampaDo(35, v('smith_kosi'), 12).map((z) => z.kg - 12)).toEqual([0, 7.5, 15]);
  });
});

describe('what is typed', () => {
  const x = slozi('lateralno', { prosle: [s('lateralno', 10, 9)] }), r = x.redovi[0], citaj = (n: Nacrt) => procitajRed(x, r, n);
  it('counts instead of the suggestion, box by box', () => {
    expect(citaj({})).toEqual({ serija: { kg: 10, ponavljanja: 10 } });
    expect(citaj({ rep: '12' })).toEqual({ serija: { kg: 10, ponavljanja: 12 } });
    expect(citaj({ kg: '12.', rep: '8' })).toEqual({ serija: { kg: 12, ponavljanja: 8 } });
  });
  it('that can\'t be right says why, and an empty box only where to go', () => {
    expect(citaj({ kg: '' })).toEqual({ kutija: 'kg' });
    expect(citaj({ kg: '0' })).toMatchObject({ kutija: 'kg', greska: expect.stringContaining('can\'t be 0') });
    expect(citaj({ kg: '6250' })).toMatchObject({ kutija: 'kg', greska: expect.stringContaining('can\'t be right') });
    expect(citaj({ rep: '0' })).toMatchObject({ kutija: 'rep' });
    expect(citaj({ rep: '101' })).toMatchObject({ kutija: 'rep', greska: 'Up to 100 reps in one set.' });
  });
  it('help is optional: taken off it is a strict set', () => {
    const z = slozi('zgibovi', { prosle: [s('zgibovi', undefined, 8, { pomoc: 20 })] }), red = z.redovi.find((q) => q.vrsta === 'radna')!;
    expect(procitajRed(z, red, { pomoc: '', rep: '5' })).toEqual({ serija: { ponavljanja: 5, pomoc: undefined } });
    expect(procitajRed(z, red, { pomoc: '500', rep: '5' })).toMatchObject({ kutija: 'pomoc' });
  });
  it('holds in seconds, cardio in minutes', () => {
    const p = slozi('plank'), t = slozi('treadmill_running', { pv: { serije: 1 } });
    expect(procitajRed(p, p.redovi[0], { sek: '45' })).toEqual({ serija: { sekunde: 45 } });
    expect(procitajRed(p, p.redovi[0], { sek: '3700' })).toMatchObject({ greska: 'Up to 3600 seconds at a time.' });
    expect(procitajRed(t, t.redovi[0], { sek: '25.5' })).toEqual({ serija: { sekunde: 1530 } });
    expect(opisReda(t, t.redovi[0], { sek: '25' })).toBe('25 min');
  });
  it('a corrected set in pounds that wasn\'t touched keeps its kilos to the gram', () => {
    postaviJedinice({ jedinicaVjezbi: { bench: 'lbs' } });
    const l = slozi('bench', { ove: [s('bench', 60, 8)] });
    expect(tekstKutije(l, l.redovi[0], 'kg')).toBe('132.3');
    expect(procitajRed(l, l.redovi[0], { kg: '132.3', rep: '9' })).toEqual({ serija: { kg: 60, ponavljanja: 9 } });
  });
  it('a tapped number makes a warm-up of half the weight, on a step that exists, never under the bar', () => {
    expect(zagrijavanjeZa(x, r)).toEqual({ kg: 4, ponavljanja: 10 });
    const b = slozi('bench', { prosle: [s('bench', 30, 8)] });
    expect(zagrijavanjeZa(b, b.redovi.find((q) => q.vrsta === 'radna')!).kg).toBe(20);
    expect(zagrijavanjeZa(slozi('lateralno'), slozi('lateralno').redovi[0])).toEqual({ ponavljanja: 10 });
  });
});

describe('ahead of the live data', () => {
  const [a, b] = [s('bench', 60, 8), s('bench', 60, 7)], c = { ...s('bench', 60, 6), id: -5 };
  it('what was deleted is gone, what was corrected or added is there, until the data says the same', () => {
    const m = new Map<number, Serija | null>([[a.id!, null], [b.id!, { ...b, ponavljanja: 9 }], [-5, c]]);
    expect(prekrij([a, b], m).map((q) => [q.id, q.ponavljanja])).toEqual([[b.id, 9], [-5, 6]]);
    expect(dostignuto([a, b], m)).toBe(m);
    expect([...dostignuto([{ ...b, ponavljanja: 9 }], m).keys()]).toEqual([-5]);
    expect(prekrij([a], new Map())).toEqual([a]);
  });
  it('an untouched draft is empty', () => expect(bezNacrta()).toEqual({ zag: [], radna: [], drop: [] }));
});
