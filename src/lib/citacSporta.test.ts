import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { DODATNE } from '../data/vjezbe-dodatne';
import type { Vjezba } from '../types';
import { kratkiTrening, odvojiDan, procitajSport, type Aktivnost } from './citacSporta';
import { ciljKardija, imaDaljinu, krivaDaljina, opisKardija, sekundeKardija, tempo } from './daljina';
import { procitajPlan, uPlan } from './uvozPlana';

const SVE: Vjezba[] = [...VJEZBE, ...DODATNE];
const sport = (t: string) => procitajSport(t)?.map(({ naziv: _, ...a }) => a) ?? null;
const jedan = (vjezbaId: string, x: Partial<Aktivnost> = {}) => [{ vjezbaId, serije: 1, ...x }];
const v = (id: string) => SVE.find((x) => x.id === id)!;
/** A text all the way to the plan that is saved. */
function plan(tekst: string) {
  const r = procitajPlan(tekst, SVE);
  return { r, dani: uPlan('Proba', r.dani.map((d) => ({ naziv: d.naziv, vjezbe: d.vjezbe.map((stavka) => ({ stavka, vjezbaId: stavka.vjezbaId ?? stavka.naziv })) }))).dani };
}

describe('sports in a plan someone typed', () => {
  // Every row of the table this was asked for with, as people really wrote it.
  it.each([
    ['swimming 1k', jedan('swimming', { metara: 1000 })], ['swim 1 km', jedan('swimming', { metara: 1000 })], ['plivanje 1000m', jedan('swimming', { metara: 1000 })],
    ['swimming 1k+', jedan('swimming', { metara: 1000, najmanje: true })],
    ['swimming 1k - freestyle w sprinting', jedan('swimming_freestyle', { metara: 1000, napomena: 'w sprinting' })],
    ['swimming 1k+ - freestyle constitution and distance', jedan('swimming_freestyle', { metara: 1000, najmanje: true, napomena: 'constitution and distance' })],
    ['kraul 40x25m', jedan('swimming_freestyle', { metara: 1000, napomena: '40 x 25 m' })], ['10 x 100 m prsno', jedan('swimming_breaststroke', { metara: 1000, napomena: '10 x 100 m' })],
    ['200m leđno, 100m leptir, 400m mješovito', [...jedan('swimming_backstroke', { metara: 200 }), ...jedan('swimming_butterfly', { metara: 100 }), ...jedan('swimming_medley', { metara: 400 })]],
    ['run 5k', jedan('running', { metara: 5000 })], ['trčanje 5 km', jedan('running', { metara: 5000 })], ['5km jog', jedan('running', { metara: 5000 })],
    ['8x400m odmor 90s', [{ vjezbaId: 'running', serije: 8, metara: 400, odmor: 90, pogodjeno: true }]],
    ['bike 20 km', jedan('cycling', { metara: 20_000 })], ['bicikl 1h 30min', jedan('cycling', { sekunde: 5400 })],
    ['walk 3.5 km', jedan('walking', { metara: 3500 })], ['hod 3,5 km', jedan('walking', { metara: 3500 })],
    ['row 2000m', jedan('rowing_machine', { metara: 2000 })], ['veslanje 2 km', jedan('rowing_machine', { metara: 2000 })],
    ['hike 12 km 600 m uspona', jedan('hiking', { metara: 12_000, napomena: '600 m uspona' })],
    ['rolanje 45\'', jedan('inline_skating', { sekunde: 2700 })], ['skating 1:15 h', jedan('skating', { sekunde: 4500 })],
    ['swim 2 miles', jedan('swimming', { metara: 3219, napomena: '2 miles' })], ['run 800 yd', jedan('running', { metara: 732, napomena: '800 yd' })],
    ['run 5k in 25:30', jedan('running', { metara: 5000, sekunde: 1530 })], ['kraul, 1000 m, 25 min', jedan('swimming_freestyle', { metara: 1000, sekunde: 1500 })],
    ['Swimming 30 min', jedan('swimming', { sekunde: 1800 })], ['Plivanje 40 min', jedan('swimming', { sekunde: 2400 })], ['swim', jedan('swimming')],
    ['swim 50m', jedan('swimming', { nejasno: 50 })], ['Stolni tenis 1h', jedan('table_tennis', { sekunde: 3600 })]
  ] as [string, unknown][])('%s', (tekst, ocekivano) => expect(sport(tekst)).toEqual(ocekivano));

  it.each(['Walking lunges 3x10', 'Seated row 3x10', 'Veslanje na sajli 4x10', 'Barbell row 3x8', 'row 4x10', 'Farmer\'s walk 3x40m', 'Butterfly 3x12', 'Butterfly machine', 'Bicycle crunch 3x20', 'Mountain climbers 3x30s',
    'Jump rope 3x60', 'Box jumps 3x8', 'Bench press 4x8', 'I like to go swimming in the summer with friends', 'https://example.com/run-5k', 'Kettlebell swing 3x15', 'Plank 3x60s'])('"%s" stays with the gym reader', (t) => expect(sport(t)).toBeNull());

  it('a day and what to do on it in one line', () => {
    expect([['Mon: swimming'], ['Ponedjeljak - plivanje'], ['D1) swim'], ['Dan 2: Bench press 3x8'], ['Četvrtak trčanje 5 km']].map(([t]) => odvojiDan(t))).toEqual([
      { dan: 'Mon', ostatak: 'swimming' }, { dan: 'Ponedjeljak', ostatak: 'plivanje' }, { dan: 'Day 1', ostatak: 'swim' }, { dan: 'Dan 2', ostatak: 'Bench press 3x8' }, { dan: 'Četvrtak', ostatak: 'trčanje 5 km' }]);
    for (const t of ['Day 1', 'Monday', 'Dips 3x8', 'Sunny day run', 'Deadlift 3x5', 'Petak', 'Training']) expect(odvojiDan(t), t).toBeNull();
  });

  it('the plan nobody could read: days 1, 2, 4 and 5', () => {
    const { r, dani } = plan('Day 1 swimming 1k - freestyle w sprinting\nDay 2 20min full body - body weight training\nDay 3 rest\nDay 4 swimming 1k+ - freestyle constitution and distance\nDay 5 20min full body - body weight training');
    expect(dani.map((d) => d.naziv)).toEqual(['Day 1', 'Day 2', 'Day 4', 'Day 5']);
    expect(dani[0].vjezbe).toEqual([{ vjezbaId: 'swimming_freestyle', serije: 1, repMin: 1, repMax: 1, metara: 1000, napomena: 'w sprinting' }]);
    expect(ciljKardija(dani[2].vjezbe[0], v('swimming_freestyle'))).toBe('1000 m or more');
    // Twenty minutes: legs, push, hips and the middle of the body, nothing that needs equipment.
    expect(dani[1].vjezbe.map((x) => x.vjezbaId)).toEqual(['cucanj_tt', 'sklekovi', 'most_tt', 'dead_bug', 'reverse_lunge_bodyweight']);
    for (const x of dani[1].vjezbe) expect(v(x.vjezbaId).oprema).toBe('bez');
    expect(r.preskoceno).toEqual([]);
    expect([kratkiTrening('20min full body - body weight training'), kratkiTrening('Cijelo tijelo 30 min, vlastita težina'), kratkiTrening('Full body'), kratkiTrening('Bodyweight squat 3x12')]).toEqual([20, 30, null, null]);
  });

  it('one swim is one swim, with the whole time, and the gym around it is read as before', () => {
    const { r, dani } = plan('Dan 1: Bench press 4x8\nLateral raise 3x15\nPlivanje 30 min\n\nUtorak trčanje 5 km\nFriday\nSquat 5x5\nRun 2k\nRun 3k');
    expect(r.dani.map((d) => d.naziv)).toEqual(['Dan 1', 'Utorak', 'Friday']);
    expect(r.dani[0].vjezbe.map((x) => [x.naziv, x.serije])).toEqual([['Bench press', 4], ['Lateral raise', 3], ['Plivanje 30 min', 1]]);
    expect(dani[0].vjezbe[2]).toMatchObject({ vjezbaId: 'swimming', serije: 1, repMin: 1800, repMax: 1800 });
    // The same sport twice in a day is one, as far as both together.
    expect(dani[2].vjezbe.at(-1)).toMatchObject({ vjezbaId: 'running', metara: 5000 });
  });

  it('a line it can\'t read is named, and a rest day isn\'t', () => {
    expect(plan('Day 1 flying 3 hours around\nDay 2 rest').r).toMatchObject({ dani: [], preskoceno: ['Day 1 flying 3 hours around'] });
  });
});

