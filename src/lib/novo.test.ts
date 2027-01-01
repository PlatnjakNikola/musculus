import { describe, expect, it } from 'vitest';
import { naYouTubeu } from './youtube';
import { misicVjezbe, OPREMA_NAZIVI, SKUPINE_MISICA, VJEZBE } from '../data/vjezbe';
import type { Serija, Vjezba } from '../types';
import { kilazaIzPostotka, mjestoUPlanu, pocetakZaTjedan, PREDLOSCI_FAZA, vjezbaUTjednu } from './faze';
import { ploceZaKilazu } from './ploce';
import { naglasakPrograma, planIzPrograma, PROGRAMI } from './programi';
import { idsPredlozaka, zamjene } from './plan';
import { odmorZa, stanjeOdmora } from './odmor';
import { prijedlogManjegSplita } from './manjiSplit';
import { BEZ_RANGA, rangoviMisica, STANDARDI_MISICA } from './misicniRang';
import { ocijeniTrening } from './ocjenaTreninga';
import { RANG_KAO } from '../data/rangVarijanti';
import { kljucTjedna, nizTjedana } from './vrijeme';
import { rekordiPoPonavljanjima } from './rekordi';
import { ocjenaIzRir, ocjenaIzRpe } from './rpe';
import { brojeniSporedni, sporedniMisici, serijePoMisicu, stanjeVolumena } from './volumen';
import { preostalaRampa, zagrijavajuce } from './zagrijavanje';
import { tjedniIzvjestaj } from './izvjestaj';

const mapa = new Map<string, Vjezba>(VJEZBE.map((v) => [v.id, v]));
const v = (id: string) => mapa.get(id)!;
const serija = (vjezbaId: string, kg: number | undefined, ponavljanja: number, datum = '2026-12-02T10:00:00', extra: Partial<Serija> = {}): Serija =>
  ({ treningId: 1, vjezbaId, redni: 1, kg, ponavljanja, zagrijavanje: false, datum, ...extra });

describe('plate calculator', () => {
  it('loads plates per side, heaviest first', () => {
    expect(ploceZaKilazu(100).poStrani).toEqual([25, 15]);
    expect(ploceZaKilazu(62.5).poStrani).toEqual([20, 1.25]);
    expect(ploceZaKilazu(20).poStrani).toEqual([]);
  });
  it('says what it can really load when the plates do not add up', () => {
    const u = ploceZaKilazu(61);
    expect(u.ukupno).toBe(60);
    expect(ploceZaKilazu(15).ukupno).toBe(20);
  });
  it('works with another bar', () => {
    expect(ploceZaKilazu(55, 15).poStrani).toEqual([20]);
  });
});

describe('warm-up generator', () => {
  it('ramps 40, 60, 80 percent, rounded down to the step, never below the bar', () => {
    expect(zagrijavajuce(100, 2.5, 20)).toEqual([{ kg: 40, ponavljanja: 10 }, { kg: 60, ponavljanja: 5 }, { kg: 80, ponavljanja: 3 }]);
    expect(zagrijavajuce(40, 2.5, 20)).toEqual([{ kg: 20, ponavljanja: 10 }, { kg: 22.5, ponavljanja: 5 }, { kg: 30, ponavljanja: 3 }]);
  });
  it('skips repeats and gives nothing for a weight too light to ramp', () => {
    expect(zagrijavajuce(25, 2.5, 20).map((s) => s.kg)).toEqual([20]);
    expect(zagrijavajuce(20, 2.5, 20)).toEqual([]);
  });
});

describe('effort ratings', () => {
  it('RIR and RPE map onto easy, about right and hard', () => {
    expect([4, 3, 2, 1, 0].map(ocjenaIzRir)).toEqual(['lako', 'lako', 'taman', 'taman', 'tesko']);
    expect([6, 7, 8, 9, 9.5, 10].map(ocjenaIzRpe)).toEqual(['lako', 'lako', 'taman', 'taman', 'tesko', 'tesko']);
  });
});

describe('rep records', () => {
  it('a heavier set for more reps also counts for fewer reps', () => {
    const r = rekordiPoPonavljanjima([serija('bench', 80, 8), serija('bench', 100, 3, '2026-12-05T10:00:00'), serija('bench', 60, 10, undefined, { zagrijavanje: true })]);
    expect(r.find((x) => x.ponavljanja === 1)).toMatchObject({ kg: 100, tocno: false });
    expect(r.find((x) => x.ponavljanja === 3)).toMatchObject({ kg: 100, tocno: true });
    expect(r.find((x) => x.ponavljanja === 8)).toMatchObject({ kg: 80, tocno: true });
    expect(r.find((x) => x.ponavljanja === 9)).toBeUndefined();
  });
});

