import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija, Vjezba } from '../types';
import { bezPomoci, kolikoFali, rangoviKategorija, rekordiUTreningu, ukupniRang } from './analiza';
import { idVlastite, izveziCsv, parseCsv, prepoznajVjezbu, uveziCsv } from './csv';
import { bodoviTesta, parseVrijeme, provjeriTest } from './kondicija';
import { idsPredlozaka, napraviPlan, planZaMjesto, SPLITOVI, zamjene } from './plan';
import { napomenaZaVjezbu } from './savjeti';
import { prijedlog } from './progresija';
import { bodovi, dots, PRAGOVI, procjena1RM, rangIzBodova, vrijednostZaBodove } from './rang';
import { mastNavy, prosjekKilaze } from './tijelo';
import { formatVrijeme, opisSerije, trajanje } from './format';
import { godinaTrofeja, trofej } from './trofej';
import { nizTjedana, stazMjeseci } from './vrijeme';
import { xpZaTrening, xpZaTrup } from './xp';

const mapa = new Map<string, Vjezba>(VJEZBE.map((v) => [v.id, v]));
const v = (id: string) => mapa.get(id)!;

describe('1RM and rank', () => {
  it('estimates 1RM with Epley and drops sets over 10 reps', () => {
    expect(procjena1RM(80, 6)).toBeCloseTo(96);
    expect(procjena1RM(100, 1)).toBe(100);
    expect(procjena1RM(60, 11)).toBeNull();
    expect(procjena1RM(0, 5)).toBeNull();
  });

  it('bench at 1.2x bodyweight is Athlete I', () => {
    const b = bodovi(1.2, PRAGOVI.m.bench);
    expect(b).toBeCloseTo(8.4);
    expect(rangIzBodova(b).naziv).toBe('Athlete I');
  });

  it('thresholds are exactly where a rank starts', () => {
    expect(rangIzBodova(bodovi(1.25, PRAGOVI.m.bench)).naziv).toBe('Elite III');
    expect(rangIzBodova(bodovi(1.5, PRAGOVI.m.bench)).naziv).toBe('Veteran III');
    expect(rangIzBodova(bodovi(1.75, PRAGOVI.m.bench)).naziv).toBe('Beast III');
    // Titan at 2 x bodyweight (Elite), Titan II 5 % above it, Titan I 10 %.
    expect(rangIzBodova(bodovi(2.0, PRAGOVI.m.bench)).naziv).toBe('Titan III');
    expect(rangIzBodova(bodovi(2.0 * 1.05, PRAGOVI.m.bench)).naziv).toBe('Titan II');
    expect(rangIzBodova(0).naziv).toBe('Beginner III');
    expect(rangIzBodova(99).naziv).toBe('Titan I');
  });

  it('vrijednostZaBodove is the inverse of bodovi', () => {
    for (const b of [1.5, 3, 7.7, 12, 18.2, 19.6, 20.5]) {
      expect(bodovi(vrijednostZaBodove(b, PRAGOVI.m.squat), PRAGOVI.m.squat)).toBeCloseTo(b);
    }
  });

  it('DOTS for 500 kg at 80 kg is about 345', () => {
    expect(dots(500, 80, 'm')).toBeGreaterThan(343);
    expect(dots(500, 80, 'm')).toBeLessThan(347);
  });
});

describe('rank by category', () => {
  const profil = { spol: 'm' as const, godinaRodjenja: new Date().getFullYear() - 30 };
  const danas = new Date().toISOString();
  const serije: Serija[] = [
    { treningId: 1, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 6, zagrijavanje: false, datum: danas },
    { treningId: 1, vjezbaId: 'bench', redni: 0, kg: 120, ponavljanja: 5, zagrijavanje: true, datum: danas },
    { treningId: 1, vjezbaId: 'plank', redni: 1, sekunde: 45, zagrijavanje: false, datum: danas },
    { treningId: 1, vjezbaId: 'biceps', redni: 1, kg: 20, ponavljanja: 10, zagrijavanje: false, datum: danas }
  ];

  it('warm-up sets and exercises without a standard do not count for rank', () => {
    const r = rangoviKategorija(serije, mapa, profil, 80);
    expect(r.potisak?.info.naziv).toBe('Athlete I');
    expect(r.trup?.info.rang).toBe('silver');
    expect(Object.keys(r).sort()).toEqual(['potisak', 'trup']);
  });

  it('overall rank needs results in at least three groups', () => {
    const dvije = rangoviKategorija(serije, mapa, profil, 80);
    expect(ukupniRang(dvije)).toBeNull();
    const tri = rangoviKategorija([...serije, { treningId: 1, vjezbaId: 'cucanj', redni: 1, kg: 100, ponavljanja: 5, zagrijavanje: false, datum: danas }], mapa, profil, 80);
    expect(ukupniRang(tri)).not.toBeNull();
  });

  it('without bodyweight there is no rank for relative lifts', () => {
    const r = rangoviKategorija(serije, mapa, profil, null);
    expect(r.potisak).toBeUndefined();
    expect(r.trup).toBeDefined();
  });

  it('the target from "what it takes" is always enough', () => {
    const bench = [{ treningId: 1, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 6, zagrijavanje: false, datum: danas }];
    const rk = rangoviKategorija(bench, mapa, profil, 80).potisak!;
    const pet = Number(/for example ([\d.]+) kg × 5/.exec(kolikoFali(rk, v('bench'), profil, 80)!.tekst)![1]);
    const novi = rangoviKategorija([{ ...bench[0], kg: pet, ponavljanja: 5 }], mapa, profil, 80).potisak!;
    expect(Math.floor(novi.info.bodovi)).toBe(Math.floor(rk.info.bodovi) + 1);
  });
  it('what it takes gives the weight for the next step', () => {
    const r = rangoviKategorija(serije, mapa, profil, 80);
    const f = kolikoFali(r.potisak!, v('bench'), profil, 80);
    expect(f?.cilj).toBe('Elite III');
    expect(f?.tekst).toContain('1RM 100 kg');
  });

  it('a record only counts when the previous result is beaten', () => {
    const stare: Serija[] = [{ treningId: 1, vjezbaId: 'bench', redni: 1, kg: 75, ponavljanja: 6, zagrijavanje: false, datum: '2026-01-01T10:00:00' }];
    const nove: Serija[] = [
      { treningId: 2, vjezbaId: 'bench', redni: 1, kg: 77.5, ponavljanja: 6, zagrijavanje: false, datum: '2026-01-05T10:00:00' },
      { treningId: 2, vjezbaId: 'cucanj', redni: 1, kg: 100, ponavljanja: 5, zagrijavanje: false, datum: '2026-01-05T10:10:00' }
    ];
    const r = rekordiUTreningu(2, [...stare, ...nove], mapa);
    expect(r.map((x) => x.vjezbaId)).toEqual(['bench']);
  });
});