describe('distance', () => {
  it('pace in the words of each sport', () => {
    expect(tempo({ sekunde: 1500, metara: 1000 }, v('swimming_freestyle'))).toBe('2:30 /100 m');
    expect(tempo({ sekunde: 1530, metara: 5000 }, v('running'))).toBe('5:06 /km');
    expect(tempo({ sekunde: 3600, metara: 24_000 }, v('cycling'))).toBe('24 km/h');
    expect(tempo({ sekunde: 480, metara: 2000 }, v('rowing_machine'))).toBe('2:00 /500 m');
    expect([tempo({ sekunde: 600 }, v('running')), tempo({ metara: 600 }, v('running')), tempo({ sekunde: 60, metara: 60 }, v('tennis'))]).toEqual([null, null, null]);
    expect(opisKardija({ sekunde: 1500, metara: 1000 }, v('swimming'))).toBe('25 min, 1000 m, 2:30 /100 m');
    expect(opisKardija({ metara: 5250 }, v('running'))).toBe('5.25 km');
  });

  it('a pace nobody has is a typo, and a distance alone still counts for some minutes', () => {
    expect(krivaDaljina({ sekunde: 600, metara: 50_000 }, v('running'))).toMatch(/0:12 \/km: check both numbers/);
    expect(krivaDaljina({ sekunde: 1500, metara: 5000 }, v('running'))).toBeNull();
    expect(Math.round(sekundeKardija({ metara: 5000 }, v('running')) / 60)).toBe(30);
    expect(sekundeKardija({ sekunde: 60, metara: 5000 }, v('running'))).toBe(60);
  });

  it('every sport that takes a distance is in the library', () => {
    for (const id of ['running', 'walking', 'cycling', 'swimming', 'rowing_machine', 'hiking', 'kayaking', 'sup', 'cross_country_skiing', 'inline_skating']) expect([id, !!v(id), imaDaljinu({ id })]).toEqual([id, true, true]);
    expect(imaDaljinu({ id: 'tennis' })).toBe(false);
  });
});
