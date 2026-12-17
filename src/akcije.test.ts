import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  azurirajProfil, dodajMjerenje, dodajTest, napraviKopiju, obrisiMjerenje, obrisiTest, obrisiTrening, obrisiVlastituVjezbu, ocijeniNaporom, odbijManjiSplit, popraviSpojeneVjezbe, postaviMaks, sakrijSavjet, spremiBiljesku, spremiPlan, spremiProfilIPlan, spremiSeriju, spremiVlastituVjezbu, uvezi, uveziPlan, vratiKopiju, zamijeniUPlanu, zapocniOporavak, zapocniProgram, zapocniTrening, zavrsiTrening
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

describe('rest day', () => {
  it('an activity of your own: a 30-minute treadmill run scores the recovery bit and its minutes, and is no workout', async () => {
    const id = await zapocniOporavak('treadmill_running');
    const t = await db.treninzi.get(id);
    expect([t!.vrsta, t!.danNaziv, t!.vjezbe[0].repMin]).toEqual(['oporavak', 'Running (Treadmill)', 20 * 60]);
    await spremiSeriju({ treningId: id, vjezbaId: 'treadmill_running', redni: 1, sekunde: 30 * 60, zagrijavanje: false });
    await zavrsiTrening(id);
    // 15 for moving on a rest day, and 6 effective sets (one per 5 minutes) × 6.
    expect((await db.treninzi.get(id))!.xp).toBe(15 + 36);
    expect(await xpTipa('trening')).toBe(0);
  });
});

describe('workout', () => {
  it('a double Start opens only one workout', async () => {
    const [a, b] = await Promise.all([zapocniTrening(0), zapocniTrening(0)]);
    expect(a).toBe(b);
    expect((await db.treninzi.toArray()).filter((t) => !t.zavrseno)).toHaveLength(1);
  });

  it('a double Finish scores only once', async () => {
    const id = await trening();
    await Promise.all([zavrsiTrening(id), zavrsiTrening(id)]);
    expect(await xpTipa('trening')).toBe(1);
    // Once: 30 for the plan workout and the work of its one set, stored once.
    const xp = (await db.xp.toArray()).filter((x) => x.treningId === id).reduce((a, x) => a + x.xp, 0);
    expect((await db.treninzi.get(id))?.xp).toBe(xp);
    expect(xp).toBeGreaterThan(30);
    expect(xp).toBeLessThan(40);
  });

  it('the weekly bonus comes once, and again if the workout with the bonus is deleted', async () => {
    await zavrsiTrening(await trening());
    const drugi = await trening(1);
    await zavrsiTrening(drugi);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
    await obrisiTrening(drugi);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
  });

  it('a short workout without points does not count for the weekly goal, nor use up the bonus', async () => {
    await zavrsiTrening(await trening());
    await zavrsiTrening(await trening(1, 80, 10));
    expect(await xpTipa('tjedni_cilj')).toBe(0);
    await zavrsiTrening(await trening());
    expect(await xpTipa('tjedni_cilj')).toBe(1);
  });

  it('the next day is the one after the last one done', async () => {
    await zavrsiTrening(await trening(1));
    const p = (await ucitajPodatke())!;
    expect(izracunajPregled(p).sljedeciDan).toBe(2 % p.plan!.dani.length);
  });

  it('deleting a workout also deletes the badges it earned', async () => {
    const id = await trening();
    await zavrsiTrening(id);
    expect((await db.znacke.get('prvi_trening'))?.treningId).toBe(id);
    await obrisiTrening(id);
    expect(await db.znacke.get('prvi_trening')).toBeUndefined();
    expect(await db.serije.count()).toBe(0);
    expect(await db.xp.count()).toBe(0);
  });
});