describe('conditioning', () => {
  it('5 km in 22:31 at age 25 is Elite III', () => {
    expect(rangIzBodova(bodoviTesta('5km', 1351, 'm', 25)).naziv).toBe('Elite III');
  });
  it('slower is a lower rank, faster a higher one', () => {
    expect(bodoviTesta('5km', 1600, 'm', 25)).toBeLessThan(bodoviTesta('5km', 1351, 'm', 25));
    expect(bodoviTesta('milja', 300, 'm', 25)).toBeGreaterThan(15);
  });
  it('time is read and written', () => {
    expect(parseVrijeme('25:40')).toBe(1540);
    expect(parseVrijeme('1:02:10')).toBe(3730);
    expect(parseVrijeme('25')).toBe(1500);
    expect(formatVrijeme(1540)).toBe('25:40');
  });
  it('a mistyped time is rejected', () => {
    for (const t of ['', '5:7', '25:60', '1:60:00', 'abc', '2540']) expect(parseVrijeme(t)).toBeNull();
  });
  it('an impossible test result reports an error', () => {
    expect(provjeriTest('5km', 25)).not.toBeNull();
    expect(provjeriTest('5km', 1500)).toBeNull();
    expect(provjeriTest('milja', 200)).not.toBeNull();
    expect(provjeriTest('sklekovi', 0)).not.toBeNull();
    expect(provjeriTest('sklekovi', 40)).toBeNull();
    expect(provjeriTest('sklekovi', 400)).not.toBeNull();
  });
});

describe('XP', () => {
  const zbroj = (stavke: { xp: number }[]) => stavke.reduce((a, s) => a + s.xp, 0);
  const osnova = { izPlana: true, efektivneSerije: 10, trajanjeMin: 50, zagrijavanjeIZglobovi: true, imaTrup: true, brojRekorda: 4, vecDanas: 0, ispunjavaTjedniCilj: false };
  it('scores the work done, a little for turning up, records at most three', () => {
    // 30 for the plan workout, 10 effective sets × 6, warm-up 20, core 20, three records × 40.
    expect(zbroj(xpZaTrening(osnova))).toBe(30 + 60 + 20 + 20 + 120);
    expect(zbroj(xpZaTrening({ ...osnova, efektivneSerije: 18 }))).toBe(30 + 108 + 20 + 20 + 120);
  });
  it('respects the daily max, but the weekly bonus goes on top', () => {
    expect(zbroj(xpZaTrening({ ...osnova, vecDanas: 250 }))).toBe(50);
    expect(zbroj(xpZaTrening({ ...osnova, vecDanas: 300, ispunjavaTjedniCilj: true }))).toBe(150);
  });
  it('a workout under 15 minutes earns nothing', () => {
    expect(xpZaTrening({ ...osnova, trajanjeMin: 10 })).toEqual([]);
  });
});

describe('streak and training age', () => {
  const sada = new Date(2026, 11, 3); // Wednesday
  it('the joker bridges one empty week', () => {
    const d = [new Date(2026, 11, 1), new Date(2026, 10, 25), new Date(2026, 10, 11)];
    expect(nizTjedana(d, sada)).toEqual({ tjedana: 3, jokeriIskoristeni: 1 });
  });
  it('the current week without a workout does not break the streak', () => {
    expect(nizTjedana([new Date(2026, 10, 25), new Date(2026, 10, 18)], sada).tjedana).toBe(2);
  });
  it('two empty weeks break the streak', () => {
    expect(nizTjedana([new Date(2026, 10, 11)], sada).tjedana).toBe(0);
  });
  it('training age counts active weeks and earlier months', () => {
    expect(stazMjeseci([new Date(2026, 10, 25), new Date(2026, 10, 26)], 6)).toBeCloseTo(6 + 1 / 4.345);
  });
  it('a history from before the app is part of the months trained before it, not on top of them', () => {
    const tjedana = (n: number) => Array.from({ length: n }, (_, k) => new Date(2026, 10, 25 - 7 * k));
    const kreirano = new Date(2026, 11, 1).toISOString();
    // Three years by the answer, and the same three years in the file, then one week in the app.
    expect(stazMjeseci([...tjedana(156), new Date(2026, 11, 2)], 36, kreirano)).toBeCloseTo(36 + 1 / 4.345);
    expect(stazMjeseci(tjedana(156), 0, kreirano)).toBeCloseTo(156 / 4.345);
  });
});

