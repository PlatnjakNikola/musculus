import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija, Vjezba } from '../types';
import { bezPomoci, kolikoFali, rangoviKategorija, rekordiUTreningu, ukupniRang } from './analiza';
import { izveziCsv, parseCsv, prepoznajVjezbu, uveziCsv } from './csv';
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

describe('1RM i rang', () => {
  it('procjenjuje 1RM po Epleyju i odbacuje serije iznad 10 ponavljanja', () => {
    expect(procjena1RM(80, 6)).toBeCloseTo(96);
    expect(procjena1RM(100, 1)).toBe(100);
    expect(procjena1RM(60, 11)).toBeNull();
    expect(procjena1RM(0, 5)).toBeNull();
  });

  it('bench 1,2x kilaže je Gold III', () => {
    const b = bodovi(1.2, PRAGOVI.m.bench);
    expect(b).toBeCloseTo(8.4);
    expect(rangIzBodova(b).naziv).toBe('Gold III');
  });

  it('pragovi su točno početak ranga', () => {
    expect(rangIzBodova(bodovi(1.25, PRAGOVI.m.bench)).naziv).toBe('Platinum I');
    expect(rangIzBodova(bodovi(2.0, PRAGOVI.m.bench)).naziv).toBe('Champion I');
    expect(rangIzBodova(0).naziv).toBe('Bronze I');
    expect(rangIzBodova(99).naziv).toBe('Champion III');
  });

  it('vrijednostZaBodove je inverz od bodovi', () => {
    for (const b of [1.5, 3, 7.7, 12, 18.2]) {
      expect(bodovi(vrijednostZaBodove(b, PRAGOVI.m.squat), PRAGOVI.m.squat)).toBeCloseTo(b);
    }
  });

  it('DOTS za 500 kg pri 80 kg je oko 345', () => {
    expect(dots(500, 80, 'm')).toBeGreaterThan(343);
    expect(dots(500, 80, 'm')).toBeLessThan(347);
  });
});

describe('rang po kategorijama', () => {
  const profil = { spol: 'm' as const, godinaRodjenja: new Date().getFullYear() - 30 };
  const danas = new Date().toISOString();
  const serije: Serija[] = [
    { treningId: 1, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 6, zagrijavanje: false, datum: danas },
    { treningId: 1, vjezbaId: 'bench', redni: 0, kg: 120, ponavljanja: 5, zagrijavanje: true, datum: danas },
    { treningId: 1, vjezbaId: 'plank', redni: 1, sekunde: 45, zagrijavanje: false, datum: danas },
    { treningId: 1, vjezbaId: 'biceps', redni: 1, kg: 20, ponavljanja: 10, zagrijavanje: false, datum: danas }
  ];

  it('zagrijavajuće serije i vježbe bez standarda ne ulaze u rang', () => {
    const r = rangoviKategorija(serije, mapa, profil, 80);
    expect(r.potisak?.info.naziv).toBe('Gold III');
    expect(r.trup?.info.rang).toBe('silver');
    expect(Object.keys(r).sort()).toEqual(['potisak', 'trup']);
  });

  it('ukupni rang traži rezultat u barem tri skupine', () => {
    const dvije = rangoviKategorija(serije, mapa, profil, 80);
    expect(ukupniRang(dvije)).toBeNull();
    const tri = rangoviKategorija([...serije, { treningId: 1, vjezbaId: 'cucanj', redni: 1, kg: 100, ponavljanja: 5, zagrijavanje: false, datum: danas }], mapa, profil, 80);
    expect(ukupniRang(tri)).not.toBeNull();
  });

  it('bez kilaže nema ranga za relativne vježbe', () => {
    const r = rangoviKategorija(serije, mapa, profil, null);
    expect(r.potisak).toBeUndefined();
    expect(r.trup).toBeDefined();
  });

  it('cilj iz "koliko fali" je uvijek dovoljan', () => {
    const bench = [{ treningId: 1, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 6, zagrijavanje: false, datum: danas }];
    const rk = rangoviKategorija(bench, mapa, profil, 80).potisak!;
    const pet = Number(/na primjer ([\d,]+) kg × 5/.exec(kolikoFali(rk, v('bench'), profil, 80)!.tekst)![1].replace(',', '.'));
    const novi = rangoviKategorija([{ ...bench[0], kg: pet, ponavljanja: 5 }], mapa, profil, 80).potisak!;
    expect(Math.floor(novi.info.bodovi)).toBe(Math.floor(rk.info.bodovi) + 1);
  });
  it('koliko fali daje kilažu za sljedeći stupanj', () => {
    const r = rangoviKategorija(serije, mapa, profil, 80);
    const f = kolikoFali(r.potisak!, v('bench'), profil, 80);
    expect(f?.cilj).toBe('Platinum I');
    expect(f?.tekst).toContain('1RM 100 kg');
  });

  it('rekord je samo kad je prethodni rezultat nadmašen', () => {
    const stare: Serija[] = [{ treningId: 1, vjezbaId: 'bench', redni: 1, kg: 75, ponavljanja: 6, zagrijavanje: false, datum: '2026-01-01T10:00:00' }];
    const nove: Serija[] = [
      { treningId: 2, vjezbaId: 'bench', redni: 1, kg: 77.5, ponavljanja: 6, zagrijavanje: false, datum: '2026-01-05T10:00:00' },
      { treningId: 2, vjezbaId: 'cucanj', redni: 1, kg: 100, ponavljanja: 5, zagrijavanje: false, datum: '2026-01-05T10:10:00' }
    ];
    const r = rekordiUTreningu(2, [...stare, ...nove], mapa);
    expect(r.map((x) => x.vjezbaId)).toEqual(['bench']);
  });
});

