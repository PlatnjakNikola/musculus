import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { azurirajProfil, dodajMjerenje, ispraviTrening, obrisiTrening, spremiPlan, spremiProfilIPlan, spremiSeriju, uvezi, uveziPlan, zapocniTrening, zavrsiTrening } from './akcije';
import { db } from './db';
import { uveziCsv } from './lib/csv';
import { tjedanIzvjestaja, tjedniIzvjestaj } from './lib/izvjestaj';
import { danasKljuc, dodajDane, pocetakTjedna } from './lib/vrijeme';
import { izracunajPregled, ucitajPodatke, ulazRanga } from './stanje';
import type { PlanDan, Profil, Trening, Vjezba } from './types';

const profil: Profil = {
  id: 'ja', ime: 'Test', spol: 'm', godinaRodjenja: 1995, visina: 180, cilj: 'misici', daniTjedno: 3, trajanje: 60,
  oprema: 'teretana', problemi: [], iskljuceneVjezbe: [], stazPrijeMjeseci: 0, tema: 'auto', sakrijKilazu: false,
  kreirano: '2026-09-01T10:00:00.000Z'
};

vi.useFakeTimers({ toFake: ['Date'] });
vi.stubGlobal('sessionStorage', { clear: () => undefined });
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  vi.setSystemTime(new Date('2026-12-09T12:00:00'));
  await db.delete();
  await db.open();
  await spremiProfilIPlan(profil);
});

const pregled = async () => izracunajPregled((await ucitajPodatke())!);

/** A finished workout with one working set, straight into the history. */
async function odradjen(datum: Date, danNaziv = 'Full body A', minuta = 60): Promise<void> {
  const u = (min: number) => new Date(datum.getTime() + min * 60_000).toISOString();
  const treningId = (await db.treninzi.add({
    datum: u(0), zavrseno: u(minuta), danNaziv, izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: false, xp: minuta < 15 ? 0 : 50
  } as Trening)) as number;
  await db.serije.add({ treningId, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 5, zagrijavanje: false, datum: u(1) });
}

/** Week i of the block that starts on Monday 7 September 2026, on the given days (0 = Monday). */
const uTjednu = async (i: number, dani = [0, 2, 4], minuta?: number) => {
  for (const d of dani) await odradjen(dodajDane(new Date('2026-09-07T18:00:00'), 7 * i + d), undefined, minuta);
};

describe('the days of a plan', () => {
  const dan = (naziv: string, ...ids: string[]): PlanDan => ({ naziv, vjezbe: ids.map((vjezbaId) => ({ vjezbaId, serije: 3, repMin: 5, repMax: 8 })) });

  it('a day emptied by hand goes, and its weekday with it', async () => {
    await azurirajProfil({ daniTreninga: [0, 2, 4] });
    const plan = (await db.plan.get('aktivni'))!;
    await spremiPlan({ ...plan, dani: plan.dani.map((d, i) => (i === 1 ? { ...d, vjezbe: [] } : d)) }, {});
    expect((await db.plan.get('aktivni'))!.dani.map((d) => d.naziv)).toEqual(['Full body A', 'Full body C']);
    expect(await db.profil.get('ja')).toMatchObject({ daniTjedno: 2, daniTreninga: [0, 4] });
  });

  it('a day saved empty before that is passed over, not offered again and again', async () => {
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Mine', dani: [dan('A', 'bench'), dan('B'), dan('C', 'cucanj')] }, []);
    await odradjen(new Date('2026-12-08T18:00:00'), 'A');
    expect((await pregled()).sljedeciDan).toBe(2);
    await odradjen(new Date('2026-12-09T08:00:00'), 'C');
    expect((await pregled()).sljedeciDan).toBe(0);
  });

  it('two days with the same name still take turns', async () => {
    const dani = [dan('Upper', 'bench'), dan('Upper', 'lat_pull'), dan('Lower', 'cucanj')];
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Mine', dani }, []);
    const red: number[] = [];
    for (let i = 0; i < 5; i++) {
      const n = (await pregled()).sljedeciDan;
      red.push(n);
      await odradjen(dodajDane(new Date('2026-12-01T18:00:00'), i), dani[n].naziv);
    }
    expect(red).toEqual([0, 1, 2, 0, 1]);
  });
});

describe('rest weeks', () => {
  /** The streak, and the week of the plan a workout started now gets. */
  const stanje = async () => {
    const { niz } = await pregled();
    const id = await zapocniTrening(0);
    const { tjedan } = (await db.treninzi.get(id))!;
    await db.treninzi.delete(id);
    return [niz, tjedan];
  };
  beforeEach(() => db.plan.update('aktivni', { pocetak: new Date('2026-09-07T08:00:00').toISOString(), faze: [{ naziv: 'Build', tjedana: 3 }, { naziv: 'Deload', tjedana: 1, serije: 0.5 }] }));

  it('turned off or on again, the streak and the week of the plan stay what they were', async () => {
    // Eight weeks, the week off, one week, one missed in the same month, two weeks: week 13 of the plan now.
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 12]) await uTjednu(i);
    expect(await stanje()).toEqual([11, 13]);
    await azurirajProfil({ tjedanOdmora: false });
    expect(await stanje()).toEqual([11, 13]);
    await azurirajProfil({ tjedanOdmora: true });
    expect(await stanje()).toEqual([11, 13]);
  });

  it('someone who trains through them loses no week of the plan by turning them on, and gains none by turning them off', async () => {
    const treniraj = async () => { for (let i = 0; i < 14; i++) await uTjednu(i); };
    vi.setSystemTime(new Date('2026-09-07T08:00:00'));
    await azurirajProfil({ tjedanOdmora: false });
    vi.setSystemTime(new Date('2026-12-09T12:00:00'));
    await treniraj();
    expect(await stanje()).toEqual([14, 14]);
    await azurirajProfil({ tjedanOdmora: true });
    expect(await stanje()).toEqual([14, 14]);

    // On all along: the plan waited in the ninth week, whatever was done in it.
    const { izmjene: _, tjedanOdmora: __, ...bez } = (await db.profil.get('ja'))!;
    await db.profil.clear();
    await db.profil.put(bez);
    expect(await stanje()).toEqual([14, 13]);
    await azurirajProfil({ tjedanOdmora: false });
    expect(await stanje()).toEqual([14, 13]);
  });

  it('weeks of tests of a minute or two never earn one, on Today or in the league', async () => {
    for (let i = 5; i < 13; i++) await uTjednu(i, [0], 2);
    expect((await pregled()).odmor.uOdmoru).toBe(false);
    expect(ulazRanga((await ucitajPodatke())!).tjedniOdmora).toEqual([]);
  });
});