describe('measurements and tests', () => {
  const sada = () => new Date().toISOString();

  it('a measurement and a test earn XP at most once a week', async () => {
    await dodajMjerenje({ datum: sada(), kg: 85 });
    await dodajMjerenje({ datum: sada(), kg: 84 });
    await dodajTest({ datum: sada(), tip: 'sklekovi', vrijednost: 30 });
    await dodajTest({ datum: sada(), tip: 'sklekovi', vrijednost: 31 });
    expect(await xpTipa('mjerenje')).toBe(1);
    expect(await xpTipa('test')).toBe(1);
  });

  it('points stay while the week has an entry, and go with the last one', async () => {
    await dodajMjerenje({ datum: sada(), kg: 85 });
    await dodajMjerenje({ datum: sada(), kg: 84 });
    const [prvo, drugo] = await db.mjerenja.toArray();
    await obrisiMjerenje(prvo);
    expect(await xpTipa('mjerenje')).toBe(1);
    await obrisiMjerenje(drugo);
    expect(await xpTipa('mjerenje')).toBe(0);
  });

  it('deleting a mistyped test also takes back the badge', async () => {
    await dodajTest({ datum: sada(), tip: '5km', vrijednost: 21 * 60 + 30 });
    expect(await db.znacke.get('5km_25')).toBeDefined();
    await obrisiTest((await db.testovi.toArray())[0]);
    expect(await db.znacke.get('5km_25')).toBeUndefined();
    expect(await xpTipa('test')).toBe(0);
  });
});

describe('import', () => {
  const datoteka = {
    izvor: 'Hevy' as const,
    treninzi: [{
      naziv: 'Push', datum: new Date('2026-11-10T18:00:00'), trajanjeMin: 60,
      serije: [{ vjezba: 'Bench Press (Barbell)', kg: 70, ponavljanja: 6, zagrijavanje: false }, { vjezba: 'Neka sprava', kg: 30, ponavljanja: 12, zagrijavanje: false }]
    }]
  };

  it('the same import twice, even at once, does not duplicate history', async () => {
    const [a, b] = await Promise.all([uvezi(datoteka), uvezi(datoteka)]);
    expect(a.treninga + b.treninga).toBe(1);
    expect(await db.treninzi.count()).toBe(1);
    expect(await db.serije.count()).toBe(2);
    expect((await db.vlastiteVjezbe.toArray()).map((v) => v.naziv)).toEqual(['Neka sprava']);
  });
});

describe('importing a plan', () => {
  it('becomes the plan with its own exercises, keeps the phases, and sets the days per week', async () => {
    const plan = await db.plan.get('aktivni');
    await db.plan.put({ ...plan!, faze: [{ naziv: 'Volume', tjedana: 4 }] });
    const nova = { id: 'v_sled_drag', naziv: 'Sled drag', kategorija: 'ostalo' as const, tip: 'kg' as const, oprema: 'bez' as const, opterecuje: [], standard: null, faktor: 1, vlastita: true };
    const dani = ['A', 'B', 'C'].map((naziv) => ({ naziv, vjezbe: [{ vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 10 }, { vjezbaId: 'v_sled_drag', serije: 2, repMin: 8, repMax: 12 }] }));
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach plan', dani }, [nova]);
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach plan', dani }, [nova]);
    const spremljen = await db.plan.get('aktivni');
    expect(spremljen).toMatchObject({ splitId: 'uvezeno', splitNaziv: 'Coach plan', uredjen: true, faze: [{ naziv: 'Volume', tjedana: 4 }] });
    expect(spremljen?.pocetak).toBeTruthy();
    expect(await db.vlastiteVjezbe.toArray()).toMatchObject([{ id: 'v_sled_drag', vlastita: true }]);
    expect((await db.profil.get('ja'))?.daniTjedno).toBe(3);
    const id = await zapocniTrening(1);
    expect((await db.treninzi.get(id))?.vjezbe.map((v) => v.vjezbaId)).toEqual(['bench', 'v_sled_drag']);
  });

  it('from the first questions, saves the profile with it in one step', async () => {
    const profil = { ...(await db.profil.get('ja'))!, daniTjedno: 5 };
    await db.profil.clear();
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Mine', dani: [{ naziv: 'A', vjezbe: [{ vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 10 }] }] }, [], profil);
    expect(await db.profil.get('ja')).toMatchObject({ daniTjedno: 1 });
    expect(await db.plan.get('aktivni')).toMatchObject({ splitNaziv: 'Mine', uredjen: true });
  });
});