describe('kondicija', () => {
  it('5 km za 22:31 s 25 godina je Platinum I', () => {
    expect(rangIzBodova(bodoviTesta('5km', 1351, 'm', 25)).naziv).toBe('Platinum I');
  });
  it('sporije je niži rang, brže viši', () => {
    expect(bodoviTesta('5km', 1600, 'm', 25)).toBeLessThan(bodoviTesta('5km', 1351, 'm', 25));
    expect(bodoviTesta('milja', 300, 'm', 25)).toBeGreaterThan(15);
  });
  it('vrijeme se čita i ispisuje', () => {
    expect(parseVrijeme('25:40')).toBe(1540);
    expect(parseVrijeme('1:02:10')).toBe(3730);
    expect(parseVrijeme('25')).toBe(1500);
    expect(formatVrijeme(1540)).toBe('25:40');
  });
  it('krivo napisano vrijeme se ne prihvaća', () => {
    for (const t of ['', '5:7', '25:60', '1:60:00', 'abc', '2540']) expect(parseVrijeme(t)).toBeNull();
  });
  it('nemoguć rezultat testa javlja grešku', () => {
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
  const osnova = { izPlana: true, trajanjeMin: 50, zagrijavanjeIZglobovi: true, imaTrup: true, brojRekorda: 4, vecDanas: 0, ispunjavaTjedniCilj: false };
  it('boduje trud, rekorde najviše tri', () => {
    expect(zbroj(xpZaTrening(osnova))).toBe(100 + 20 + 20 + 150);
  });
  it('poštuje dnevni maksimum, ali tjedni bonus ide preko', () => {
    expect(zbroj(xpZaTrening({ ...osnova, vecDanas: 250 }))).toBe(50);
    expect(zbroj(xpZaTrening({ ...osnova, vecDanas: 300, ispunjavaTjedniCilj: true }))).toBe(150);
  });
  it('trening kraći od 15 minuta ne donosi bodove', () => {
    expect(xpZaTrening({ ...osnova, trajanjeMin: 10 })).toEqual([]);
  });
});

describe('niz i staž', () => {
  const sada = new Date(2026, 11, 3); // srijeda
  it('džoker premošćuje jedan prazan tjedan', () => {
    const d = [new Date(2026, 11, 1), new Date(2026, 10, 25), new Date(2026, 10, 11)];
    expect(nizTjedana(d, sada)).toEqual({ tjedana: 3, jokeriIskoristeni: 1 });
  });
  it('tekući tjedan bez treninga ne prekida niz', () => {
    expect(nizTjedana([new Date(2026, 10, 25), new Date(2026, 10, 18)], sada).tjedana).toBe(2);
  });
  it('dva prazna tjedna prekidaju niz', () => {
    expect(nizTjedana([new Date(2026, 10, 11)], sada).tjedana).toBe(0);
  });
  it('staž broji aktivne tjedne i prijašnje mjesece', () => {
    expect(stazMjeseci([new Date(2026, 10, 25), new Date(2026, 10, 26)], 6)).toBeCloseTo(6 + 1 / 4.345);
  });
});

describe('progresija', () => {
  const pv = { vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 12 };
  it('sve serije do vrha: +2,5 kg', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 12 }, { kg: 75, ponavljanja: 12 }, { kg: 75, ponavljanja: 12 }]);
    expect(p).toMatchObject({ kg: 77.5, ponavljanja: 8 });
  });
  it('inače ista kilaža i jedno ponavljanje više', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 10 }, { kg: 75, ponavljanja: 9 }, { kg: 75, ponavljanja: 8 }]);
    expect(p).toMatchObject({ kg: 75, ponavljanja: 11 });
  });
  it('dvije lake serije podižu kilažu i prije vrha', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 9, ocjena: 'lako' }, { kg: 75, ponavljanja: 9, ocjena: 'lako' }, { kg: 75, ponavljanja: 8 }]);
    expect(p.kg).toBe(77.5);
  });
  it('teško i premalo ponavljanja: ista kilaža', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 80, ponavljanja: 6, ocjena: 'tesko' }]);
    expect(p).toMatchObject({ kg: 80, ponavljanja: 8 });
  });
  it('manje serija od plana ne podiže kilažu', () => {
    expect(prijedlog(v('bench'), pv, [{ kg: 75, ponavljanja: 12 }]).kg).toBe(75);
  });
  it('lake lakše serije ne podižu kilažu ako je glavna bila teška', () => {
    const p = prijedlog(v('bench'), pv, [{ kg: 80, ponavljanja: 8, ocjena: 'tesko' }, { kg: 60, ponavljanja: 12, ocjena: 'lako' }, { kg: 60, ponavljanja: 12, ocjena: 'lako' }]);
    expect(p.kg).toBe(80);
  });
  it('noge idu po 5 kg, bučice po 2 kg', () => {
    const top = [{ kg: 100, ponavljanja: 12 }, { kg: 100, ponavljanja: 12 }, { kg: 100, ponavljanja: 12 }];
    expect(prijedlog(v('cucanj'), { ...pv, vjezbaId: 'cucanj' }, top).kg).toBe(105);
    expect(prijedlog(v('bucice_ravna'), { ...pv, vjezbaId: 'bucice_ravna' }, top).kg).toBe(102);
  });
});

