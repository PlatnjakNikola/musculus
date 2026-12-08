import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  azurirajProfil, dodajMjerenje, dodajTest, napraviKopiju, obrisiMjerenje, obrisiTest, obrisiTrening, obrisiVlastituVjezbu,
  popraviSpojeneVjezbe, sakrijSavjet, spremiPlan, spremiProfilIPlan, spremiSeriju, spremiVlastituVjezbu, uvezi, vratiKopiju, zamijeniUPlanu, zapocniTrening, zavrsiTrening
} from './akcije';
import { db } from './db';
import { procitajKopiju } from './lib/kopija';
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
vi.stubGlobal('sessionStorage', { clear: () => undefined });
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

describe('zamjena u planu', () => {
  const uPlanu = async (id: string) => ((await db.plan.get('aktivni'))?.dani ?? []).some((d) => d.vjezbe.some((x) => x.vjezbaId === id));

  it('zamjena ostaje kad se plan ponovno složi, može se promijeniti i vratiti', async () => {
    await zamijeniUPlanu('bucice_ravna', 'bench');
    expect(await uPlanu('bench')).toBe(true);
    await azurirajProfil({ cilj: 'snaga' }, true);
    expect(await uPlanu('bench')).toBe(true);
    await zamijeniUPlanu('bench', 'sprava_prsa');
    expect((await db.profil.get('ja'))?.zamjene).toEqual({ bucice_ravna: 'sprava_prsa' });
    await zamijeniUPlanu('sprava_prsa', 'bucice_ravna');
    expect((await db.profil.get('ja'))?.zamjene).toEqual({});
    expect(await uPlanu('bucice_ravna')).toBe(true);
  });

  it('brisanje vlastite vježbe iz plana vraća izvornu', async () => {
    await spremiVlastituVjezbu({ id: 'v_moj_potisak', naziv: 'Moj potisak', kategorija: 'potisak', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    await zamijeniUPlanu('bucice_ravna', 'v_moj_potisak');
    expect(await uPlanu('v_moj_potisak')).toBe(true);
    expect(await obrisiVlastituVjezbu('v_moj_potisak')).toBe(true);
    expect(await uPlanu('bucice_ravna')).toBe(true);
    expect((await db.profil.get('ja'))?.zamjene).toEqual({});
  });

  it('promjena opreme zadrži split koji je odabran', async () => {
    await azurirajProfil({ daniTjedno: 6 }, true, 'ppl6');
    await azurirajProfil({ oprema: 'doma' }, true);
    expect((await db.plan.get('aktivni'))?.splitId).toBe('ppl6');
  });
});

describe('sigurnosna kopija', () => {
  it('kopija pa vraćanje daju iste podatke', async () => {
    await zavrsiTrening(await trening());
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 85 });
    const prije = await Promise.all(db.tables.map((t) => t.toArray()));
    const kopija = procitajKopiju(await (await napraviKopiju()).text());
    await obrisiTrening((await db.treninzi.toArray())[0].id!);
    await db.mjerenja.clear();
    await vratiKopiju(kopija);
    const poslije = await Promise.all(db.tables.map((t) => t.toArray()));
    // The restored profile remembers the backup it came from; everything else is exactly as before.
    const profil = db.tables.findIndex((t) => t.name === 'profil');
    expect(poslije[profil][0].zadnjaKopija).toBe(kopija.napravljena);
    poslije[profil] = poslije[profil].map(({ zadnjaKopija: _, ...p }) => p);
    expect(poslije).toEqual(prije);
  });

  it('kriva datoteka se odbije prije nego išta obriše', () => {
    expect(() => procitajKopiju('nije json')).toThrow('nije datoteka');
    expect(() => procitajKopiju('{"aplikacija":"drugo","podaci":{}}')).toThrow('nije sigurnosna kopija');
    expect(() => procitajKopiju('{"aplikacija":"rangiraj","verzija":99,"podaci":{}}')).toThrow('novije verzije');
    expect(() => procitajKopiju('{"aplikacija":"rangiraj","verzija":1,"podaci":{"profil":[]}}')).toThrow('oštećena');
  });
});