describe('the week in review', () => {
  it('counts the workouts This week counts: not one that was over in two minutes', async () => {
    vi.setSystemTime(new Date('2026-12-13T19:00:00'));
    await odradjen(new Date('2026-12-12T18:00:00'), 'Full body A', 2);
    const p = (await ucitajPodatke())!;
    const pr = await pregled();
    const r = tjedniIzvjestaj(pocetakTjedna(new Date()), p.treninzi, p.serije, p.vjezbe, p.xp, null, []);
    expect([r.treninga, r.niz]).toEqual([pr.ovajTjedan, pr.niz]);
    expect(r.treninga).toBe(0);
  });

  it('on Monday it is about last week, also in the first hour after the clocks go forward', () => {
    const tz = process.env.TZ;
    process.env.TZ = 'Europe/Zagreb';
    try {
      expect(danasKljuc(tjedanIzvjestaja(new Date(2027, 2, 29, 0, 30))!)).toBe('2027-03-22');
      expect(danasKljuc(tjedanIzvjestaja(new Date(2027, 2, 28, 23, 30))!)).toBe('2027-03-22');
      expect(tjedanIzvjestaja(new Date(2027, 2, 30, 12))).toBeNull();
    } finally {
      if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
    }
  });
});

describe('a history from another app', () => {
  it('three years in the file and three in the answer are three years of training', async () => {
    await azurirajProfil({ stazPrijeMjeseci: 36 });
    const pon = new Date('2026-08-24T18:00:00');
    await uvezi({ izvor: 'Hevy', treninzi: Array.from({ length: 156 }, (_, k) => ({ naziv: 'A', datum: dodajDane(pon, -7 * k), trajanjeMin: 60, serije: [{ vjezba: 'Bench Press (Barbell)', kg: 60, ponavljanja: 8, zagrijavanje: false }] })) });
    expect(Math.floor((await pregled()).staz)).toBe(36);
    expect((await db.znacke.toArray()).filter((z) => z.id.startsWith('godina_'))).toEqual([]);
  });

  it('names in another script stay apart, and one that is already here keeps its id', async () => {
    const stara: Vjezba = { id: 'v_', naziv: 'Жим лёжа', kategorija: 'ostalo', tip: 'kg', oprema: 'bez', opterecuje: [], standard: null, faktor: 1, vlastita: true };
    await db.vlastiteVjezbe.put(stara);
    const z = 'title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps';
    const red = (ime: string, kg: number) => `A,"1 Dec 2026, 18:05","1 Dec 2026, 19:05",${ime},0,normal,${kg},5`;
    await uvezi(uveziCsv([z, red('Жим лёжа', 100), red('Подъём на бицепс', 30)].join('\n'))!);
    const [zim, biceps] = await db.serije.toArray();
    expect([zim.vjezbaId, zim.kg, biceps.kg]).toEqual(['v_', 100, 30]);
    expect(biceps.vjezbaId).not.toBe('v_');
    expect((await db.vlastiteVjezbe.toArray()).map((v) => v.naziv).sort()).toEqual(['Жим лёжа', 'Подъём на бицепс']);
  });
});

describe('badges after a correction', () => {
  const trening = async (vjezbaId: string, kg: number, dan: string) => {
    vi.setSystemTime(new Date(`${dan}T18:00:00`));
    const id = await zapocniTrening(null);
    await spremiSeriju({ treningId: id, vjezbaId, redni: 1, kg, ponavljanja: 5, zagrijavanje: false });
    vi.setSystemTime(new Date(`${dan}T18:40:00`));
    await zavrsiTrening(id);
    return id;
  };
  const znacke = async () => (await db.znacke.toArray()).map((z) => z.id);

  it('a badge a typo gave in a later workout goes when the typo is corrected or its workout deleted', async () => {
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 80 });
    for (const popravi of [
      async (id: number) => { const [s] = await db.serije.where('treningId').equals(id).toArray(); await ispraviTrening(id, [{ id: s.id, vjezbaId: 'bench', kg: 20, ponavljanja: 5, zagrijavanje: false }]); },
      obrisiTrening
    ]) {
      const krivi = await trening('bench', 200, '2026-12-10');
      const drugi = await trening('cucanj', 60, '2026-12-11');
      const treci = await trening('mrtvo', 160, '2026-12-12');
      expect(await znacke()).toEqual(expect.arrayContaining(['zbroj_300', 'mrtvo_180']));
      await popravi(krivi);
      expect(await znacke()).not.toContain('zbroj_300');
      // What is still true stays: 160 kg for five is over 180.
      expect(await znacke()).toContain('mrtvo_180');
      for (const id of [krivi, drugi, treci]) await obrisiTrening(id);
    }
  });
});
