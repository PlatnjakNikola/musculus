import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { PlanVjezba, Serija, Trening } from '../types';
import { rangoviKategorija } from './analiza';
import { ciljeviDana, misiciDana, rijecimaDana, serijeIPonavljanja, stavkeDana } from './danas';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
const plan = (...x: [string, number, number?, number?][]): PlanVjezba[] => x.map(([vjezbaId, serije, repMin = 6, repMax = 10]) => ({ vjezbaId, serije, repMin, repMax }));

describe('misiciDana', () => {
  it('colours by the exercises, not by the name of the day', () => {
    const push = misiciDana(plan(['smith_kosi', 3], ['lateralno_sprava', 3], ['letenje_sprava', 2], ['pregib_sprava', 2], ['potisak_iznad_sprava', 2], ['biceps_kosa', 2], ['cekic', 2], ['list', 3]), vjezbe);
    expect([...push.glavni].sort()).toEqual(['biceps', 'bocno_rame', 'listovi', 'prednje_rame', 'prsa']);
    expect([...push.pomocni]).toEqual(['triceps']);
  });
  it('has nothing to colour in a workout without muscles', () => {
    expect(misiciDana([], vjezbe).glavni.size).toBe(0);
    expect(misiciDana(plan(['running', 1]), vjezbe).glavni.size).toBe(0);
  });
});

describe('rijecimaDana', () => {
  const kaze = (...x: Parameters<typeof plan>) => rijecimaDana(plan(...x), vjezbe);
  it('names what is trained in the order it is read, whatever stands first in the plan', () => {
    expect(kaze(['biceps_kosa', 2], ['smith_kosi', 3], ['lateralno_sprava', 3], ['triceps_kabel', 2], ['list', 3])).toBe('Chest, shoulders, arms, calves');
    expect(kaze(['lat_pull', 3], ['obrnuto_razvlacenje', 2], ['triceps_kabel', 2])).toBe('Back, rear delts, triceps');
  });
  it('says the whole upper body or the whole body instead of listing it, and still names the calves', () => {
    const gore: Parameters<typeof plan> = [['bench', 4], ['zgibovi', 3], ['lateralno_sprava', 3], ['biceps_kosa', 2], ['triceps_iznad_kabel', 2]];
    expect(kaze(...gore)).toBe('Whole upper body');
    expect(kaze(...gore, ['list', 3])).toBe('Whole upper body and calves');
    expect(kaze(...gore, ['trbusnjaci_sprava', 3], ['list', 3])).toBe('Whole upper body, core and calves');
    expect(kaze(['bench', 3], ['zgibovi', 3], ['cucanj', 3])).toBe('Whole body');
  });
  it('names the parts of a leg day, and one word for legs beside other work', () => {
    expect(kaze(['cucanj', 3], ['rumunjsko', 3], ['trbusnjaci_sprava', 3], ['dead_hang', 2])).toBe('Thighs, hamstrings, core');
    expect(kaze(['bench', 3], ['cucanj', 3], ['rumunjsko', 3])).toBe('Chest, legs');
  });
  it('is empty when there is nothing to name', () => {
    expect(kaze()).toBe('');
    expect(kaze(['running', 1])).toBe('');
  });
});

describe('serijeIPonavljanja', () => {
  const od = (id: string, x: Partial<PlanVjezba> = {}) => serijeIPonavljanja({ ...plan([id, 3])[0], ...x }, vjezbe.get(id)!);
  it('tells the sets and the reps apart, also for a wave and a hold', () => {
    expect(od('bench')).toEqual({ serija: 3, ponavljanja: '6–10' });
    expect(od('bench', { setovi: [5, 3, 1].map((ponavljanja) => ({ ponavljanja, posto: 80 })) })).toEqual({ serija: 3, ponavljanja: '5, 3, 1' });
    expect(od('plank')).toEqual({ serija: 3, ponavljanja: 'hold' });
    expect(od('running')).toBeNull();
  });
});

const PROFIL = { spol: 'm' as const, godinaRodjenja: 1990 };
const KILAZA = 80;
const SADA = new Date('2026-12-26T12:00:00').getTime();
/** Finished workouts, each a day apart up to three days ago: exercise, weight and reps of every set. */
function povijest(...dani: [string, number, number[]][][]): { treninzi: Trening[]; serije: Serija[] } {
  const treninzi: Trening[] = [], serije: Serija[] = [];
  dani.forEach((dan, i) => {
    const datum = new Date(SADA - (dani.length - i + 2) * 864e5).toISOString();
    treninzi.push({ id: i + 1, datum, zavrseno: datum, danNaziv: 'x', izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: false } as unknown as Trening);
    for (const [vjezbaId, kg, reps] of dan) reps.forEach((ponavljanja, redni) => serije.push({ id: serije.length + 1, treningId: i + 1, vjezbaId, redni, kg, ponavljanja, zagrijavanje: false, datum } as Serija));
  });
  return { treninzi, serije };
}
function ciljevi(danas: PlanVjezba[], pov: ReturnType<typeof povijest>, boss?: { pr: string[] }) {
  const stavke = stavkeDana(danas, { vjezbe, ...pov, profil: {} }, SADA);
  const kategorije = rangoviKategorija(pov.serije, vjezbe, PROFIL, KILAZA, new Date(SADA));
  return { stavke, ...ciljeviDana({ stavke, kategorije, serije: pov.serije, vjezbe, profil: PROFIL, kilaza: KILAZA, boss }) };
}
/** The lightest squat, in steps of 2.5 kg, whose 7 reps bring a whole new rank that 6 don't. */
const BLIZU = (() => {
  for (let kg = 40; kg < 260; kg += 2.5) {
    const c = ciljevi(plan(['cucanj', 3]), povijest([['cucanj', kg, [6, 6, 6]]]));
    if (c.dolje) return kg;
  }
  throw new Error('no weight found');
})();