describe('sets per muscle', () => {
  it('main muscle counts 1, a compound secondary 0.5, isolation only itself, warm-ups not at all', () => {
    expect(sporedniMisici(v('bench'))).toEqual(['triceps', 'prednje_rame']);
    expect(brojeniSporedni(v('lateralno'))).toEqual([]);
    const r = serijePoMisicu([serija('bench', 80, 8), serija('bench', 80, 8), serija('lateralno', 10, 15), serija('bench', 40, 10, undefined, { zagrijavanje: true })], mapa, new Date('2026-12-01'));
    expect(r.prsa).toBe(2);
    expect(r.triceps).toBe(1);
    expect(r.bocno_rame).toBe(1);
    expect(stanjeVolumena('prsa', 2)).toBe('malo');
    expect(stanjeVolumena('prsa', 14)).toBe('taman');
    expect(stanjeVolumena('prsa', 26)).toBe('puno');
  });

  it('a week counts from Monday up to, not including, the next Monday', () => {
    const ponedjeljak = new Date(2026, 11, 14);
    const iduci = new Date(2026, 11, 21);
    const serije = [
      serija('bench', 80, 8, new Date(2026, 11, 13, 23, 30).toISOString()),
      serija('bench', 80, 8, new Date(2026, 11, 14, 0, 0).toISOString()),
      serija('bench', 80, 8, new Date(2026, 11, 20, 23, 59).toISOString()),
      serija('bench', 80, 8, new Date(2026, 11, 21, 6, 0).toISOString())
    ];
    expect(serijePoMisicu(serije, mapa, ponedjeljak, iduci).prsa).toBe(2);
    expect(serijePoMisicu(serije, mapa, iduci).prsa).toBe(1);
  });
});

describe('weekly report', () => {
  it('counts workouts, time, tonnage with dumbbells in both hands, and leaves the home core session out', () => {
    const treninzi = [
      { id: 1, datum: '2026-12-08T10:00:00', zavrseno: '2026-12-08T11:00:00', danNaziv: 'A', izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true },
      { id: 2, datum: '2026-12-09T10:00:00', zavrseno: '2026-12-09T10:12:00', danNaziv: 'Core', izPlana: true, vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, vrsta: 'trup' as const }
    ];
    const serije = [serija('bench', 100, 5, '2026-12-08T10:10:00'), serija('bucice_ravna', 30, 10, '2026-12-08T10:20:00')];
    const r = tjedniIzvjestaj(new Date('2026-12-07T00:00:00'), treninzi, serije, mapa, [{ datum: '2026-12-08T11:00:00', xp: 120 }], 85);
    expect(r.treninga).toBe(1);
    expect(r.minuta).toBe(72);
    expect(r.tonaza).toBe(500 + 600);
    expect(r.xp).toBe(120);
    expect(r.misici[0][0]).toBe('prsa');
  });
});

describe('warm-up sets ticked off', () => {
  const rampa = zagrijavajuce(100, 2.5, 20);
  const kile = (r: { kg: number }[]) => r.map((x) => x.kg);
  it('each done set takes away its own row, whichever was ticked first', () => {
    expect(kile(preostalaRampa(rampa, []))).toEqual([40, 60, 80]);
    expect(kile(preostalaRampa(rampa, [{ kg: 60, ponavljanja: 5 }]))).toEqual([40, 80]);
    expect(kile(preostalaRampa(rampa, [{ kg: 60, ponavljanja: 5 }, { kg: 40, ponavljanja: 10 }]))).toEqual([80]);
  });
  it('a set with a weight of its own stands for the first row left', () => {
    expect(kile(preostalaRampa(rampa, [{ kg: 45, ponavljanja: 10 }]))).toEqual([60, 80]);
    expect(kile(preostalaRampa(rampa, [{ kg: 45, ponavljanja: 10 }, { kg: 40, ponavljanja: 10 }, { kg: 60, ponavljanja: 5 }, { kg: 80, ponavljanja: 3 }]))).toEqual([]);
  });
});