describe('plan', () => {
  const osnova = { daniTjedno: 3, trajanje: 45, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  it('slaže 3 dana cijelog tijela s postojećim vježbama', () => {
    const p = napraviPlan(osnova);
    expect(p.splitId).toBe('fb3');
    expect(p.dani).toHaveLength(3);
    for (const d of p.dani) {
      for (const pv of d.vjezbe) expect(mapa.has(pv.vjezbaId)).toBe(true);
      expect(d.vjezbe.filter((x) => v(x.vjezbaId).kategorija === 'trup').length).toBeGreaterThan(0);
    }
    // The full body start is Nikola's own first plan: goblet squat, dumbbell press, one-arm row.
    expect(p.dani[0].vjezbe.slice(0, 3).map((x) => x.vjezbaId)).toEqual(['goblet_cucanj', 'bucice_ravna', 'veslanje_bucica']);
  });
  it('slaba koljena biraju čučanj na klupu umjesto običnog, i lijevo koljeno vrijedi kao koljeno', () => {
    for (const problemi of [['koljeno'], ['koljeno_l']] as const) {
      const p = napraviPlan({ ...osnova, daniTjedno: 4, problemi: [...problemi] });
      expect(p.dani[3].vjezbe[0].vjezbaId).toBe('cucanj_klupa');
    }
    expect(napraviPlan({ ...osnova, daniTjedno: 4 }).dani[3].vjezbe[0].vjezbaId).toBe('cucanj');
  });
  it('isključena vježba se nikad ne pojavi', () => {
    const p = napraviPlan({ ...osnova, iskljuceneVjezbe: ['cucanj', 'cucanj_klupa'] });
    expect(p.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId))).not.toContain('cucanj');
  });
  it('doma i bez opreme koriste samo dostupne vježbe', () => {
    const doma = napraviPlan({ ...osnova, oprema: 'doma' });
    expect(doma.dani.flatMap((d) => d.vjezbe).every((x) => ['bucice', 'bez', 'kettlebell'].includes(v(x.vjezbaId).oprema))).toBe(true);
    const bez = napraviPlan({ ...osnova, oprema: 'bez' });
    expect(bez.dani.flatMap((d) => d.vjezbe).every((x) => v(x.vjezbaId).oprema === 'bez')).toBe(true);
  });
  it('zamjena iz profila ide u plan, a kad ne odgovara opremi vraća se izvorna', () => {
    const ima = (p: ReturnType<typeof napraviPlan>, id: string) => p.dani.some((d) => d.vjezbe.some((x) => x.vjezbaId === id));
    const plan = napraviPlan({ ...osnova, zamjene: { bench: 'bucice_ravna' } });
    expect(ima(plan, 'bench')).toBe(false);
    expect(ima(plan, 'bucice_ravna')).toBe(true);
    const doma = napraviPlan({ ...osnova, oprema: 'bez', zamjene: { sklekovi: 'bench' } });
    expect(ima(doma, 'bench')).toBe(false);
    expect(ima(doma, 'sklekovi')).toBe(true);
  });
  it('slabo koljeno nikad ne dobije vježbu koja opterećuje koljeno, ni uz isključenja', () => {
    for (const oprema of ['teretana', 'doma', 'bez'] as const) {
      for (const dani of [2, 3, 4, 5, 6]) {
        const p = napraviPlan({ ...osnova, oprema, daniTjedno: dani, trajanje: 75, problemi: ['koljeno'], iskljuceneVjezbe: ['cucanj_klupa', 'goblet_cucanj', 'cucanj_tt'] });
        for (const x of p.dani.flatMap((d) => d.vjezbe)) expect(v(x.vjezbaId).opterecuje).not.toContain('koljeno');
      }
    }
  });
  it('vježbe koje nose rang imaju najviše 10 ponavljanja', () => {
    for (const cilj of ['snaga', 'misici', 'mrsavljenje', 'zdravlje'] as const) {
      const p = napraviPlan({ ...osnova, cilj, trajanje: 75 });
      for (const x of p.dani.flatMap((d) => d.vjezbe)) {
        if (v(x.vjezbaId).standard && v(x.vjezbaId).tip === 'kg') expect(x.repMax).toBeLessThanOrEqual(10);
      }
    }
  });
  it('zamjena poštuje i zglobove iz profila', () => {
    const k = { oprema: 'teretana' as const, problemi: ['koljeno' as const], iskljucene: [], vlastite: [] };
    for (const x of zamjene('cucanj_klupa', k, ['cucanj_klupa'], 'ledja')) {
      expect(x.opterecuje).not.toContain('koljeno');
      expect(x.opterecuje).not.toContain('ledja');
    }
  });
  it('6 dana daje push, pull, noge dvaput', () => {
    expect(napraviPlan({ ...osnova, daniTjedno: 6 }).dani.map((d) => d.naziv)).toEqual(['Push', 'Pull', 'Noge', 'Push B', 'Pull B', 'Noge B']);
  });
  it('zamjena za bolno koljeno ne opterećuje koljeno', () => {
    const z = zamjene('cucanj', { oprema: 'teretana', problemi: [], iskljucene: [], vlastite: [] }, ['cucanj'], 'koljeno');
    expect(z.length).toBeGreaterThan(0);
    expect(z.every((x) => !x.opterecuje.includes('koljeno') && x.kategorija === 'noge')).toBe(true);
  });
});

