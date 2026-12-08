import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija, Vjezba } from '../types';
import { kilazaIzPostotka, mjestoUPlanu, PREDLOSCI_FAZA, vjezbaUTjednu } from './faze';
import { ploceZaKilazu } from './ploce';
import { planIzPrograma, PROGRAMI } from './programi';
import { idsPredlozaka, zamjene } from './plan';
import { rekordiPoPonavljanjima } from './rekordi';
import { ocjenaIzRir, ocjenaIzRpe } from './rpe';
import { sporedniMisici, serijePoMisicu, stanjeVolumena } from './volumen';
import { zagrijavajuce } from './zagrijavanje';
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
    expect(sporedniMisici(v('lateralno'))).toEqual([]);
    const r = serijePoMisicu([serija('bench', 80, 8), serija('bench', 80, 8), serija('lateralno', 10, 15), serija('bench', 40, 10, undefined, { zagrijavanje: true })], mapa, new Date('2026-12-01'));
    expect(r.prsa).toBe(2);
    expect(r.triceps).toBe(1);
    expect(r.bocno_rame).toBe(1);
    expect(stanjeVolumena('prsa', 2)).toBe('malo');
    expect(stanjeVolumena('prsa', 14)).toBe('taman');
    expect(stanjeVolumena('prsa', 26)).toBe('puno');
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
    const plan = planIzPrograma(PROGRAMI[0], { oprema: 'teretana', problemi: ['koljeno'], iskljuceneVjezbe: [] }, []);
    expect(plan.dani[0].vjezbe[0].vjezbaId).toBe('cucanj_klupa');
  });
});

describe('exercises only the user picks', () => {
  const rucne = VJEZBE.filter((v) => v.rucno);
  const ids = rucne.map((v) => v.id);

  it('the Bulgarian split squat is in the list, in English, in four versions', () => {
    expect(rucne.map((v) => v.naziv)).toEqual([
      'Bulgarian Split Squat (Dumbbell)', 'Bulgarian Split Squat (Barbell)', 'Bulgarian Split Squat (Smith Machine)', 'Bulgarian Split Squat (Bodyweight)'
    ]);
  });

  it('no template, program or swap suggestion ever picks it', () => {
    expect(idsPredlozaka().filter((id) => ids.includes(id))).toEqual([]);
    for (const pr of PROGRAMI) for (const d of pr.dani) for (const st of d.vjezbe) expect(st.izbor.filter((id) => ids.includes(id)), pr.id).toEqual([]);
    for (const oprema of ['teretana', 'doma', 'bez'] as const) {
      for (const v of VJEZBE) expect(zamjene(v.id, { oprema, problemi: [], iskljucene: [], vlastite: [] }, []).filter((x) => x.rucno), v.id).toEqual([]);
    }
  });
});