describe('phases, waves and percentages', () => {
  const blokovi = PREDLOSCI_FAZA.find((p) => p.id === '3plus1')!.faze;
  it('finds the week and the phase, and phases repeat', () => {
    const pocetak = '2026-12-07T08:00:00';
    expect(mjestoUPlanu({ faze: blokovi, pocetak }, new Date('2026-12-09')).faza?.naziv).toBe('Build');
    const deload = mjestoUPlanu({ faze: blokovi, pocetak }, new Date('2026-12-29'));
    expect([deload.tjedan, deload.faza?.naziv]).toEqual([4, 'Deload']);
    expect(mjestoUPlanu({ faze: blokovi, pocetak }, new Date('2027-01-05')).faza?.naziv).toBe('Build');
    expect(mjestoUPlanu({ pocetak }, new Date('2027-01-05')).faza).toBeNull();
  });
  it('a week starts in the morning, whatever time of day the plan was started, also over a clock change', () => {
    const pocetak = new Date(2026, 9, 12, 21, 15).toISOString(); // Monday evening
    const tjedan = (d: Date) => mjestoUPlanu({ pocetak }, d).tjedan;
    expect([new Date(2026, 9, 12, 21, 20), new Date(2026, 9, 18, 23), new Date(2026, 9, 19, 7), new Date(2026, 9, 26, 0, 5), new Date(2026, 10, 1, 23, 55), new Date(2026, 10, 2, 0, 5)].map(tjedan)).toEqual([1, 1, 2, 3, 3, 4]);
  });
  it('a phase with 0% of the sets is not a full one', () => {
    expect(vjezbaUTjednu({ vjezbaId: 'bench', serije: 4, repMin: 6, repMax: 8 }, 1, { naziv: 'Rest', tjedana: 1, serije: 0 }).serije).toBe(1);
  });
  it('"this week is week 12" lines the phases up from a Monday, rest weeks not counted', () => {
    // My own plan: foundation 4, build 6, strength and size 6, deload 1, cut 6. Friday 11 Dec 2026 is week 12.
    const faze = [
      { naziv: 'Foundation', tjedana: 4 }, { naziv: 'Build', tjedana: 6 }, { naziv: 'Strength and size', tjedana: 6 },
      { naziv: 'Deload', tjedana: 1, serije: 0.5 }, { naziv: 'Cut', tjedana: 6 }
    ];
    const sada = new Date(2026, 11, 11, 9, 30);
    const pocetak = pocetakZaTjedan(12, sada);
    expect(new Date(pocetak).getDay()).toBe(1);
    const m = mjestoUPlanu({ faze, pocetak }, sada);
    expect([m.tjedan, m.faza?.naziv, m.tjedanFaze]).toEqual([12, 'Strength and size', 2]);
    expect(mjestoUPlanu({ faze, pocetak }, new Date(2027, 0, 13)).faza?.naziv).toBe('Deload');
    expect(mjestoUPlanu({ faze, pocetak }, new Date(2027, 0, 18)).faza?.naziv).toBe('Cut');
    // A rest week in between: the start moves a week further back and this is still week 12.
    const odmor = ['2026-11-16'];
    const s2 = pocetakZaTjedan(12, sada, odmor);
    expect(mjestoUPlanu({ faze, pocetak: s2 }, sada, odmor).tjedan).toBe(12);
    expect(new Date(s2).getTime()).toBeLessThan(new Date(pocetak).getTime());
    expect(mjestoUPlanu({ faze, pocetak: pocetakZaTjedan(1, sada) }, sada).tjedan).toBe(1);
  });
  it('a deload halves the sets, a wave sets each set and its reps', () => {
    expect(vjezbaUTjednu({ vjezbaId: 'bench', serije: 4, repMin: 6, repMax: 8 }, 4, blokovi[1]).serije).toBe(2);
    const bbb = PROGRAMI.find((p) => p.id === 'bbb')!;
    const glavna = bbb.dani[2].vjezbe[0];
    const pv = { vjezbaId: 'bench', serije: 3, repMin: 5, repMax: 5, tjedni: glavna.tjedni };
    const t3 = vjezbaUTjednu(pv, 3, null);
    expect(t3.setovi?.map((x) => x.ponavljanja)).toEqual([5, 3, 1]);
    expect(t3.amrap).toBe(true);
    expect(vjezbaUTjednu(pv, 5, null).setovi?.[0].posto).toBe(58.5);
    expect(kilazaIzPostotka(85.5, 100, 2.5)).toBe(85);
    expect(kilazaIzPostotka(85.5, null, 2.5)).toBeNull();
  });
});

describe('program library', () => {
  it('Šogi workout keeps the exact exercises it was written with', () => {
    const plan = planIzPrograma(PROGRAMI.find((p) => p.id === 'sogi')!, { oprema: 'teretana', problemi: [], iskljuceneVjezbe: [] }, []);
    expect(plan.dani.map((d) => d.naziv)).toEqual(['Upper A', 'Lower A', 'Upper B', 'Lower B']);
    expect(plan.dani[0].vjezbe.map((v) => v.vjezbaId)).toEqual(['propadanja', 'bench', 'veslanje_sipka', 'bucice_kosa', 'lat_pull', 'lateralno_kabel', 'ez_bar_curl', 'v_bar_pushdown', 'letenje_sprava']);
    expect(plan.dani[3].vjezbe.map((v) => `${v.vjezbaId} ${v.serije}x${v.repMin}`)).toEqual(['mrtvo 3x6', 'bulgarian_split_squat_dumbbell 3x10', 'lying_leg_curl 3x12', 'lateralno 3x12', 'straight_arm_pulldown 3x12', 'list_sjedeci 3x15', 'cable_crunch 3x12']);
  });
  it('every program names only real exercises and builds a full plan on its equipment', () => {
    for (const pr of PROGRAMI) {
      for (const d of pr.dani) for (const st of d.vjezbe) for (const id of st.izbor) expect(mapa.has(id), `${pr.id}: ${id}`).toBe(true);
      const plan = planIzPrograma(pr, { oprema: pr.oprema, problemi: [], iskljuceneVjezbe: [] }, []);
      expect(plan.dani).toHaveLength(pr.dani.length);
      for (const [i, d] of plan.dani.entries()) expect(d.vjezbe.length, `${pr.id} ${d.naziv}`).toBe(pr.dani[i].vjezbe.length);
      expect(plan.programId).toBe(pr.id);
    }
  });
  it('a sore knee swaps the squat for a knee-friendly choice instead of dropping it', () => {
    const plan = planIzPrograma(PROGRAMI.find((p) => p.id === 'stronglifts')!, { oprema: 'teretana', problemi: ['koljeno'], iskljuceneVjezbe: [] }, []);
    expect(plan.dani[0].vjezbe[0].vjezbaId).toBe('cucanj_klupa');
  });
});