describe('progression', () => {
  const pv = { vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 12 };
  it('a plan with one number of reps says "10", not "10–10"', () => {
    const deset = { ...pv, repMin: 10, repMax: 10 };
    expect(prijedlog(v('bench'), deset, []).poruka).toContain('lift for 10 clean reps');
    expect(prijedlog(v('bench'), deset, [{ kg: 80, ponavljanja: 5 }]).poruka).toContain('below 10:');
    expect(prijedlog(v('bench'), { ...pv, repMin: 8, repMax: 12 }, []).poruka).toContain('lift for 8–12 clean reps');
  });
  it('all sets at the top: +2.5 kg', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 12 }, { kg: 75, ponavljanja: 12 }, { kg: 75, ponavljanja: 12 }]);
    expect(p).toMatchObject({ kg: 77.5, ponavljanja: 8 });
  });
  it('otherwise the same weight and one more rep', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 10 }, { kg: 75, ponavljanja: 9 }, { kg: 75, ponavljanja: 8 }]);
    expect(p).toMatchObject({ kg: 75, ponavljanja: 11 });
  });
  it('two easy sets raise the weight before the top', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 9, ocjena: 'lako' }, { kg: 75, ponavljanja: 9, ocjena: 'lako' }, { kg: 75, ponavljanja: 8 }]);
    expect(p.kg).toBe(77.5);
  });
  it('hard and just under the range: same weight', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 80, ponavljanja: 7, ocjena: 'tesko' }]);
    expect(p).toMatchObject({ kg: 80, ponavljanja: 8 });
  });
  it('well below the range: about 4 % off per missing rep, down to a plate step', () => {
    expect(prijedlog(v('bench'), pv, [{ kg: 80, ponavljanja: 6, ocjena: 'tesko' }])).toMatchObject({ kg: 72.5, ponavljanja: 8 });
  });
  it('three workouts at the same weight without a rep more: 10 % off', () => {
    const s = (r: number) => [{ kg: 80, ponavljanja: r }, { kg: 80, ponavljanja: r - 1 }, { kg: 80, ponavljanja: r - 2 }];
    const p = prijedlog(v('bench'), pv, s(9), { ranije: [s(9), s(10)] });
    expect(p).toMatchObject({ kg: 72.5, ponavljanja: 12 });
    // Still adding reps: no plateau.
    expect(prijedlog(v('bench'), pv, s(10), { ranije: [s(9), s(8)] }).kg).toBe(80);
  });
  it('back after a break: 10 % lighter after three weeks, 20 % after six', () => {
    const z = [{ kg: 80, ponavljanja: 10 }];
    expect(prijedlog(v('bench'), pv, z, { danaOdZadnjeg: 10 }).kg).toBe(80);
    expect(prijedlog(v('bench'), pv, z, { danaOdZadnjeg: 25 }).kg).toBe(72.5);
    expect(prijedlog(v('bench'), pv, z, { danaOdZadnjeg: 50 }).kg).toBe(65);
  });
  it('far past the top with reps to spare: a bigger jump', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 14 }, { kg: 75, ponavljanja: 13 }, { kg: 75, ponavljanja: 12 }]);
    expect(p.kg).toBe(80);
  });
  it('light dumbbells go up by 1 kg', () => {
    const l = { ...pv, vjezbaId: 'lateralno', repMin: 12, repMax: 15 };
    expect(prijedlog(v('lateralno'), l, [1, 2, 3].map(() => ({ kg: 8, ponavljanja: 15 }))).kg).toBe(9);
  });
  it('bodyweight reps far past the range suggest adding weight', () => {
    expect(prijedlog(v('sklekovi'), { ...pv, vjezbaId: 'sklekovi' }, [{ ponavljanja: 20 }]).poruka).toContain('Add weight');
  });
  it('fewer sets than planned do not raise the weight', () => {
    expect(prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 12 }]).kg).toBe(75);
  });
  it('easy lighter sets do not raise the weight if the main one was hard', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 80, ponavljanja: 8, ocjena: 'tesko' }, { kg: 60, ponavljanja: 12, ocjena: 'lako' }, { kg: 60, ponavljanja: 12, ocjena: 'lako' }]);
    expect(p.kg).toBe(80);
  });
  it('legs go up by 5 kg, dumbbells by 2 kg', () => {
    const top = [{ kg: 100, ponavljanja: 12 }, { kg: 100, ponavljanja: 12 }, { kg: 100, ponavljanja: 12 }];
    expect(prijedlog(v('cucanj'), { ...pv, vjezbaId: 'cucanj' }, top).kg).toBe(105);
    expect(prijedlog(v('bucice_ravna'), { ...pv, vjezbaId: 'bucice_ravna' }, top).kg).toBe(102);
  });
});

describe('progression at the lightest weight', () => {
  const jedna = (ponavljanja: number) => [{ kg: 2.5, ponavljanja }];
  const l = { vjezbaId: 'cable_curl', serije: 1, repMin: 12, repMax: 20 };
  it('never promises a lighter one', () => {
    for (const p of [
      prijedlog(v('cable_curl'), l, jedna(8)),
      prijedlog(v('cable_curl'), l, jedna(14), { danaOdZadnjeg: 30 }),
      prijedlog(v('cable_curl'), l, jedna(14), { ranije: [jedna(14), jedna(14)] })
    ]) {
      expect(p.kg).toBe(2.5);
      expect(p.poruka).toMatch(/[Ss]ame weight/);
      expect(p.poruka).not.toContain('2.5 kg');
    }
    expect(prijedlog(v('cable_curl'), l, jedna(8)).ponavljanja).toBe(9);
  });
});