describe('više mjesta i trup doma', () => {
  beforeEach(async () => {
    await azurirajProfil({ drugoMjesto: 'doma', trupDoma: true }, true);
  });

  /** The home core session, started some minutes ago, with one plank. */
  async function trup(minuta = 12): Promise<number> {
    const id = await zapocniTrening('trup');
    await db.treninzi.update(id, { datum: new Date(Date.now() - minuta * 60000).toISOString() });
    await spremiSeriju({ treningId: id, vjezbaId: 'plank', redni: 1, sekunde: 40, zagrijavanje: false });
    return id;
  }

  it('trup doma daje 20 XP jednom dnevno i ne broji se kao trening tjedna', async () => {
    const prvi = await trup();
    expect((await db.treninzi.get(prvi))?.vrsta).toBe('trup');
    await zavrsiTrening(prvi);
    expect((await db.treninzi.get(prvi))?.xp).toBe(20);
    const drugi = await trup();
    await zavrsiTrening(drugi);
    expect((await db.treninzi.get(drugi))?.xp).toBe(0);
    // Two workouts are the week's goal here; core sessions never fill it.
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(0);
    const p = (await ucitajPodatke())!;
    expect(izracunajPregled(p).ovajTjedan).toBe(1);
    await zavrsiTrening(await trening(1));
    expect(await xpTipa('tjedni_cilj')).toBe(1);
  });

  it('dan doma ima kućne vježbe i pamti mjesto, a rotacija dana ostaje ista', async () => {
    const id = await zapocniTrening(0, 'doma');
    const t = (await db.treninzi.get(id))!;
    expect(t.mjesto).toBe('doma');
    const p = (await ucitajPodatke())!;
    expect(t.danNaziv).toBe(p.plan!.dani[0].naziv);
    expect(t.vjezbe.every((x) => ['bucice', 'bez', 'kettlebell'].includes(p.vjezbe.get(x.vjezbaId)!.oprema))).toBe(true);
    await spremiSeriju({ treningId: id, vjezbaId: t.vjezbe[0].vjezbaId, redni: 1, kg: 20, ponavljanja: 10, zagrijavanje: false });
    await zavrsiTrening(id);
    expect(izracunajPregled((await ucitajPodatke())!).sljedeciDan).toBe(1);
  });
});

describe('ručno uređen plan', () => {
  it('sprema se s oznakom, tjedni cilj prati broj dana, zamjene idu u profil', async () => {
    const plan = (await db.plan.get('aktivni'))!;
    const dani = [plan.dani[0], plan.dani[1], { naziv: 'Treći', vjezbe: [{ vjezbaId: 'bench', serije: 4, repMin: 5, repMax: 8 }] }];
    await spremiPlan({ ...plan, dani }, { bucice_ravna: 'bench' });
    expect((await db.plan.get('aktivni'))?.uredjen).toBe(true);
    const profil = (await db.profil.get('ja'))!;
    expect(profil.daniTjedno).toBe(3);
    expect(profil.zamjene).toEqual({ bucice_ravna: 'bench' });
    // Building the plan again drops the hand edits but keeps the swap.
    await azurirajProfil({ cilj: 'snaga' }, true);
    expect((await db.plan.get('aktivni'))?.uredjen).toBeUndefined();
  });

  it('sakriveni savjet se pamti jednom', async () => {
    await sakrijSavjet('goblet_cucanj');
    await sakrijSavjet('goblet_cucanj');
    expect((await db.profil.get('ja'))?.skriveniSavjeti).toEqual(['goblet_cucanj']);
  });
});

describe('spojene vježbe', () => {
  it('stari id zgibova s pomoći postane zgibovi svugdje, i dvaput je isto kao jednom', async () => {
    const id = await zapocniTrening(null);
    await db.treninzi.update(id, { vjezbe: [{ vjezbaId: 'zgibovi_pomoc', serije: 3, repMin: 6, repMax: 10 }] });
    await spremiSeriju({ treningId: id, vjezbaId: 'zgibovi_pomoc', redni: 1, ponavljanja: 8, pomoc: 15, zagrijavanje: false });
    const plan = (await db.plan.get('aktivni'))!;
    await db.plan.put({ ...plan, dani: [{ naziv: 'Pull', vjezbe: [{ vjezbaId: 'zgibovi_pomoc', serije: 3, repMin: 6, repMax: 10 }, { vjezbaId: 'zgibovi', serije: 3, repMin: 6, repMax: 10 }] }] });
    await db.profil.update('ja', { zamjene: { lat_pull: 'zgibovi_pomoc' }, skriveniSavjeti: ['zgibovi_pomoc'] });
    await popraviSpojeneVjezbe();
    await popraviSpojeneVjezbe();
    expect((await db.serije.toArray()).map((s) => s.vjezbaId)).toEqual(['zgibovi']);
    expect((await db.treninzi.get(id))?.vjezbe.map((x) => x.vjezbaId)).toEqual(['zgibovi']);
    expect((await db.plan.get('aktivni'))?.dani[0].vjezbe.map((x) => x.vjezbaId)).toEqual(['zgibovi']);
    const profil = (await db.profil.get('ja'))!;
    expect(profil.zamjene).toEqual({ lat_pull: 'zgibovi' });
    expect(profil.skriveniSavjeti).toEqual(['zgibovi']);
  });
});