describe('swap in the plan', () => {
  const uPlanu = async (id: string) => ((await db.plan.get('aktivni'))?.dani ?? []).some((d) => d.vjezbe.some((x) => x.vjezbaId === id));

  it('a swap stays when the plan is rebuilt, and can be changed and undone', async () => {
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

  it('deleting a custom exercise in the plan brings back the original', async () => {
    await spremiVlastituVjezbu({ id: 'v_moj_potisak', naziv: 'Moj potisak', kategorija: 'potisak', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    await zamijeniUPlanu('bucice_ravna', 'v_moj_potisak');
    expect(await uPlanu('v_moj_potisak')).toBe(true);
    expect(await obrisiVlastituVjezbu('v_moj_potisak')).toBe(true);
    expect(await uPlanu('bucice_ravna')).toBe(true);
    expect((await db.profil.get('ja'))?.zamjene).toEqual({});
  });

  it('changing equipment keeps the chosen split', async () => {
    await azurirajProfil({ daniTjedno: 6 }, true, 'ppl6');
    await azurirajProfil({ oprema: 'doma' }, true);
    expect((await db.plan.get('aktivni'))?.splitId).toBe('ppl6');
  });
});

describe('backup', () => {
  it('backup then restore gives the same data', async () => {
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

  it('a wrong file is rejected before anything is deleted', () => {
    expect(() => procitajKopiju('not json')).toThrow('isn\'t a backup file');
    expect(() => procitajKopiju('{"aplikacija":"drugo","podaci":{}}')).toThrow('isn\'t a backup from this app');
    expect(() => procitajKopiju('{"aplikacija":"rangiraj","verzija":99,"podaci":{}}')).toThrow('newer version');
    expect(() => procitajKopiju('{"aplikacija":"rangiraj","verzija":1,"podaci":{"profil":[]}}')).toThrow('damaged');
  });
});

describe('more places and core at home', () => {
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

  it('core at home earns 20 XP once a day and does not count as a workout of the week', async () => {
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

  it('a day at home has home exercises and remembers the place, and the day rotation stays the same', async () => {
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

describe('hand-edited plan', () => {
  it('is saved with a flag, the weekly goal follows the number of days, swaps go into the profile', async () => {
    const plan = (await db.plan.get('aktivni'))!;
    const dani = [plan.dani[0], plan.dani[1], { naziv: 'Third', vjezbe: [{ vjezbaId: 'bench', serije: 4, repMin: 5, repMax: 8 }] }];
    await spremiPlan({ ...plan, dani }, { bucice_ravna: 'bench' });
    expect((await db.plan.get('aktivni'))?.uredjen).toBe(true);
    const profil = (await db.profil.get('ja'))!;
    expect(profil.daniTjedno).toBe(3);
    expect(profil.zamjene).toEqual({ bucice_ravna: 'bench' });
    // Building the plan again drops the hand edits but keeps the swap.
    await azurirajProfil({ cilj: 'snaga' }, true);
    expect((await db.plan.get('aktivni'))?.uredjen).toBeUndefined();
  });

  it('a hidden tip is stored once', async () => {
    await sakrijSavjet('goblet_cucanj');
    await sakrijSavjet('goblet_cucanj');
    expect((await db.profil.get('ja'))?.skriveniSavjeti).toEqual(['goblet_cucanj']);
  });
});

describe('merged exercises', () => {
  it('the old assisted pull-up id becomes zgibovi everywhere, and twice is the same as once', async () => {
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

describe('programs, phases and percentages', () => {
  it('a program becomes the plan, sets the days per week, and keeps them through edits and rebuilds', async () => {
    await zapocniProgram('reddit_ppl');
    let plan = (await db.plan.get('aktivni'))!;
    expect(plan.programId).toBe('reddit_ppl');
    expect(plan.dani.map((d) => d.naziv)).toEqual(['Pull', 'Push', 'Legs']);
    expect((await db.profil.get('ja'))?.daniTjedno).toBe(6);
    await spremiPlan(plan, {});
    expect((await db.profil.get('ja'))?.daniTjedno).toBe(6);
    // A new place rebuilds the same program with that equipment, keeping its start date.
    const pocetak = plan.pocetak;
    await azurirajProfil({ oprema: 'doma' }, true);
    plan = (await db.plan.get('aktivni'))!;
    expect(plan.programId).toBe('reddit_ppl');
    expect(plan.pocetak).toBe(pocetak);
  });

  it('a workout takes this week of the wave, with the per-set percentages', async () => {
    await zapocniProgram('bbb');
    const plan = (await db.plan.get('aktivni'))!;
    // Three weeks in: the 5/3/1 week.
    await db.plan.put({ ...plan, pocetak: new Date(Date.now() - 15 * 864e5).toISOString() });
    const id = await zapocniTrening(2);
    const t = (await db.treninzi.get(id))!;
    expect(t.vjezbe[0].setovi?.map((x) => [x.posto, x.ponavljanja])).toEqual([[67.5, 5], [76.5, 3], [85.5, 1]]);
    expect(t.vjezbe[0].amrap).toBe(true);
    expect(t.vjezbe[0].tjedni).toBeUndefined();
    expect(t.tjedan).toBe(3);
  });

  it('a deload week halves the sets, and a rebuild keeps the phases', async () => {
    const plan = (await db.plan.get('aktivni'))!;
    await db.plan.put({ ...plan, faze: [{ naziv: 'Build', tjedana: 3 }, { naziv: 'Deload', tjedana: 1, serije: 0.5 }], pocetak: new Date(Date.now() - 22 * 864e5).toISOString() });
    const id = await zapocniTrening(0);
    const t = (await db.treninzi.get(id))!;
    expect(t.faza).toBe('Deload');
    expect(t.vjezbe.map((x) => x.serije)).toEqual(plan.dani[0].vjezbe.map((x) => Math.max(1, Math.round(x.serije * 0.5))));
    await azurirajProfil({ cilj: 'snaga' }, true);
    expect((await db.plan.get('aktivni'))?.faze?.map((f) => f.naziv)).toEqual(['Build', 'Deload']);
  });

  it('1RM, notes and RIR or RPE ratings are stored, and a rating sets the feel the progression reads', async () => {
    await postaviMaks('bench', 100);
    await spremiBiljesku('bench', '  Seat 4  ');
    expect((await db.profil.get('ja'))?.maksimumi).toEqual({ bench: 100 });
    expect((await db.profil.get('ja'))?.biljeske).toEqual({ bench: 'Seat 4' });
    await postaviMaks('bench', undefined);
    await spremiBiljesku('bench', '');
    expect((await db.profil.get('ja'))?.maksimumi).toEqual({});
    expect((await db.profil.get('ja'))?.biljeske).toEqual({});
    const sid = await spremiSeriju({ treningId: await zapocniTrening(0), vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 5, zagrijavanje: false });
    await ocijeniNaporom(sid, { rir: 0 });
    expect(await db.serije.get(sid)).toMatchObject({ rir: 0, ocjena: 'tesko' });
    await ocijeniNaporom(sid, { rpe: 7 });
    expect(await db.serije.get(sid)).toMatchObject({ rpe: 7, ocjena: 'lako' });
    expect((await db.serije.get(sid))?.rir).toBeUndefined();
  });
});

describe('fewer days suggestion', () => {
  const staro = '2026-01-01T00:00:00.000Z';
  it('counts weeks again after the days per week change, or after it is turned down', async () => {
    const dani = (await db.profil.get('ja'))!.daniTjedno;
    await db.profil.update('ja', { splitBrojiOd: staro });
    await azurirajProfil({ daniTjedno: dani, cilj: 'snaga' });
    expect((await db.profil.get('ja'))?.splitBrojiOd).toBe(staro);
    await azurirajProfil({ daniTjedno: dani === 4 ? 3 : 4 }, true, dani === 4 ? 'fb3' : 'ul4');
    expect((await db.profil.get('ja'))?.splitBrojiOd).not.toBe(staro);
    expect((await db.plan.get('aktivni'))?.splitId).toBe(dani === 4 ? 'fb3' : 'ul4');

    await db.profil.update('ja', { splitBrojiOd: staro });
    const plan = (await db.plan.get('aktivni'))!;
    await spremiPlan({ ...plan, dani: plan.dani.slice(0, 2) }, {});
    expect((await db.profil.get('ja'))).toMatchObject({ daniTjedno: 2 });
    expect((await db.profil.get('ja'))?.splitBrojiOd).not.toBe(staro);

    await db.profil.update('ja', { splitBrojiOd: staro });
    await odbijManjiSplit();
    expect((await db.profil.get('ja'))?.splitBrojiOd).not.toBe(staro);
  });
});