describe('exercises only the user picks', () => {
  const rucne = VJEZBE.filter((v) => v.rucno);
  const ids = rucne.map((v) => v.id);

  it('the Bulgarian split squat is an ordinary exercise for everyone (skip it per person in the profile)', () => {
    const bugarski = VJEZBE.filter((v) => /Bulgarian/.test(v.naziv));
    expect(bugarski.length).toBeGreaterThanOrEqual(4);
    expect(bugarski.filter((v) => v.rucno)).toEqual([]);
  });

  it('no template, program or swap suggestion ever picks an exercise meant to be picked by hand', () => {
    expect(idsPredlozaka().filter((id) => ids.includes(id))).toEqual([]);
    for (const pr of PROGRAMI) for (const d of pr.dani) for (const st of d.vjezbe) expect(st.izbor.filter((id) => ids.includes(id)), pr.id).toEqual([]);
    for (const oprema of ['teretana', 'doma', 'bez'] as const) {
      for (const v of VJEZBE) expect(zamjene(v.id, { oprema, problemi: [], iskljucene: [], vlastite: [] }, []).filter((x) => x.rucno), v.id).toEqual([]);
    }
  });
});

describe('rest week after eight weeks of training', () => {
  // Week i, counted from Monday 5 January 2026, at six in the evening.
  const tj = (i: number) => new Date(2026, 0, 5 + 7 * i, 18);
  const tjedni = (od: number, do_: number) => Array.from({ length: do_ - od + 1 }, (_, k) => tj(od + k));

  it('eight weeks in a row, then the ninth is the rest week, and the next block starts after it', () => {
    expect(stanjeOdmora(tjedni(0, 6), tj(7))).toEqual({ uOdmoru: false, tjedanBloka: 8, tjedniOdmora: [] });
    expect(stanjeOdmora(tjedni(0, 7), tj(8))).toEqual({ uOdmoru: true, tjedanBloka: 0, tjedniOdmora: [kljucTjedna(tj(8))] });
    // Training anyway in the rest week does not count toward the next eight.
    expect(stanjeOdmora(tjedni(0, 8), tj(9))).toEqual({ uOdmoru: false, tjedanBloka: 1, tjedniOdmora: [kljucTjedna(tj(8))] });
    expect(stanjeOdmora(tjedni(0, 16), tj(17)).uOdmoru).toBe(true);
  });

  it('a week without training already rested the body, so the count starts again', () => {
    expect(stanjeOdmora([...tjedni(0, 3), ...tjedni(5, 11)], tj(12))).toEqual({ uOdmoru: false, tjedanBloka: 8, tjedniOdmora: [] });
    expect(stanjeOdmora([], tj(3))).toEqual({ uOdmoru: false, tjedanBloka: 1, tjedniOdmora: [] });
  });

  it('the home core session does not count, and the setting turns it off', () => {
    const treninzi = tjedni(0, 7).map((d) => ({ datum: d.toISOString() }));
    expect(odmorZa({}, treninzi, tj(8)).uOdmoru).toBe(true);
    expect(odmorZa({ tjedanOdmora: false }, treninzi, tj(8)).uOdmoru).toBe(false);
    expect(odmorZa({}, treninzi.map((t) => ({ ...t, vrsta: 'trup' as const })), tj(8)).uOdmoru).toBe(false);
  });

  it('the rest week keeps the streak going, even with a missed week right after it', () => {
    const datumi = [...tjedni(0, 7), tj(10)];
    const odmori = stanjeOdmora(datumi, tj(10)).tjedniOdmora;
    expect(odmori).toEqual([kljucTjedna(tj(8))]);
    expect(nizTjedana(datumi, tj(10), odmori).tjedana).toBe(9);
    expect(nizTjedana(datumi, tj(10)).tjedana).toBe(1);
  });

  it('phases and waves pause during the rest week', () => {
    const plan = { pocetak: tj(0).toISOString(), faze: [{ naziv: 'Build', tjedana: 3 }, { naziv: 'Deload', tjedana: 1, serije: 0.5 }] };
    expect(mjestoUPlanu(plan, tj(9)).tjedan).toBe(10);
    const nakon = mjestoUPlanu(plan, tj(9), [kljucTjedna(tj(8))]);
    expect(nakon.tjedan).toBe(9);
    expect(nakon.faza?.naziv).toBe('Build');
  });
});

