import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Plan, Profil } from '../types';
import { bazaTreninga, istiPlan, ponudaPlanova, VRSTE, vrstaTreninga } from './baza';
import { napraviPlan } from './plan';

const profil: Profil = {
  id: 'ja', ime: '', spol: 'm', godinaRodjenja: 1995, visina: 180, cilj: 'misici', daniTjedno: 5, trajanje: 60, oprema: 'teretana', problemi: [], iskljuceneVjezbe: [],
  stazPrijeMjeseci: 24, tema: 'auto', sakrijKilazu: false, kreirano: '2026-12-01T10:00:00.000Z'
};
const katalog = new Map(VJEZBE.map((v) => [v.id, v]));
const baza = (x: Partial<Profil> = {}, plan?: Plan, mjesto = x.oprema ?? profil.oprema) => bazaTreninga({ profil: { ...profil, ...x }, vlastite: [], katalog, plan, mjesto });
const t = (...v: [string, number][]) => vrstaTreninga(v.map(([vjezbaId, serije]) => ({ vjezbaId, serije })), katalog);

describe('ready workouts', () => {
  it('what kind a workout is goes by its sets, never by its name; calves and core tell nothing', () => {
    expect(t(['bench', 4], ['lateralno', 3], ['triceps_kabel', 3], ['list', 5])).toBe('Push');
    expect(t(['lat_pull', 4], ['veslanje_kabel', 3], ['biceps', 3], ['plank', 3])).toBe('Pull');
    expect(t(['cucanj', 4], ['pregib_nogu', 3], ['list', 3])).toBe('Legs');
    expect(t(['bench', 4], ['lat_pull', 4], ['biceps', 2], ['triceps_kabel', 2])).toBe('Upper');
    expect(t(['hip_thrust', 3], ['sprava_prsa', 3], ['veslanje_kabel', 3])).toBe('Full body');
    expect(t(['biceps', 4], ['triceps_kabel', 4], ['bench', 2])).toBe('Arms');
  });

  it('there is something of every kind in the gym, whole and once', () => {
    const b = baza();
    for (const v of VRSTE) expect(b.filter((x) => x.vrsta === v).length, v).toBeGreaterThan(0);
    expect(new Set(b.map((x) => JSON.stringify(x.vjezbe.map((y) => [y.vjezbaId, y.serije])))).size).toBe(b.length);
    for (const x of b) {
      expect(x.vjezbe.length, x.naziv).toBeGreaterThanOrEqual(3);
      expect(x.naziv).not.toMatch(/^(Workout|Day) /);
      // Percentages of a 1RM and waves by weeks mean nothing for one day.
      expect(x.vjezbe.some((y) => y.posto || y.tjedni || y.setovi), x.naziv).toBe(false);
    }
    expect(b.some((x) => x.izvor === '5/3/1 Boring But Big')).toBe(false);
    expect(b.flatMap((x) => x.vjezbe).filter((y) => katalog.get(y.vjezbaId)!.rucno)).toEqual([]);
  });

  it('days already in the plan aren\'t offered, days of an earlier plan come first', () => {
    const plan = napraviPlan(profil, [], 'pplul5');
    expect(baza({}, plan).some((x) => x.izvor.startsWith('Push, Pull, Legs + '))).toBe(false);
    const stari = { ...plan, splitNaziv: 'My plan, 5 days', doKad: '2026-12-20T10:00:00.000Z', dani: [{ naziv: 'Beach day', vjezbe: [{ vjezbaId: 'bench', serije: 9, repMin: 8, repMax: 12 }] }] };
    expect(baza({ stariPlanovi: [stari] }, plan)[0]).toMatchObject({ naziv: 'Beach day', izvor: 'My plan', vrsta: 'Push' });
  });

  it('at home only what can be done there, and never with a sore knee under load', () => {
    for (const x of baza({ oprema: 'doma' })) for (const y of x.vjezbe) expect(['bucice', 'bez', 'kettlebell'], `${x.naziv}: ${y.vjezbaId}`).toContain(katalog.get(y.vjezbaId)!.oprema);
    for (const x of baza({ problemi: ['koljeno_l'] })) for (const y of x.vjezbe) expect(katalog.get(y.vjezbaId)!.opterecuje, y.vjezbaId).not.toContain('koljeno');
  });
});

describe('plans to pick from', () => {
  it('the app\'s own come first, made for this person, then the programs', () => {
    const { moguci, skriveno } = ponudaPlanova(profil, []);
    expect(skriveno).toBe(0);
    expect(moguci.slice(0, 6).every((x) => !x.program)).toBe(true);
    expect(moguci.every((x) => x.plan.dani.length > 0 && !/\d days$/.test(x.naziv))).toBe(true);
    expect(istiPlan(moguci.find((x) => x.kljuc === 'pplul5')!.plan, napraviPlan(profil, [], 'pplul5'))).toBe(true);
  });
  it('one that can\'t be done here is counted, not shown', () => {
    const { moguci, skriveno } = ponudaPlanova({ ...profil, oprema: 'bez' }, []);
    expect(skriveno).toBeGreaterThan(0);
    for (const x of moguci) expect(x.plan.dani.every((d) => d.vjezbe.length > 0), x.naziv).toBe(true);
  });
});