describe('tijelo i trofej', () => {
  it('Navy procjena masti za 180 cm, struk 88, vrat 38', () => {
    expect(mastNavy('m', 180, 88, 38)).toBeCloseTo(18.4, 0);
  });
  it('Navy ne vraća besmislen postotak za krivo upisane mjere', () => {
    expect(mastNavy('m', 180, 41, 40)).toBeNull();
    expect(mastNavy('m', 180, 38, 40)).toBeNull();
  });
  it('prosjek kilaže gleda zadnjih 7 dana', () => {
    const m = [
      { datum: '2026-11-01T08:00:00', kg: 90 },
      { datum: '2026-11-20T08:00:00', kg: 82 },
      { datum: '2026-11-22T08:00:00', kg: 83 }
    ];
    expect(prosjekKilaze(m)).toBeCloseTo(82.5);
  });
  it('trofej prati godinu u kojoj si', () => {
    expect([0, 11, 12, 23, 24, 60].map(godinaTrofeja)).toEqual([1, 1, 2, 2, 3, 3]);
  });
  it('brutalno u svemu nakon prve godine su tri zvjezdice', () => {
    const t = trofej(1, { bench: 100, squat: 140, deadlift: 170, ohp: 65, pullups: 12 }, 80, 'm');
    expect(t.zvjezdice).toBe(3);
  });
  it('solidno u svih pet su dvije zvjezdice', () => {
    const t = trofej(1, { bench: 75, squat: 95, deadlift: 125, ohp: 50, pullups: 6 }, 80, 'm');
    expect(t.zvjezdice).toBe(2);
  });
});