describe('fewer days when the plan is too long for the week', () => {
  // Monday 5 January 2026 is week 0; workouts on Tuesday, Wednesday, Thursday, Friday and Saturday.
  const tjedan = (i: number, n: number) => Array.from({ length: n }, (_, d) => new Date(2026, 0, 6 + 7 * i + d, 18));
  const sada = new Date(2026, 0, 5 + 7 * 3 + 2, 12);

  it('three weeks in a row under the plan suggests the days that really happen', () => {
    expect(prijedlogManjegSplita([...tjedan(0, 3), ...tjedan(1, 3), ...tjedan(2, 4)], 5, sada, null)).toEqual({ tjedni: [3, 3, 4], cilj: 5, dana: 3 });
    expect(prijedlogManjegSplita([...tjedan(0, 4), ...tjedan(1, 3), ...tjedan(2, 4)], 5, sada, null)?.dana).toBe(4);
    // Never fewer than two days, always fewer than the plan has.
    expect(prijedlogManjegSplita([...tjedan(0, 1), ...tjedan(1, 1), ...tjedan(2, 1)], 3, sada, null)?.dana).toBe(2);
  });

  it('one short week, an empty week, a rest week or a recent change is not a pattern', () => {
    expect(prijedlogManjegSplita([...tjedan(0, 5), ...tjedan(1, 3), ...tjedan(2, 3)], 5, sada, null)).toBeNull();
    expect(prijedlogManjegSplita([...tjedan(0, 3), ...tjedan(2, 3)], 5, sada, null)).toBeNull();
    expect(prijedlogManjegSplita([...tjedan(0, 3), ...tjedan(1, 3), ...tjedan(2, 3)], 5, sada, null, [kljucTjedna(tjedan(1, 1)[0])])).toBeNull();
    expect(prijedlogManjegSplita([...tjedan(0, 3), ...tjedan(1, 3), ...tjedan(2, 3)], 5, sada, new Date(2026, 0, 7))).toBeNull();
    expect(prijedlogManjegSplita([...tjedan(0, 3), ...tjedan(1, 3), ...tjedan(2, 3)], 5, sada, new Date(2025, 11, 31))).not.toBeNull();
    expect(prijedlogManjegSplita([...tjedan(0, 1), ...tjedan(1, 1), ...tjedan(2, 1)], 2, sada, null)).toBeNull();
  });
});