describe('plan', () => {
  const osnova = { daniTjedno: 3, trajanje: 45, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  it('builds 3 full body days from existing exercises', () => {
    const p = napraviPlan(osnova);
    expect(p.splitId).toBe('fb3');
    expect(p.dani).toHaveLength(3);
    for (const d of p.dani) {
      for (const pv of d.vjezbe) expect(mapa.has(pv.vjezbaId)).toBe(true);
      expect(d.vjezbe.filter((x) => v(x.vjezbaId).kategorija === 'trup').length).toBeGreaterThan(0);
    }
    // The full body start is my own first plan: goblet squat, dumbbell press, one-arm row.
    expect(p.dani[0].vjezbe.slice(0, 3).map((x) => x.vjezbaId)).toEqual(['goblet_cucanj', 'bucice_ravna', 'veslanje_bucica']);
  });
  it('weak knees pick the box squat over the regular one, and a left knee counts as a knee', () => {
    for (const problemi of [['koljeno'], ['koljeno_l']] as const) {
      const p = napraviPlan({ ...osnova, daniTjedno: 4, problemi: [...problemi] });
      expect(p.dani[3].vjezbe[0].vjezbaId).toBe('cucanj_klupa');
    }
    expect(napraviPlan({ ...osnova, daniTjedno: 4 }).dani[3].vjezbe[0].vjezbaId).toBe('cucanj');
  });
  it('an excluded exercise never shows up', () => {
    const p = napraviPlan({ ...osnova, iskljuceneVjezbe: ['cucanj', 'cucanj_klupa'] });
    expect(p.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId))).not.toContain('cucanj');
  });
  it('home and no equipment only use available exercises', () => {
    const doma = napraviPlan({ ...osnova, oprema: 'doma' });
    expect(doma.dani.flatMap((d) => d.vjezbe).every((x) => ['bucice', 'bez', 'kettlebell'].includes(v(x.vjezbaId).oprema))).toBe(true);
    const bez = napraviPlan({ ...osnova, oprema: 'bez' });
    expect(bez.dani.flatMap((d) => d.vjezbe).every((x) => v(x.vjezbaId).oprema === 'bez')).toBe(true);
  });
  it('a swap from the profile goes into the plan, and the original comes back when the equipment does not fit', () => {
    const ima = (p: ReturnType<typeof napraviPlan>, id: string) => p.dani.some((d) => d.vjezbe.some((x) => x.vjezbaId === id));
    const plan = napraviPlan({ ...osnova, zamjene: { bench: 'bucice_ravna' } });
    expect(ima(plan, 'bench')).toBe(false);
    expect(ima(plan, 'bucice_ravna')).toBe(true);
    const doma = napraviPlan({ ...osnova, oprema: 'bez', zamjene: { sklekovi: 'bench' } });
    expect(ima(doma, 'bench')).toBe(false);
    expect(ima(doma, 'sklekovi')).toBe(true);
  });
  it('a weak knee never gets an exercise that loads the knee, even with exclusions', () => {
    for (const oprema of ['teretana', 'doma', 'bez'] as const) {
      for (const dani of [2, 3, 4, 5, 6]) {
        const p = napraviPlan({ ...osnova, oprema, daniTjedno: dani, trajanje: 75, problemi: ['koljeno'], iskljuceneVjezbe: ['cucanj_klupa', 'goblet_cucanj', 'cucanj_tt'] });
        for (const x of p.dani.flatMap((d) => d.vjezbe)) expect(v(x.vjezbaId).opterecuje).not.toContain('koljeno');
      }
    }
  });
  it('rank-carrying exercises have at most 10 reps', () => {
    for (const cilj of ['snaga', 'misici', 'mrsavljenje', 'zdravlje'] as const) {
      const p = napraviPlan({ ...osnova, cilj, trajanje: 75 });
      for (const x of p.dani.flatMap((d) => d.vjezbe)) {
        if (v(x.vjezbaId).standard && v(x.vjezbaId).tip === 'kg') expect(x.repMax).toBeLessThanOrEqual(10);
      }
    }
  });
  it('a swap also respects the joints in the profile', () => {
    const k = { oprema: 'teretana' as const, problemi: ['koljeno' as const], iskljucene: [], vlastite: [] };
    for (const x of zamjene('cucanj_klupa', k, ['cucanj_klupa'], 'ledja')) {
      expect(x.opterecuje).not.toContain('koljeno');
      expect(x.opterecuje).not.toContain('ledja');
    }
  });
  it('6 days gives push, pull, legs twice', () => {
    expect(napraviPlan({ ...osnova, daniTjedno: 6 }).dani.map((d) => d.naziv)).toEqual(['Push', 'Pull', 'Legs', 'Push B', 'Pull B', 'Legs B']);
  });
  it('a swap for a sore knee does not load the knee', () => {
    const z = zamjene('cucanj', { oprema: 'teretana', problemi: [], iskljucene: [], vlastite: [] }, ['cucanj'], 'koljeno');
    expect(z.length).toBeGreaterThan(0);
    expect(z.every((x) => !x.opterecuje.includes('koljeno') && x.kategorija === 'noge')).toBe(true);
  });
});

describe('body and trophy', () => {
  it('Navy body fat estimate for 180 cm, waist 88, neck 38', () => {
    expect(mastNavy('m', 180, 88, 38)).toBeCloseTo(18.4, 0);
  });
  it('Navy returns no nonsense percentage for mistyped measurements', () => {
    expect(mastNavy('m', 180, 41, 40)).toBeNull();
    expect(mastNavy('m', 180, 38, 40)).toBeNull();
  });
  it('bodyweight average looks at the last 7 days', () => {
    const m = [
      { datum: '2026-11-01T08:00:00', kg: 90 },
      { datum: '2026-11-20T08:00:00', kg: 82 },
      { datum: '2026-11-22T08:00:00', kg: 83 }
    ];
    expect(prosjekKilaze(m)).toBeCloseTo(82.5);
  });
  it('the trophy follows the year you are in', () => {
    expect([0, 11, 12, 23, 24, 60].map(godinaTrofeja)).toEqual([1, 1, 2, 2, 3, 3]);
  });
  it('brutal in everything after the first year is three stars', () => {
    const t = trofej(1, { bench: 100, squat: 140, deadlift: 170, ohp: 65, pullups: 12 }, 80, 'm');
    expect(t.zvjezdice).toBe(3);
  });
  it('solid in all five is two stars', () => {
    const t = trofej(1, { bench: 75, squat: 95, deadlift: 125, ohp: 50, pullups: 6 }, 80, 'm');
    expect(t.zvjezdice).toBe(2);
  });
});

