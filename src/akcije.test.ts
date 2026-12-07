import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dodajMjerenje, dodajTest, obrisiMjerenje, obrisiTest, obrisiTrening, spremiProfilIPlan, spremiSeriju, uvezi, zapocniTrening, zavrsiTrening
} from './akcije';
import { db } from './db';
import { izracunajPregled, ucitajPodatke } from './stanje';
import type { Profil } from './types';

const profil: Profil = {
  id: 'ja', ime: 'Test', spol: 'm', godinaRodjenja: 1995, visina: 180, cilj: 'misici', daniTjedno: 2, trajanje: 60,
  oprema: 'teretana', problemi: [], iskljuceneVjezbe: [], stazPrijeMjeseci: 0, tema: 'auto', sakrijKilazu: false,
  kreirano: '2026-12-01T10:00:00.000Z'
};

// A Wednesday at noon, so a workout started 40 minutes earlier is in the same week and day.
vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date('2026-12-09T12:00:00'));
afterAll(() => vi.useRealTimers());

beforeEach(async () => {
  await db.delete();
  await db.open();
  await spremiProfilIPlan(profil);
});

/** A plan workout that started some minutes ago (40 by default) with one working bench set. */
async function trening(dan = 0, kg = 80, minuta = 40): Promise<number> {
  const id = await zapocniTrening(dan);
  await db.treninzi.update(id, { datum: new Date(Date.now() - minuta * 60000).toISOString() });
  await spremiSeriju({ treningId: id, vjezbaId: 'bench', redni: 1, kg, ponavljanja: 5, zagrijavanje: false });
  return id;
}

const xpTipa = async (tip: string) => (await db.xp.toArray()).filter((x) => x.tip === tip).length;

describe('trening', () => {
  it('dvostruki Kreni otvara samo jedan trening', async () => {
    const [a, b] = await Promise.all([zapocniTrening(0), zapocniTrening(0)]);
    expect(a).toBe(b);
    expect((await db.treninzi.toArray()).filter((t) => !t.zavrseno)).toHaveLength(1);
  });

  it('dvostruki Završi boduje samo jednom', async () => {
    const id = await trening();
    await Promise.all([zavrsiTrening(id), zavrsiTrening(id)]);
    expect(await xpTipa('trening')).toBe(1);
    expect((await db.treninzi.get(id))?.xp).toBe(100);
  });

  it('tjedni bonus dolazi jednom, i opet ako se trening s bonusom obriše', async () => {
    await zavrsiTrening(await trening());
    const drugi = await trening(1);
    await zavrsiTrening(drugi);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
    await obrisiTrening(drugi);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
  });

  it('kratki trening bez bodova ne broji se u tjedni cilj, ali ni ne pojede bonus', async () => {
    await zavrsiTrening(await trening());
    await zavrsiTrening(await trening(1, 80, 10));
    expect(await xpTipa('tjedni_cilj')).toBe(0);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
  });

  it('sljedeći dan je onaj iza zadnjeg odrađenog', async () => {
    await zavrsiTrening(await trening(1));
    const p = (await ucitajPodatke())!;
    expect(izracunajPregled(p).sljedeciDan).toBe(2 % p.plan!.dani.length);
  });

  it('brisanje treninga briše i značke koje je donio', async () => {
    const id = await trening();
    await zavrsiTrening(id);
    expect((await db.znacke.get('prvi_trening'))?.treningId).toBe(id);
    await obrisiTrening(id);
    expect(await db.znacke.get('prvi_trening')).toBeUndefined();
    expect(await db.serije.count()).toBe(0);
    expect(await db.xp.count()).toBe(0);
  });
});

describe('mjerenja i testovi', () => {
  const sada = () => new Date().toISOString();

  it('mjerenje i test daju XP najviše jednom tjedno', async () => {
    await dodajMjerenje({ datum: sada(), kg: 85 });
    await dodajMjerenje({ datum: sada(), kg: 84 });
    await dodajTest({ datum: sada(), tip: 'sklekovi', vrijednost: 30 });
    await dodajTest({ datum: sada(), tip: 'sklekovi', vrijednost: 31 });
    expect(await xpTipa('mjerenje')).toBe(1);
    expect(await xpTipa('test')).toBe(1);
  });

  it('bodovi ostaju dok tjedan ima unos, a nestaju s zadnjim', async () => {
    await dodajMjerenje({ datum: sada(), kg: 85 });
    await dodajMjerenje({ datum: sada(), kg: 84 });
    const [prvo, drugo] = await db.mjerenja.toArray();
    await obrisiMjerenje(prvo);
    expect(await xpTipa('mjerenje')).toBe(1);
    await obrisiMjerenje(drugo);
    expect(await xpTipa('mjerenje')).toBe(0);
  });

  it('brisanje krivo upisanog testa vraća i značku', async () => {
    await dodajTest({ datum: sada(), tip: '5km', vrijednost: 21 * 60 + 30 });
    expect(await db.znacke.get('5km_25')).toBeDefined();
    await obrisiTest((await db.testovi.toArray())[0]);
    expect(await db.znacke.get('5km_25')).toBeUndefined();
    expect(await xpTipa('test')).toBe(0);
  });
});

describe('uvoz', () => {
  const datoteka = {
    izvor: 'Hevy' as const,
    treninzi: [{
      naziv: 'Push', datum: new Date('2026-11-10T18:00:00'), trajanjeMin: 60,
      serije: [{ vjezba: 'Bench Press (Barbell)', kg: 70, ponavljanja: 6, zagrijavanje: false }, { vjezba: 'Neka sprava', kg: 30, ponavljanja: 12, zagrijavanje: false }]
    }]
  };

  it('isti uvoz dvaput, i istovremeno, ne duplicira povijest', async () => {
    const [a, b] = await Promise.all([uvezi(datoteka), uvezi(datoteka)]);
    expect(a.treninga + b.treninga).toBe(1);
    expect(await db.treninzi.count()).toBe(1);
    expect(await db.serije.count()).toBe(2);
    expect((await db.vlastiteVjezbe.toArray()).map((v) => v.naziv)).toEqual(['Neka sprava']);
  });
});