describe('rank per muscle', () => {
  const ja = { spol: 'm' as const, godinaRodjenja: 1990 };
  const sada = new Date('2026-12-08T12:00:00');

  it('main lifts rank their own muscle, from the last 12 weeks only', () => {
    const r = rangoviMisica([serija('bench', 100, 1), serija('cucanj', 200, 1, '2026-08-01T10:00:00')], mapa, ja, 80, sada);
    expect(r.prsa?.info.naziv).toBe('Elite III');
    expect(r.prsa?.vjezbaId).toBe('bench');
    expect(r.kvadriceps).toBeUndefined();
  });

  it('reps standards need no bodyweight, relative ones do', () => {
    const r = rangoviMisica([serija('zgibovi', undefined, 10), serija('bench', 100, 1)], mapa, ja, null, sada);
    expect(r.lats?.info.naziv).toBe('Elite III');
    expect(r.prsa).toBeUndefined();
  });

  it('every exercise a muscle standard lists exists, works that muscle and fits the measure; thresholds climb', () => {
    for (const [m, lista] of Object.entries(STANDARDI_MISICA)) {
      for (const st of lista!) {
        for (const p of Object.values(st.pragovi)) {
          expect(p).toHaveLength(6);
          expect([...p!].sort((a, b) => a - b)).toEqual(p);
        }
        for (const id of Object.keys(st.vjezbe)) {
          const x = mapa.get(id);
          expect(x, id).toBeDefined();
          expect(misicVjezbe(x!), id).toBe(m);
          expect(x!.tip, id).toBe(st.mjera === 'omjer' ? 'kg' : st.mjera === 'ponavljanja' ? 'ponavljanja' : 'vrijeme');
        }
      }
    }
  });

  it('a lateral raise ranks the same on dumbbells, a cable or a machine, at the same Strength Level', () => {
    // An 80 kg man's 1RM on each, intermediate and advanced: the machine's stack reads about 3.3 times the dumbbell.
    for (const [bucica, kabel, sprava] of [[16, 16, 61], [25, 27, 84]]) {
      const rang = (id: string, kg: number) => rangoviMisica([serija(id, kg, 1)], mapa, ja, 80, sada).bocno_rame?.info.rang;
      expect(rang('lateralno_kabel', kabel)).toBe(rang('lateralno', bucica));
      expect(rang('lateralno_sprava', sprava)).toBe(rang('lateralno', bucica));
    }
  });

  it('isolation sets rank muscles no main lift covers, high reps counted on the safe side', () => {
    // 12 kg lateral raise for 15 reps: 1RM 18 kg, 0.225 x 80 kg, between Gold (0.2) and Platinum (0.25).
    const r = rangoviMisica([serija('lateralno', 12, 15), serija('triceps_dip', undefined, 20), serija('list', 100, 20)], mapa, ja, 80, sada);
    expect(r.bocno_rame?.info.rang).toBe('gold');
    expect(r.triceps?.info.naziv).toBe('Athlete III');
    // 20 reps count as 15: 150 kg, 1.875 x 80 kg on the calf raise is Gold.
    expect(r.listovi?.info.rang).toBe('gold');
    // Dips have no published women's numbers yet, so for her they rank on the generic reps thresholds.
    expect(rangoviMisica([serija('triceps_dip', undefined, 20)], mapa, { ...ja, spol: 'z' }, 60, sada).triceps?.info.rang).toBe('platinum');
  });

  it('the rotator cuff is part of the rear delts: turning the arm adds sets there, but never a rank', () => {
    const rotacije = VJEZBE.filter((x) => /^(external_rotation|internal_rotation|cuban_press)/.test(x.id)).map((x) => x.id);
    expect(rotacije.sort()).toEqual([...BEZ_RANGA].sort());
    expect(rangoviMisica(rotacije.map((id) => serija(id, 30, 20)), mapa, ja, 80, sada)).toEqual({});
    expect(serijePoMisicu([serija('external_rotation_cable', 8, 15)], mapa, new Date('2026-12-01'))).toEqual({ straznje_rame: 1 });
    // One set, one muscle: what helped is never counted twice.
    for (const x of VJEZBE) expect(new Set([misicVjezbe(x), ...(x.sporedni ?? [])]).size, x.id).toBe(1 + (x.sporedni?.length ?? 0));
  });

  it('variants rank like their base lift: chest-supported T-bar row, cable reverse fly, machine shoulder press', () => {
    const r = rangoviMisica([serija('chest_supported_t_bar_row', 80, 8), serija('obrnuto_razvlacenje', 10, 12), serija('potisak_iznad_sprava', 50, 8)], mapa, ja, 80, sada);
    expect(r.gornja_ledja?.vjezbaId).toBe('chest_supported_t_bar_row');
    expect(r.straznje_rame?.vjezbaId).toBe('obrnuto_razvlacenje');
    expect(r.prednje_rame?.vjezbaId).toBe('potisak_iznad_sprava');
    // They count for the movement rank too, through the base lift's standard.
    expect(v('chest_supported_t_bar_row').standard).toBe('row');
    expect(v('potisak_iznad_sprava').standard).toBe('ohp');
  });

  it('every variant points at a lift that has a standard, or one its muscle standard lists', () => {
    for (const [id, [osnova, f]] of Object.entries(RANG_KAO)) {
      const x = mapa.get(id);
      const b = mapa.get(osnova);
      expect(x, id).toBeDefined();
      expect(b, osnova).toBeDefined();
      expect(f, id).toBeGreaterThan(0);
      expect(!!b!.standard || (STANDARDI_MISICA[misicVjezbe(x!)] ?? []).some((st) => st.vjezbe[osnova] !== undefined), id).toBe(true);
    }
  });

  it('every exercise that works a muscle puts something on the map (not stretches or cardio)', () => {
    const bez: string[] = [];
    for (const x of VJEZBE) {
      if (x.istezanje || misicVjezbe(x) === 'kardio' || BEZ_RANGA.has(x.id)) continue;
      const s = x.tip === 'kg' ? serija(x.id, 20, 10) : x.tip === 'ponavljanja' ? serija(x.id, undefined, 10) : { ...serija(x.id, undefined, 0), ponavljanja: undefined, sekunde: 40 };
      for (const spol of ['m', 'z'] as const) if (!rangoviMisica([s], mapa, { ...ja, spol }, 80, sada)[misicVjezbe(x)]) bez.push(`${x.id} (${spol})`);
    }
    expect(bez).toEqual([]);
  });
});

describe('how to do every exercise', () => {
  it('every built-in exercise has three or four plain steps and a key point', async () => {
    const { OPISI } = await import('../data/opisi');
    for (const v of VJEZBE) {
      const o = OPISI[v.id];
      expect(o, v.id).toBeDefined();
      expect(o.koraci.length, v.id).toBeGreaterThanOrEqual(3);
      expect(o.koraci.length, v.id).toBeLessThanOrEqual(4);
      expect([...o.koraci, o.savjet].join(' '), v.id).not.toMatch(/[–—]/);
    }
    expect(Object.keys(OPISI).filter((id) => !mapa.has(id))).toEqual([]);
  });
  it('and a search on YouTube by its name, for every one of them and for an own one', () => {
    const trazi = (naziv: string) => new URL(naYouTubeu({ naziv })).searchParams;
    expect(trazi('Bench Press (Barbell)').get('search_query')).toBe('Bench Press Barbell proper form');
    expect(trazi('Biceps Curl (Cable, Single-Arm)').get('search_query')).toBe('Biceps Curl Cable Single-Arm proper form');
    expect(trazi('Čučanj & skok #2').get('search_query')).toBe('Čučanj & skok #2 proper form');
    // The filter for Shorts, written twice encoded as YouTube writes it.
    for (const v of VJEZBE) expect(trazi(v.naziv).get('sp'), v.id).toBe('EgIQCQ%3D%3D');
  });
});