describe('stavkeDana', () => {
  it('gives the weight and reps the workout itself will suggest', () => {
    const [s] = stavkeDana(plan(['bench', 3]), { vjezbe, ...povijest([['bench', 60, [8, 8, 7]]]), profil: {} }, SADA);
    expect(s).toMatchObject({ kg: 60, ponavljanja: 9, proslo: { kg: 60, ponavljanja: 8 } });
  });
  it('has no weight for an exercise that was never done', () => {
    expect(stavkeDana(plan(['bench', 3]), { vjezbe, treninzi: [], serije: [], profil: {} }, SADA)[0].kg).toBeUndefined();
  });
  it('takes the weight from a plan in percentages', () => {
    const [s] = stavkeDana([{ ...plan(['bench', 3])[0], posto: 80 }], { vjezbe, treninzi: [], serije: [], profil: { maksimumi: { bench: 100 } } }, SADA);
    expect(s.kg).toBe(80);
  });
});

describe('ciljeviDana', () => {
  const noge = povijest([['cucanj', BLIZU, [6, 6, 6]], ['bench', 60, [8, 8, 7]]]);
  it('shows a whole new rank one rep away', () => {
    const { dolje, uPopisu } = ciljevi(plan(['cucanj', 3], ['ekstenzija_nogu', 2]), noge);
    expect(dolje).toMatchObject({ stavka: { v: { id: 'cucanj' } }, kg: BLIZU, ponavljanja: 7, rang: { kategorija: 'noge' } });
    expect(uPopisu.has('cucanj')).toBe(false);
  });
  it('says nothing about the squat on a day without it', () => {
    const { dolje, uPopisu } = ciljevi(plan(['bench', 3], ['veslanje_kabel', 3]), noge);
    expect(dolje?.stavka.v.id).not.toBe('cucanj');
    expect(uPopisu.has('cucanj')).toBe(false);
  });
  it('one set beats the boss and brings the rank', () => {
    const { dolje } = ciljevi(plan(['bench', 3], ['cucanj', 3]), noge, { pr: [] });
    expect(dolje).toMatchObject({ stavka: { v: { id: 'cucanj' } }, ponavljanja: 7, pr: true, rang: { kategorija: 'noge' } });
  });
  it('an exercise that already gave the boss its record is not asked again, its rank stays in the list', () => {
    const { dolje, uPopisu } = ciljevi(plan(['bench', 3], ['cucanj', 3]), noge, { pr: ['cucanj'] });
    expect(dolje).toMatchObject({ stavka: { v: { id: 'bench' } }, kg: 60, ponavljanja: 9, pr: true });
    expect(dolje!.rang).toBeUndefined();
    expect(uPopisu.get('cucanj')).toMatchObject({ ponavljanja: 7 });
  });
  it('an old record that stands higher makes a new rank no record', () => {
    const staro = povijest([['cucanj', BLIZU + 40, [5]]], [['cucanj', BLIZU, [6, 6, 6]], ['bench', 60, [8, 8, 7]]]);
    staro.treninzi[0].datum = staro.treninzi[0].zavrseno = '2026-06-01T12:00:00.000Z';
    for (const s of staro.serije) if (s.treningId === 1) s.datum = '2026-06-01T12:00:00.000Z';
    const { dolje, uPopisu } = ciljevi(plan(['cucanj', 3], ['bench', 3]), staro, { pr: [] });
    expect(dolje?.stavka.v.id).toBe('bench');
    expect(uPopisu.get('cucanj')?.pr).toBe(false);
  });
  it('never asks for more weight than the progression gives', () => {
    const { dolje, stavke } = ciljevi(plan(['cucanj', 3, 6, 10]), povijest([['cucanj', 100, [10, 10, 10]]]), { pr: [] });
    expect(stavke[0].kg).toBe(105);
    // 105 kg takes 9 reps for a record, three over the suggested 6: too far to promise.
    expect(dolje).toBeNull();
  });
  it('is empty the first time and with exercises that have no rank', () => {
    expect(ciljevi(plan(['bench', 3]), { treninzi: [], serije: [] }, { pr: [] })).toMatchObject({ dolje: null });
    expect(ciljevi(plan(['running', 1]), povijest([['bench', 60, [8]]])).uPopisu.size).toBe(0);
  });
});