describe('CSV import', () => {
  it('recognises exercise names from Hevy and Strong', () => {
    expect(prepoznajVjezbu('Bench Press (Barbell)')).toBe('bench');
    expect(prepoznajVjezbu('Incline Bench Press (Dumbbell)')).toBe('bucice_kosa');
    expect(prepoznajVjezbu('Squat (Barbell)')).toBe('cucanj');
    expect(prepoznajVjezbu('Romanian Deadlift (Barbell)')).toBe('rumunjsko');
    expect(prepoznajVjezbu('Pull Up')).toBe('zgibovi');
    expect(prepoznajVjezbu('Seated Cable Row - V Grip (Cable)')).toBe('veslanje_kabel');
    expect(prepoznajVjezbu('Bulgarian Split Squat')).toBe('bulgarian_split_squat_dumbbell');
    expect(prepoznajVjezbu('Bulgarian Split Squat (Barbell)')).toBe('bulgarian_split_squat_barbell');
    expect(prepoznajVjezbu('Split Squat')).toBe('split_squat_dumbbell');
    expect(prepoznajVjezbu('Something Weird')).toBeNull();
    expect(prepoznajVjezbu('Incline Dumbbell Curl')).toBe('biceps_kosa');
    expect(prepoznajVjezbu('Lunge (Barbell)')).toBe('lunge_barbell');
    expect(prepoznajVjezbu('Lunge (Dumbbell)')).toBe('iskorak_bucice');
    expect(prepoznajVjezbu('Pull Up (Assisted)')).toBeNull();
    expect(prepoznajVjezbu('Bench Press (Smith Machine)')).toBe('bench_press_smith');
    expect(prepoznajVjezbu('Squat (Machine)')).toBeNull();
    expect(prepoznajVjezbu('Shoulder Press (Machine Plates)')).toBeNull();
    expect(prepoznajVjezbu('Leg Press (Machine)')).toBe('leg_press');
    expect(prepoznajVjezbu('Chest Press (Machine)')).toBe('sprava_prsa');
    expect(prepoznajVjezbu('Decline Bench Press (Barbell)')).toBe('decline_bench_press');
    expect(prepoznajVjezbu('Overhead Press (Barbell)')).toBe('vojnicki');
    expect(prepoznajVjezbu('Hip Thrust (Barbell)')).toBe('hip_thrust');
    expect(prepoznajVjezbu('Deadlift (Trap bar)')).toBe('trap_bar');
    expect(prepoznajVjezbu('Hammer Curl (Dumbbell)')).toBe('cekic');
  });
  it('a version of a lift lands on that version, or stays its own exercise, never on another one', () => {
    const parovi: [string, string | null][] = [
      ['Skullcrusher (Barbell)', 'skull_crusher_barbell'], ['Bicep Curl (Barbell)', 'barbell_curl'], ['EZ Bar Biceps Curl', 'ez_bar_curl'],
      ['Nordic Hamstrings Curls', 'nordic_curl'], ['Seated Palms Up Wrist Curl', 'wrist_curl_dumbbell'], ['Behind the Back Bicep Wrist Curl (Barbell)', 'behind_the_back_wrist_curl_barbell'],
      ['Rear Delt Reverse Fly (Machine)', 'reverse_pec_deck'], ['Reverse Fly (Dumbbell)', 'reverse_fly_dumbbell'], ['Bent Over Lateral Raise', 'reverse_fly_dumbbell'],
      ['Squat (Bodyweight)', 'cucanj_tt'], ['Pistol Squat', 'pistol_squat'], ['Straight Arm Lat Pulldown (Cable)', 'straight_arm_pulldown'],
      ['Pull Up (Weighted)', 'weighted_pull_up'], ['Incline Bench Press (Smith Machine)', 'smith_kosi'], ['Pull Up', 'zgibovi'], ['Squat', 'cucanj'],
      ['Bicep Curl (Machine)', null], ['Bicep Curl (Suspension)', null], ['Iso-Lateral Chest Press (Machine)', null], ['Landmine 180', null], ['Squat Row', null], ['Triceps Dip (Weighted)', null]
    ];
    parovi.push(['Calf Press on Seated Leg Press', 'leg_press_calf_raise'], ['Knee Raise Parallel Bars', 'captains_chair_knee_raise'], ['Leg Raise Parallel Bars', 'captains_chair_leg_raise']);
    expect(parovi.filter(([n, id]) => prepoznajVjezbu(n) !== id).map(([n]) => [n, prepoznajVjezbu(n)])).toEqual([]);
    // Every name of the library's own reads back as itself, also the mirrored ones ("High-to-Low", "Low-to-High").
    expect(VJEZBE.filter((v) => prepoznajVjezbu(v.naziv) !== v.id).map((v) => [v.naziv, prepoznajVjezbu(v.naziv)])).toEqual([]);
  });

  it('reads a Hevy export', () => {
    const csv = [
      '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"',
      '"Push","29 Nov 2024, 18:05","29 Nov 2024, 19:00","","Bench Press (Barbell)","","","0","warmup","40","10","","",""',
      '"Push","29 Nov 2024, 18:05","29 Nov 2024, 19:00","","Bench Press (Barbell)","","","1","normal","80","8","","",""',
      '"Push","29 Nov 2024, 18:05","29 Nov 2024, 19:00","","Plank","","","0","normal","","","","60",""'
    ].join('\n');
    const r = uveziCsv(csv)!;
    expect(r.izvor).toBe('Hevy');
    expect(r.treninzi).toHaveLength(1);
    expect(r.treninzi[0].trajanjeMin).toBe(55);
    expect(r.treninzi[0].serije[0].zagrijavanje).toBe(true);
    expect(r.treninzi[0].serije[1]).toMatchObject({ kg: 80, ponavljanja: 8 });
    expect(r.treninzi[0].serije[2].sekunde).toBe(60);
  });

  it('reads a Strong export and skips rests', () => {
    const csv = [
      'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
      '2024-11-29 18:05:00,Legs,1h 5m,Squat (Barbell),W,60,5,0,0,,,',
      '2024-11-29 18:05:00,Legs,1h 5m,Squat (Barbell),1,100,5,0,0,,,',
      '2024-11-29 18:05:00,Legs,1h 5m,Squat (Barbell),Rest Timer,0,0,0,90,,,',
      '2024-11-29 18:05:00,Legs,1h 5m,Squat (Barbell),F,105,4,0,0,,,',
      '2024-11-29 18:05:00,Legs,1h 5m,Squat (Barbell),D,80,8,0,0,,,'
    ].join('\n');
    const r = uveziCsv(csv)!;
    expect(r.izvor).toBe('Strong');
    expect(r.treninzi[0].trajanjeMin).toBe(65);
    expect(r.treninzi[0].serije.map((x) => [x.kg, x.zagrijavanje])).toEqual([[60, true], [100, false], [105, false], [80, false]]);
  });

  it('reads the newer Strong exports: the unit in the header or in every row, the length in seconds', () => {
    const novi = (jed: string, kg: string) => [
      `"Workout #";"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (${jed})";"Reps";"RPE";"Distance (meters)";"Seconds";"Notes";"Workout Notes"`,
      `"1";"2024-11-29 18:05:12";"Push";"2700";"Bench Press (Barbell)";"1";"${kg}";"5";"";"";"0";"";""`
    ].join('\n');
    // Whatever unit was picked in the app: the file says its own.
    expect(uveziCsv(novi('kg', '82,5'), 'lbs')).toMatchObject({ jedinica: 'kg', treninzi: [{ trajanjeMin: 45, serije: [{ kg: 82.5, ponavljanja: 5 }] }] });
    expect(uveziCsv(novi('lbs', '225'), 'kg')!.treninzi[0].serije[0].kg).toBeCloseTo(102.06, 1);
    const poRetku = 'Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration\n2024-11-29 18:05:12;Push;Bench Press (Barbell);1;225;lbs;5;;;;0;;;1h 15m';
    expect(uveziCsv(poRetku)).toMatchObject({ jedinica: 'lbs', treninzi: [{ trajanjeMin: 75 }] });
    expect(uveziCsv(poRetku)!.treninzi[0].serije[0].kg).toBeCloseTo(102.06, 1);
    // The older one doesn't say, so what was picked counts.
    expect(uveziCsv('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2024-11-29 18:05:00,Push,45m,Bench Press (Barbell),1,80,5')!.jedinica).toBeUndefined();
  });

  it('reads Hevy dates in the language of the phone, and counts the rows it could not', () => {
    const hevy = (mjeseci: string[]) => uveziCsv(['title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps',
      ...mjeseci.map((m) => `A,"10 ${m} 2026, 18:05","10 ${m} 2026, 19:00",Bench Press (Barbell),0,normal,80,5`)].join('\n'))!;
    const procitano = (m: string) => hevy(m.split(' ')).treninzi.map((t) => t.datum.getMonth() + 1);
    const sve = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    expect(procitano('Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec')).toEqual(sve);
    expect(procitano('ene feb mar abr may jun jul ago sept oct nov dic')).toEqual(sve);
    expect(procitano('Jan. Feb. März Apr. Mai Juni Juli Aug. Sept. Okt. Nov. Dez.')).toEqual(sve);
    expect(procitano('janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.')).toEqual(sve);
    expect(procitano('янв. февр. мар. апр. мая июн. июл. авг. сент. окт. нояб. дек.')).toEqual(sve);
    // The same three letters are October in Croatian and November in Polish.
    expect([procitano('sij lis stu'), procitano('sty lis gru')]).toEqual([[1, 10, 11], [1, 11, 12]]);
    expect(hevy(['Nov', 'Xyz', 'Xyz'])).toMatchObject({ bezDatuma: 2, treninzi: [{ trajanjeMin: 55 }] });
    expect(hevy(['Nov']).bezDatuma).toBeUndefined();
  });

  it('two names are never one exercise of your own, and an id given before stays', () => {
    const nove = ['Жим лёжа', 'Подъём на бицепс', '卧推', '🔥🔥', 'Seated Single Arm Cable Row Neutral Grip Left Side', 'Seated Single Arm Cable Row Neutral Grip Right Side', 'Istezanje leđa'].map((n) => idVlastite(n));
    expect(new Set(nove).size).toBe(nove.length);
    // The same name gives the same id on every phone, however it's typed; an ordinary one is what it always was.
    expect(idVlastite(' жим  Лёжа')).toBe(nove[0]);
    expect(['Cable wizardry', 'Tyre-Flip (Čelik)', 'Row (A)'].map((n) => idVlastite(n))).toEqual(['v_cable_wizardry', 'v_tyre_flip_celik', 'v_row_a']);
    const moja = (id: string, naziv: string): Vjezba => ({ id, naziv, kategorija: 'ostalo', tip: 'kg', oprema: 'bez', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    const postojece = [moja('v_', 'Жим лёжа'), moja('v_seated_single_arm_cable_row_neutral_grip', 'Seated Single Arm Cable Row Neutral Grip Left Side')];
    expect([idVlastite('Жим лёжа', postojece), idVlastite('Seated single arm cable row neutral grip left side', postojece)]).toEqual(postojece.map((v) => v.id));
    expect(idVlastite('Seated Single-Arm Cable Row (Neutral Grip), Left Side', postojece)).toBe(postojece[1].id);
    expect(idVlastite('Подъём на бицепс', postojece)).toBe(nove[1]);
  });

  it('the export opens in Croatian Excel and runs no formulas', () => {
    const csv = izveziCsv([{ datum: '2026-12-06 18:05', trening: '=SUM(A1)', vjezba: 'Čučanj; sa šipkom', serija: 1, kg: 62.5, ponavljanja: 8, zagrijavanje: false }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')[1]).toBe(`2026-12-06 18:05;'=SUM(A1);"Čučanj; sa šipkom";1;62,5;8;;;;`);
  });

  it('the parser handles quotes and commas in fields', () => {
    expect(parseCsv('a,"b, c","d ""e"""\n1,2,3')).toEqual([['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
  });
});

describe('format', () => {
  it('English plurals', async () => {
    const { mn } = await import('./format');
    expect([0, 1, 2, 11, 21].map((n) => mn(n, 'set'))).toEqual(['0 sets', '1 set', '2 sets', '11 sets', '21 sets']);
    expect([1, 3].map((n) => mn(n, 'week in a row', 'weeks in a row'))).toEqual(['1 week in a row', '3 weeks in a row']);
  });
  it('numbers show a decimal point, and typing accepts a comma or a point', async () => {
    const { br, parseBroj } = await import('./format');
    expect(br(62.5)).toBe('62.5');
    expect(br(61.25, 2)).toBe('61.25');
    expect(br(80)).toBe('80');
    expect(parseBroj('61,25')).toBe(61.25);
    expect(parseBroj('61.25')).toBe(61.25);
    expect(parseBroj('')).toBeUndefined();
  });
  it('dates in English', async () => {
    const { formatDatum, kratkiDatum, DANI_KRATKO } = await import('./vrijeme');
    expect(formatDatum(new Date(2026, 11, 8), true)).toBe('Tuesday, 8 December');
    expect(formatDatum(new Date(2026, 0, 1))).toBe('1 January');
    expect(kratkiDatum(new Date(2026, 8, 21))).toBe('21 Sep');
    expect(DANI_KRATKO[0]).toBe('Mon');
  });
});

describe('output', () => {
  it('duration says whole minutes that have passed, never 60', () => {
    expect(trajanje(14.7)).toBe('14 min');
    expect(trajanje(59.6)).toBe('59 min');
    expect(trajanje(119.6)).toBe('1 h 59 min');
    expect(trajanje(120)).toBe('2 h 0 min');
  });
  it('a set with and without units', () => {
    expect(opisSerije({ kg: 62.5, ponavljanja: 8 }, v('bench'))).toBe('62.5 kg × 8');
    expect(opisSerije({ kg: 62.5, ponavljanja: 8 }, v('bench'), true)).toBe('62.5 × 8');
    expect(opisSerije({ sekunde: 45 }, v('plank'))).toBe('45 s');
  });
});

describe('templates, places and joints', () => {
  const osnova = { daniTjedno: 3, trajanje: 60, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  const sve = (p: { dani: { vjezbe: { vjezbaId: string }[] }[] }) => p.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId));

  it('templates only name existing exercises', () => {
    for (const id of idsPredlozaka()) expect(mapa.has(id), id).toBe(true);
  });

  it('every split has days with exercises at every place', () => {
    for (const s of SPLITOVI) {
      for (const oprema of ['teretana', 'doma', 'bez'] as const) {
        const p = napraviPlan({ ...osnova, oprema }, [], s.id);
        expect(p.dani).toHaveLength(s.dani.length);
        for (const d of p.dani) expect(d.vjezbe.length, `${s.id} ${oprema} ${d.naziv}`).toBeGreaterThan(1);
      }
    }
  });

  it('shoulders and calves get more reps whatever the goal', () => {
    for (const cilj of ['snaga', 'misici'] as const) {
      const p = napraviPlan({ ...osnova, cilj, trajanje: 75 }, [], 'fb3');
      const odrucenje = p.dani.flatMap((d) => d.vjezbe).find((x) => x.vjezbaId === 'lateralno')!;
      expect([odrucenje.repMin, odrucenje.repMax]).toEqual([12, 20]);
    }
  });

  it('core at home moves out of the gym into a short separate workout with home equipment', () => {
    const p = napraviPlan({ ...osnova, drugoMjesto: 'doma', trupDoma: true });
    for (const d of p.dani) expect(d.vjezbe.some((x) => v(x.vjezbaId).kategorija === 'trup')).toBe(false);
    expect(p.trup?.vjezbe).toHaveLength(3);
    expect(p.trup!.vjezbe.every((x) => ['bucice', 'bez', 'kettlebell'].includes(v(x.vjezbaId).oprema))).toBe(true);
    // Without a second place, or when home is the main place, core stays in the workouts.
    expect(napraviPlan({ ...osnova, trupDoma: true }).trup).toBeUndefined();
    expect(napraviPlan({ ...osnova, oprema: 'doma', drugoMjesto: 'bez', trupDoma: true }).trup).toBeUndefined();
  });

  it('the same day at home has the same days, only home equipment, and core', () => {
    const profil = { ...osnova, drugoMjesto: 'doma' as const, trupDoma: true };
    const doma = planZaMjesto(profil, [], 'fb3', 'doma');
    expect(doma.dani.map((d) => d.naziv)).toEqual(napraviPlan(profil).dani.map((d) => d.naziv));
    expect(sve(doma).every((id) => ['bucice', 'bez', 'kettlebell'].includes(v(id).oprema))).toBe(true);
    for (const d of doma.dani) expect(d.vjezbe.some((x) => v(x.vjezbaId).kategorija === 'trup')).toBe(true);
  });

  it('joint tip: moderate, heavy, weaker leg and nothing when not needed', () => {
    expect(napomenaZaVjezbu(v('goblet_cucanj'), [])).toBeNull();
    expect(napomenaZaVjezbu(v('bench'), ['koljeno_l'])).toBeNull();
    const goblet = napomenaZaVjezbu(v('goblet_cucanj'), ['koljeno_l'])!;
    expect(goblet.naslov).toBe('Some strain on your knees');
    expect(goblet.tekst).toContain('Don\'t shift the weight onto your right leg.');
    expect(napomenaZaVjezbu(v('step_up'), ['koljeno_d'])!.tekst).toContain('Start with your right leg, then do the same reps on the left, no more.');
    // Both knees: no side to lead with.
    expect(napomenaZaVjezbu(v('step_up'), ['koljeno_l', 'koljeno_d'])!.tekst).not.toMatch(/(left|right) leg/);
    const cucanj = napomenaZaVjezbu(v('cucanj'), ['koljeno', 'ledja'])!;
    expect(cucanj.naslov).toBe('Hard on your knees and lower back');
    expect(cucanj.tekst).toContain('Something hurts?');
  });

  it('a plan with one weak knee never heavily loads either knee', () => {
    for (const s of SPLITOVI) {
      for (const problemi of [['koljeno_l'], ['koljeno_d']] as const) {
        const p = napraviPlan({ ...osnova, problemi: [...problemi] }, [], s.id);
        for (const id of sve(p)) expect(v(id).opterecuje).not.toContain('koljeno');
      }
    }
  });

  it('core at home earns the core points once a day, inside the daily max', () => {
    expect(xpZaTrup({ imaTrup: true, vecDanas: 0, trupVecDanas: false })).toEqual([{ tip: 'trup', xp: 20 }]);
    expect(xpZaTrup({ imaTrup: true, vecDanas: 0, trupVecDanas: true })).toEqual([]);
    expect(xpZaTrup({ imaTrup: false, vecDanas: 0, trupVecDanas: false })).toEqual([]);
    expect(xpZaTrup({ imaTrup: true, vecDanas: 290, trupVecDanas: false })).toEqual([{ tip: 'trup', xp: 10 }]);
  });
});

describe('assisted pull-ups', () => {
  const zgib = (treningId: number, ponavljanja: number, pomoc?: number, dan = 5): Serija =>
    ({ treningId, vjezbaId: 'zgibovi', redni: 1, ponavljanja, pomoc, zagrijavanje: false, datum: `2026-01-0${dan}T10:00:00` });
  const pv = { vjezbaId: 'zgibovi', serije: 3, repMin: 6, repMax: 10 };

  it('an assisted set is worth strict pull-ups, and without help it is just the reps', () => {
    expect(bezPomoci(8, 0, 85)).toBeCloseTo(8);
    expect(bezPomoci(8, 15, 85)).toBeCloseTo(1.29, 1);
    expect(bezPomoci(10, 40, 85)).toBeLessThan(0);
    // Less help with the same reps is always more.
    expect(bezPomoci(8, 12.5, 85)).toBeGreaterThan(bezPomoci(8, 15, 85));
  });

  it('less help is a record, and rank only comes once it is worth at least a little without help', () => {
    const r = rekordiUTreningu(2, [zgib(1, 8, 15, 1), zgib(2, 8, 12.5)], mapa, 85);
    expect(r.map((x) => x.vjezbaId)).toEqual(['zgibovi']);
    const profil = { spol: 'm' as const, godinaRodjenja: 1995 };
    const sada = new Date('2026-01-10T12:00:00');
    expect(rangoviKategorija([zgib(1, 8, 15)], mapa, profil, 85, sada).vuca).toBeDefined();
    expect(rangoviKategorija([zgib(1, 10, 40)], mapa, profil, 85, sada).vuca).toBeUndefined();
    // Without bodyweight an assisted set can't be compared, so it counts for nothing.
    expect(rangoviKategorija([zgib(1, 8, 15)], mapa, profil, null, sada).vuca).toBeUndefined();
  });

  it('suggestion: help drops when all sets reach the top, then no help', () => {
    const tri = (pomoc: number, ponavljanja: number) => [1, 2, 3].map(() => ({ ponavljanja, pomoc }));
    expect(prijedlog(v('zgibovi'), pv, tri(15, 10))).toMatchObject({ pomoc: 12.5, ponavljanja: 6 });
    expect(prijedlog(v('zgibovi'), pv, tri(15, 8))).toMatchObject({ pomoc: 15, ponavljanja: 9 });
    const bez = prijedlog(v('zgibovi'), pv, tri(2.5, 10));
    expect(bez.pomoc).toBeUndefined();
    expect(bez.poruka).toContain('without assistance');
    expect(prijedlog(v('zgibovi'), pv, []).poruka).toContain('the band or machine takes off');
  });

  it('an assisted set is written as one', () => {
    expect(opisSerije({ ponavljanja: 8, pomoc: 12.5 }, v('zgibovi'))).toBe('8 reps, assist 12.5 kg');
    expect(opisSerije({ ponavljanja: 8, pomoc: 12.5 }, v('zgibovi'), true)).toBe('8 (assist 12.5)');
    expect(opisSerije({ ponavljanja: 8 }, v('zgibovi'), true)).toBe('8');
  });
});

describe('supersets in templates and swaps by muscle', () => {
  const osnova = { daniTjedno: 5, trajanje: 75, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  it('Push has three biceps exercises, two in supersets, and a superset counts as one exercise', () => {
    const push = napraviPlan(osnova, [], 'pplul5').dani[0].vjezbe;
    const ids = push.map((x) => x.vjezbaId);
    expect(ids).toEqual(expect.arrayContaining(['pregib_sprava', 'biceps_kosa', 'cekic']));
    expect(push.find((x) => x.vjezbaId === 'pregib_sprava')?.uz).toBe(true);
    expect(push[ids.indexOf('pregib_sprava') - 1].vjezbaId).toBe('letenje_sprava');
    // 75 min is 6 blocks; two supersets make that 8 exercises.
    expect(push.length).toBe(8);
    expect(push[0].uz).toBeFalsy();
  });
  it('a superset never links across an exercise missing for that equipment', () => {
    for (const oprema of ['doma', 'bez'] as const) {
      for (const d of napraviPlan({ ...osnova, oprema }, [], 'pplul5').dani) expect(d.vjezbe[0]?.uz).toBeFalsy();
    }
  });
  it('a swap offers the same muscle: biceps for biceps, not triceps', () => {
    const z = zamjene('biceps', { oprema: 'teretana', problemi: [], iskljucene: [], vlastite: [] }, ['biceps']);
    expect(z.length).toBeGreaterThan(0);
    expect(z.every((x) => x.misic === 'biceps')).toBe(true);
  });
});

describe('supersets never pair the same muscle', () => {
  it('in any split, equipment, length or with joints', () => {
    for (const s of SPLITOVI) {
      for (const oprema of ['teretana', 'doma', 'bez'] as const) {
        for (const trajanje of [30, 75]) {
          for (const problemi of [[], ['koljeno', 'rame', 'lakat']] as const) {
            const plan = napraviPlan({ daniTjedno: s.dani.length, trajanje, cilj: 'misici', oprema, problemi: [...problemi], iskljuceneVjezbe: [] }, [], s.id);
            for (const d of plan.dani) {
              d.vjezbe.forEach((x, i) => {
                if (x.uz) expect(v(x.vjezbaId).misic, `${s.id} ${oprema} ${d.naziv}: ${d.vjezbe[i - 1].vjezbaId} + ${x.vjezbaId}`).not.toBe(v(d.vjezbe[i - 1].vjezbaId).misic);
              });
            }
          }
        }
      }
    }
  });
});

describe('Smith machine bar', () => {
  it('Smith lifts use the Smith bar, 10 kg until it is set, barbell lifts the barbell, machines none', async () => {
    const { sipkaZa, ploceZaKilazu } = await import('./ploce');
    const smith = { id: 'bench_press_smith', naziv: 'Bench Press (Smith Machine)', oprema: 'sprava', tip: 'kg' };
    const vlastita = { id: 'v_1', naziv: 'Smith squat narrow', oprema: 'sprava', tip: 'kg' };
    expect(sipkaZa(smith, { sipka: 20 })).toBe(10);
    expect(sipkaZa(smith, { smithSipka: 8 })).toBe(8);
    expect(sipkaZa(vlastita, { smithSipka: 13 })).toBe(13);
    expect(sipkaZa({ id: 'bench', naziv: 'Bench Press (Barbell)', oprema: 'sipka', tip: 'kg' }, { smithSipka: 8 })).toBe(20);
    expect(sipkaZa({ id: 'leg_press', naziv: 'Leg Press', oprema: 'sprava', tip: 'kg' }, { smithSipka: 8 })).toBeNull();
    // The EZ bar is 10 kg until set, and a workout's own bars win over the ones in Settings.
    const ez = { id: 'ez_bar_curl', naziv: 'Biceps Curl (EZ Bar)', oprema: 'sipka', tip: 'kg' };
    const bench = { id: 'bench', naziv: 'Bench Press (Barbell)', oprema: 'sipka', tip: 'kg' };
    expect(sipkaZa(ez, { sipka: 15, smithSipka: 8 })).toBe(10);
    expect(sipkaZa(ez, { ezSipka: 9 })).toBe(9);
    expect(sipkaZa(ez, { ezSipka: 9 }, { ezSipka: 12, sipka: 15 })).toBe(12);
    expect(sipkaZa(smith, { smithSipka: 20 }, { smithSipka: 8 })).toBe(8);
    expect(sipkaZa(bench, {}, { smithSipka: 8, ezSipka: 9 })).toBe(20);
    expect(sipkaZa(bench, { sipka: 20 }, { sipka: 15 })).toBe(15);
    // Every exercise in the list named after it, and none by accident ("squeeze", "breeze").
    const { VJEZBE } = await import('../data/vjezbe');
    const { vrstaSipke } = await import('./ploce');
    expect(VJEZBE.filter((v) => vrstaSipke(v) === 'ez').map((v) => v.id).sort()).toEqual(VJEZBE.filter((v) => v.naziv.includes('(EZ Bar)')).map((v) => v.id).sort());
    // 48 kg on an 8 kg Smith bar: 20 per side.
    expect(ploceZaKilazu(48, 8).poStrani).toEqual([20]);
  });
});