describe('the exercise library', () => {
  it('has hundreds of exercises, each id and name once, every muscle and tag one the app knows', () => {
    expect(VJEZBE.length).toBeGreaterThan(800);
    expect(new Set(VJEZBE.map((v) => v.id)).size).toBe(VJEZBE.length);
    const kljuc = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '');
    expect(new Set(VJEZBE.map((v) => kljuc(v.naziv))).size).toBe(VJEZBE.length);
    const misici = new Set([...SKUPINE_MISICA.flatMap((g) => g.misici.map(([m]) => m)), 'kardio']);
    for (const v of VJEZBE) {
      expect(misici.has(misicVjezbe(v)), v.id).toBe(true);
      for (const m of v.sporedni ?? []) expect(misici.has(m) && m !== v.misic, `${v.id} ${m}`).toBe(true);
      expect(OPREMA_NAZIVI[v.oprema], v.id).toBeDefined();
      if (v.istezanje) expect([v.tip, v.kategorija, v.opterecuje.length, v.rucno], v.id).toEqual(['vrijeme', 'ostalo', 0, true]);
    }
  });

  it('has single-arm and two-arm versions, and every kind of Bulgarian split squat for anyone who wants one', () => {
    const imena = new Set(VJEZBE.map((v) => v.naziv));
    for (const n of ['Overhead Triceps Extension (Cable, Single-Arm)', 'Overhead Triceps Extension (Cable)', 'Chest-Supported T-Bar Row', 'Jumping Jacks'])
      expect(imena.has(n), n).toBe(true);
    const bugarski = VJEZBE.filter((v) => /Bulgarian/.test(v.naziv));
    expect(bugarski.length).toBeGreaterThanOrEqual(14);
    expect(new Set(bugarski.map((v) => v.oprema)).size).toBeGreaterThanOrEqual(5);
    expect(bugarski.filter((v) => v.rucno)).toEqual([]);
  });
});

describe('rating a set', () => {
  it('stores the rating the way it was given, with the feel the progression reads, and reads it back', async () => {
    const { naporSerije, poljaNapora } = await import('./rpe');
    expect(poljaNapora({ rir: 1 })).toEqual({ rir: 1, rpe: undefined, ocjena: 'taman' });
    expect(poljaNapora({ rpe: 10 })).toEqual({ rpe: 10, rir: undefined, ocjena: 'tesko' });
    expect(poljaNapora({ ocjena: 'lako' })).toEqual({ ocjena: 'lako', rir: undefined, rpe: undefined });
    expect(naporSerije({ rir: 0, ocjena: 'tesko' })).toEqual({ rir: 0 });
    expect(naporSerije({ ocjena: 'taman' })).toEqual({ ocjena: 'taman' });
    expect(naporSerije({})).toBeNull();
  });
});