describe('uvoz CSV-a', () => {
  it('prepoznaje nazive vježbi iz Hevyja i Stronga', () => {
    expect(prepoznajVjezbu('Bench Press (Barbell)')).toBe('bench');
    expect(prepoznajVjezbu('Incline Bench Press (Dumbbell)')).toBe('bucice_kosa');
    expect(prepoznajVjezbu('Squat (Barbell)')).toBe('cucanj');
    expect(prepoznajVjezbu('Romanian Deadlift (Barbell)')).toBe('rumunjsko');
    expect(prepoznajVjezbu('Pull Up')).toBe('zgibovi');
    expect(prepoznajVjezbu('Seated Cable Row - V Grip (Cable)')).toBe('veslanje_kabel');
    expect(prepoznajVjezbu('Bulgarian Split Squat')).toBe('iskorak_bucice');
    expect(prepoznajVjezbu('Something Weird')).toBeNull();
    expect(prepoznajVjezbu('Incline Dumbbell Curl')).toBe('biceps');
    expect(prepoznajVjezbu('Lunge (Barbell)')).toBeNull();
    expect(prepoznajVjezbu('Lunge (Dumbbell)')).toBe('iskorak_bucice');
    expect(prepoznajVjezbu('Pull Up (Assisted)')).toBeNull();
    expect(prepoznajVjezbu('Bench Press (Smith Machine)')).toBeNull();
    expect(prepoznajVjezbu('Squat (Machine)')).toBeNull();
    expect(prepoznajVjezbu('Shoulder Press (Machine Plates)')).toBeNull();
    expect(prepoznajVjezbu('Leg Press (Machine)')).toBe('leg_press');
    expect(prepoznajVjezbu('Chest Press (Machine)')).toBe('sprava_prsa');
    expect(prepoznajVjezbu('Decline Bench Press (Barbell)')).toBeNull();
    expect(prepoznajVjezbu('Overhead Press (Barbell)')).toBe('vojnicki');
    expect(prepoznajVjezbu('Hip Thrust (Barbell)')).toBe('hip_thrust');
    expect(prepoznajVjezbu('Deadlift (Trap bar)')).toBe('trap_bar');
    expect(prepoznajVjezbu('Hammer Curl (Dumbbell)')).toBe('cekic');
  });

  it('čita Hevy izvoz', () => {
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

  it('čita Strong izvoz i preskače odmore', () => {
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

  it('izvoz se otvara u hrvatskom Excelu i ne pokreće formule', () => {
    const csv = izveziCsv([{ datum: '2026-12-06 18:05', trening: '=SUM(A1)', vjezba: 'Čučanj; sa šipkom', serija: 1, kg: 62.5, ponavljanja: 8, zagrijavanje: false }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')[1]).toBe(`2026-12-06 18:05;'=SUM(A1);"Čučanj; sa šipkom";1;62,5;8;;;`);
  });

  it('parser podnosi navodnike i zareze u poljima', () => {
    expect(parseCsv('a,"b, c","d ""e"""\n1,2,3')).toEqual([['a', 'b, c', 'd "e"'], ['1', '2', '3']]);
  });
});

describe('format', () => {
  it('Croatian plurals', async () => {
    const { mn } = await import('./format');
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25].map((n) => mn(n, 'serija', 'serije', 'serija'))).toEqual(
      ['1 serija', '2 serije', '4 serije', '5 serija', '11 serija', '12 serija', '21 serija', '22 serije', '25 serija']);
    expect(mn(11, 'trening', 'treninga', 'treninga')).toBe('11 treninga');
  });
});

describe('ispis', () => {
  it('trajanje nikad ne piše 60 minuta', () => {
    expect(trajanje(45.4)).toBe('45 min');
    expect(trajanje(59.6)).toBe('1 h 0 min');
    expect(trajanje(119.6)).toBe('2 h 0 min');
  });
  it('serija s jedinicama i bez njih', () => {
    expect(opisSerije({ kg: 62.5, ponavljanja: 8 }, v('bench'))).toBe('62,5 kg × 8');
    expect(opisSerije({ kg: 62.5, ponavljanja: 8 }, v('bench'), true)).toBe('62,5 × 8');
    expect(opisSerije({ sekunde: 45 }, v('plank'))).toBe('45 s');
  });
});

describe('predlošci, mjesta i zglobovi', () => {
  const osnova = { daniTjedno: 3, trajanje: 60, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  const sve = (p: { dani: { vjezbe: { vjezbaId: string }[] }[] }) => p.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId));

  it('predlošci spominju samo postojeće vježbe', () => {
    for (const id of idsPredlozaka()) expect(mapa.has(id), id).toBe(true);
  });

  it('svaki raspor ima dane s vježbama na svakom mjestu', () => {
    for (const s of SPLITOVI) {
      for (const oprema of ['teretana', 'doma', 'bez'] as const) {
        const p = napraviPlan({ ...osnova, oprema }, [], s.id);
        expect(p.dani).toHaveLength(s.dani.length);
        for (const d of p.dani) expect(d.vjezbe.length, `${s.id} ${oprema} ${d.naziv}`).toBeGreaterThan(1);
      }
    }
  });

  it('ramena i listovi imaju više ponavljanja bez obzira na cilj', () => {
    for (const cilj of ['snaga', 'misici'] as const) {
      const p = napraviPlan({ ...osnova, cilj, trajanje: 75 }, [], 'fb3');
      const odrucenje = p.dani.flatMap((d) => d.vjezbe).find((x) => x.vjezbaId === 'lateralno')!;
      expect([odrucenje.repMin, odrucenje.repMax]).toEqual([12, 20]);
    }
  });

  it('trup doma izlazi iz teretane u zasebni kratki trening s kućnom opremom', () => {
    const p = napraviPlan({ ...osnova, drugoMjesto: 'doma', trupDoma: true });
    for (const d of p.dani) expect(d.vjezbe.some((x) => v(x.vjezbaId).kategorija === 'trup')).toBe(false);
    expect(p.trup?.vjezbe).toHaveLength(3);
    expect(p.trup!.vjezbe.every((x) => ['bucice', 'bez', 'kettlebell'].includes(v(x.vjezbaId).oprema))).toBe(true);
    // Without a second place, or when home is the main place, core stays in the workouts.
    expect(napraviPlan({ ...osnova, trupDoma: true }).trup).toBeUndefined();
    expect(napraviPlan({ ...osnova, oprema: 'doma', drugoMjesto: 'bez', trupDoma: true }).trup).toBeUndefined();
  });

  it('isti dan doma ima iste dane, samo kućnu opremu, i trup', () => {
    const profil = { ...osnova, drugoMjesto: 'doma' as const, trupDoma: true };
    const doma = planZaMjesto(profil, [], 'fb3', 'doma');
    expect(doma.dani.map((d) => d.naziv)).toEqual(napraviPlan(profil).dani.map((d) => d.naziv));
    expect(sve(doma).every((id) => ['bucice', 'bez', 'kettlebell'].includes(v(id).oprema))).toBe(true);
    for (const d of doma.dani) expect(d.vjezbe.some((x) => v(x.vjezbaId).kategorija === 'trup')).toBe(true);
  });

  it('savjet za zglob: umjereno, jako, slabija noga i ništa kad ne treba', () => {
    expect(napomenaZaVjezbu(v('goblet_cucanj'), [])).toBeNull();
    expect(napomenaZaVjezbu(v('bench'), ['koljeno_l'])).toBeNull();
    const goblet = napomenaZaVjezbu(v('goblet_cucanj'), ['koljeno_l'])!;
    expect(goblet.naslov).toBe('Malo opterećuje koljena');
    expect(goblet.tekst).toContain('ne prebacuješ na desnu nogu');
    expect(napomenaZaVjezbu(v('step_up'), ['koljeno_d'])!.tekst).toContain('Kreni desnom nogom');
    // Both knees: no side to lead with.
    expect(napomenaZaVjezbu(v('step_up'), ['koljeno_l', 'koljeno_d'])!.tekst).not.toContain('nogom');
    const cucanj = napomenaZaVjezbu(v('cucanj'), ['koljeno', 'ledja'])!;
    expect(cucanj.naslov).toBe('Jače opterećuje koljena i donja leđa');
    expect(cucanj.tekst).toContain('Nešto boli?');
  });

  it('plan sa slabim koljenom ne daje jako opterećenje ni za jedno koljeno', () => {
    for (const s of SPLITOVI) {
      for (const problemi of [['koljeno_l'], ['koljeno_d']] as const) {
        const p = napraviPlan({ ...osnova, problemi: [...problemi] }, [], s.id);
        for (const id of sve(p)) expect(v(id).opterecuje).not.toContain('koljeno');
      }
    }
  });

  it('trup doma daje bodove za trup jednom dnevno, unutar dnevnog maksimuma', () => {
    expect(xpZaTrup({ imaTrup: true, vecDanas: 0, trupVecDanas: false })).toEqual([{ tip: 'trup', xp: 20 }]);
    expect(xpZaTrup({ imaTrup: true, vecDanas: 0, trupVecDanas: true })).toEqual([]);
    expect(xpZaTrup({ imaTrup: false, vecDanas: 0, trupVecDanas: false })).toEqual([]);
    expect(xpZaTrup({ imaTrup: true, vecDanas: 290, trupVecDanas: false })).toEqual([{ tip: 'trup', xp: 10 }]);
  });
});

describe('zgibovi s pomoći', () => {
  const zgib = (treningId: number, ponavljanja: number, pomoc?: number, dan = 5): Serija =>
    ({ treningId, vjezbaId: 'zgibovi', redni: 1, ponavljanja, pomoc, zagrijavanje: false, datum: `2026-01-0${dan}T10:00:00` });
  const pv = { vjezbaId: 'zgibovi', serije: 3, repMin: 6, repMax: 10 };

  it('serija s pomoći vrijedi kao zgibovi bez pomoći, a bez pomoći su to samo ponavljanja', () => {
    expect(bezPomoci(8, 0, 85)).toBeCloseTo(8);
    expect(bezPomoci(8, 15, 85)).toBeCloseTo(1.29, 1);
    expect(bezPomoci(10, 40, 85)).toBeLessThan(0);
    // Less help with the same reps is always more.
    expect(bezPomoci(8, 12.5, 85)).toBeGreaterThan(bezPomoci(8, 15, 85));
  });

  it('manja pomoć je rekord, a rang dolazi tek kad vrijedi bar malo bez pomoći', () => {
    const r = rekordiUTreningu(2, [zgib(1, 8, 15, 1), zgib(2, 8, 12.5)], mapa, 85);
    expect(r.map((x) => x.vjezbaId)).toEqual(['zgibovi']);
    const profil = { spol: 'm' as const, godinaRodjenja: 1995 };
    const sada = new Date('2026-01-10T12:00:00');
    expect(rangoviKategorija([zgib(1, 8, 15)], mapa, profil, 85, sada).vuca).toBeDefined();
    expect(rangoviKategorija([zgib(1, 10, 40)], mapa, profil, 85, sada).vuca).toBeUndefined();
    // Without bodyweight an assisted set can't be compared, so it counts for nothing.
    expect(rangoviKategorija([zgib(1, 8, 15)], mapa, profil, null, sada).vuca).toBeUndefined();
  });

  it('prijedlog: pomoć pada kad su sve serije do vrha, pa bez pomoći', () => {
    const tri = (pomoc: number, ponavljanja: number) => [1, 2, 3].map(() => ({ ponavljanja, pomoc }));
    expect(prijedlog(v('zgibovi'), pv, tri(15, 10))).toMatchObject({ pomoc: 12.5, ponavljanja: 6 });
    expect(prijedlog(v('zgibovi'), pv, tri(15, 8))).toMatchObject({ pomoc: 15, ponavljanja: 9 });
    const bez = prijedlog(v('zgibovi'), pv, tri(2.5, 10));
    expect(bez.pomoc).toBeUndefined();
    expect(bez.poruka).toContain('bez pomoći');
    expect(prijedlog(v('zgibovi'), pv, []).poruka).toContain('pomaže guma ili sprava');
  });

  it('serija s pomoći se tako i piše', () => {
    expect(opisSerije({ ponavljanja: 8, pomoc: 12.5 }, v('zgibovi'))).toBe('8 pon., pomoć 12,5 kg');
    expect(opisSerije({ ponavljanja: 8, pomoc: 12.5 }, v('zgibovi'), true)).toBe('8 (pomoć 12,5)');
    expect(opisSerije({ ponavljanja: 8 }, v('zgibovi'), true)).toBe('8');
  });
});

describe('superserije u predlošcima i zamjene po mišiću', () => {
  const osnova = { daniTjedno: 5, trajanje: 75, cilj: 'misici' as const, oprema: 'teretana' as const, problemi: [], iskljuceneVjezbe: [] };
  it('Push ima tri vježbe za biceps, dvije u superseriji, a superserija se broji kao jedna vježba', () => {
    const push = napraviPlan(osnova, [], 'pplul5').dani[0].vjezbe;
    const ids = push.map((x) => x.vjezbaId);
    expect(ids).toEqual(expect.arrayContaining(['pregib_sprava', 'biceps_kosa', 'cekic']));
    expect(push.find((x) => x.vjezbaId === 'pregib_sprava')?.uz).toBe(true);
    expect(push[ids.indexOf('pregib_sprava') - 1].vjezbaId).toBe('letenje_sprava');
    // 75 min is 6 blocks; two supersets make that 8 exercises.
    expect(push.length).toBe(8);
    expect(push[0].uz).toBeFalsy();
  });
  it('superserija se ne veže preko vježbe koje nema na toj opremi', () => {
    for (const oprema of ['doma', 'bez'] as const) {
      for (const d of napraviPlan({ ...osnova, oprema }, [], 'pplul5').dani) expect(d.vjezbe[0]?.uz).toBeFalsy();
    }
  });
  it('zamjena nudi isti mišić: za biceps biceps, ne triceps', () => {
    const z = zamjene('biceps', { oprema: 'teretana', problemi: [], iskljucene: [], vlastite: [] }, ['biceps']);
    expect(z.length).toBeGreaterThan(0);
    expect(z.every((x) => x.misic === 'biceps')).toBe(true);
  });
});

describe('superserije nikad ne spajaju isti mišić', () => {
  it('ni u jednom rasporedu, opremi, trajanju ni sa zglobovima', () => {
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