describe('quote of the day', () => {
  it('every quote has an author and a source, most a gym line, with no long dashes', async () => {
    const { CITATI } = await import('../data/citati');
    expect(CITATI.length).toBe(100);
    expect(CITATI.filter((c) => !c.prijevod).length, 'some speak for themselves').toBeGreaterThan(20);
    expect(CITATI.filter((c, i) => c.autor === CITATI[(i + 1) % CITATI.length].autor), 'never the same author two days running').toEqual([]);
    for (const c of CITATI) {
      expect(c.tekst.length, c.tekst).toBeLessThanOrEqual(170);
      expect(c.prijevod?.length ?? 0, c.prijevod).toBeLessThanOrEqual(70);
    }
    for (const c of CITATI) {
      for (const polje of [c.tekst, c.autor, c.izvor, ...('prijevod' in c ? [c.prijevod!] : [])]) {
        expect(polje.trim().length, c.tekst).toBeGreaterThan(0);
        expect(polje, c.tekst).not.toMatch(/[–—]/);
      }
    }
    expect(new Set(CITATI.map((c) => c.tekst)).size).toBe(CITATI.length);
  });
  it('the same quote all day, the next one tomorrow', async () => {
    const { CITATI, citatDana } = await import('../data/citati');
    const { danasKljuc } = await import('./vrijeme');
    expect(danasKljuc(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    const jutro = citatDana(new Date(2026, 11, 11, 7, 0));
    expect(citatDana(new Date(2026, 11, 11, 23, 59))).toBe(jutro);
    const sutra = citatDana(new Date(2026, 11, 12, 0, 1));
    expect(CITATI.indexOf(sutra)).toBe((CITATI.indexOf(jutro) + 1) % CITATI.length);
    // A hundred days without a repeat, over New Year and the clock changes too.
    const sto = new Set(Array.from({ length: 100 }, (_, d) => citatDana(new Date(2026, 11, 1 + d))));
    expect(sto.size).toBe(100);
    expect(new Set(Array.from({ length: 100 }, (_, d) => citatDana(new Date(2027, 8, 1 + d)))).size).toBe(100);
  });
});

describe('the score of a workout', () => {
  const vj = new Map(VJEZBE.map((x) => [x.id, x]));
  const t = (id: number, datum: string, serije = 3) => ({ id, datum, zavrseno: datum, danNaziv: 'Push', izPlana: true, zagrijavanje: false, zglobovi: false, istezanje: false, vjezbe: [{ vjezbaId: 'bench', serije, repMin: 6, repMax: 10 }] });
  const s = (treningId: number, datum: string, kg: number, ponavljanja = 8) => ({ treningId, vjezbaId: 'bench', redni: 1, kg, ponavljanja, zagrijavanje: false, datum });
  it('rewards finishing the plan and beating last time', () => {
    const prije = [s(1, '2026-12-01T10:00:00Z', 80), s(1, '2026-12-01T10:05:00Z', 80), s(1, '2026-12-01T10:10:00Z', 80)];
    const bolje = [s(2, '2026-12-08T10:00:00Z', 82.5), s(2, '2026-12-08T10:05:00Z', 82.5), s(2, '2026-12-08T10:10:00Z', 82.5)];
    const o = ocijeniTrening(t(2, '2026-12-08T10:00:00Z'), [...prije, ...bolje], vj, 80);
    expect([o.serije, o.plan, o.bolje, o.vjezbi, o.rekordi]).toEqual([3, 3, 1, 1, 1]);
    expect(o.bodovi).toBe(95);
    expect(o.naziv).toBe('Outstanding');
    // Half the sets and weaker than last time: a light day.
    const slabije = [s(3, '2026-12-08T10:00:00Z', 70)];
    expect(ocijeniTrening(t(3, '2026-12-08T10:00:00Z', 2), [...prije, ...slabije], vj, 80)).toMatchObject({ bodovi: 42, naziv: 'Light' });
  });

  it('counts what was beaten over 10 reps and with assistance too', () => {
    const usporedi = (vjezbaId: string, prije: object, sada: object) => {
      const x = (treningId: number, datum: string, sto: object) => ({ treningId, vjezbaId, redni: 1, zagrijavanje: false, datum, ...sto });
      const o = ocijeniTrening({ ...t(2, '2026-12-08T10:00:00Z', 1), vjezbe: [{ vjezbaId, serije: 1, repMin: 8, repMax: 20 }] }, [x(1, '2026-12-01T10:00:00Z', prije), x(2, '2026-12-08T10:00:00Z', sada)], vj, 85);
      return [o.bolje, o.bodovi - 5 * o.rekordi];
    };
    // 55 for the plan, and 35 for better, 26 for about the same, 14 for weaker, 28 when there's nothing to compare with.
    expect(usporedi('lateralno', { kg: 10, ponavljanja: 12 }, { kg: 10, ponavljanja: 13 })).toEqual([1, 90]);
    expect(usporedi('lateralno', { kg: 10, ponavljanja: 12 }, { kg: 12, ponavljanja: 15 })).toEqual([1, 90]);
    expect(usporedi('lateralno', { kg: 10, ponavljanja: 12 }, { kg: 10, ponavljanja: 12 })).toEqual([0, 81]);
    expect(usporedi('lateralno', { kg: 10, ponavljanja: 15 }, { kg: 8, ponavljanja: 12 })).toEqual([0, 69]);
    // Eight reps with less help, still short of a strict one.
    expect(usporedi('zgibovi', { pomoc: 40, ponavljanja: 8 }, { pomoc: 30, ponavljanja: 8 })).toEqual([1, 90]);
    expect(usporedi('zgibovi', { pomoc: 30, ponavljanja: 8 }, { pomoc: 40, ponavljanja: 8 })).toEqual([0, 69]);
    expect(usporedi('zgibovi', { pomoc: 30, ponavljanja: 8 }, { ponavljanja: 1 })).toEqual([1, 90]);
  });
});

it('a program shows what it works most, and no two look the same', () => {
  const katalog = new Map(VJEZBE.map((v) => [v.id, v]));
  const sve = PROGRAMI.map((pr) => naglasakPrograma(planIzPrograma(pr, { oprema: 'teretana', problemi: [], iskljuceneVjezbe: [] }, []).dani, katalog));
  for (const n of sve) expect(Math.max(...Object.values(n))).toBe(1);
  expect(new Set(sve.map((n) => JSON.stringify(n))).size).toBe(PROGRAMI.length);
  const nogu = sve[PROGRAMI.findIndex((pr) => pr.id === 'glute_focus')];
  expect(nogu.gluteus).toBe(1);
  expect(nogu.triceps ?? 0).toBeLessThan(0.3);
});
