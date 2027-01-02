import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ispraviTrening, iskljuciVjezbu, sadrzajKopije, azurirajTrening, promijeniSerije, promijeniSpravu, upisiProsliTrening, vratiVjezbu, zamijeniVjezbu } from './akcije';
import {
  azurirajProfil, dodajMjerenje, dodajTest, napraviKopiju, obrisiMjerenje, obrisiTest, obrisiTrening, obrisiVlastituVjezbu, odbijManjiSplit, popraviSpojeneVjezbe, postaviMaks, sakrijSavjet, spremiBiljesku, spremiPlan, spremiProfilIPlan, spremiSeriju, spremiVlastituVjezbu, uvezi, ponistiPlan, postaviPlan, uveziPlan, vratiKopiju, zamijeniDanPlana, zamijeniUPlanu, zapocniGotovTrening, zapocniOporavak, zapocniTrening, zavrsiTrening
} from './akcije';
import { db } from './db';
import { VJEZBE } from './data/vjezbe';
import { danZaMjesto } from './lib/plan';
import { planIzPrograma, PROGRAMI } from './lib/programi';
import { rangoviMisica } from './lib/misicniRang';
import { godinaZaZnacku } from './lib/trofej';
import { nadjiZnacku, razinaZnacke } from './lib/znacke';
import { procitajKopiju } from './lib/kopija';
import { serijePoMisicu } from './lib/volumen';
import { izracunajPregled, praviTreninzi, ucitajPodatke, ulazRanga } from './stanje';
import type { Misic, Profil } from './types';
import { poljaNapora } from './lib/rpe';

/** A program from the library made the plan, as Change plan does it. */
const zapocniProgram = async (id: string, dani?: number[]) => postaviPlan(planIzPrograma(PROGRAMI.find((x) => x.id === id)!, (await db.profil.get('ja'))!, await db.vlastiteVjezbe.toArray()), dani);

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

  it('a finished workout is never on the phone without the badges it earned', async () => {
    const id = await trening();
    // Reads over and over, like the screen that opens right after Finish, and stops at the first look that has it finished.
    const prviPogled = async () => {
      for (;;) {
        const [t, z] = await db.transaction('r', db.treninzi, db.znacke, () => Promise.all([db.treninzi.get(id), db.znacke.toArray()]));
        if (t?.zavrseno) return z.filter((x) => x.treningId === id).map((x) => x.id).sort();
      }
    };
    const [vidio] = await Promise.all([prviPogled(), zavrsiTrening(id)]);
    expect(vidio).toEqual((await db.znacke.toArray()).filter((x) => x.treningId === id).map((x) => x.id).sort());
    expect(vidio.length).toBeGreaterThan(0);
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

  it('an own exercise made for the rotator cuff, before it joined the rear delts, still opens there', async () => {
    await db.vlastiteVjezbe.put({ id: 'v_cuff', naziv: 'Cuff thing', kategorija: 'ostalo', misic: 'rotatori' as Misic, tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    const p = (await ucitajPodatke())!;
    expect(p.vlastite.find((v) => v.id === 'v_cuff')?.misic).toBe('straznje_rame');
    expect(p.vjezbe.get('v_cuff')?.misic).toBe('straznje_rame');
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

describe('cardio timed on a watch and typed in afterwards', () => {
  /** Opened two minutes ago, with a run typed in just now. */
  const trcanje = async (sekunde: number | undefined, metara?: number) => {
    const id = await zapocniTrening(0);
    await db.treninzi.update(id, { datum: new Date(Date.now() - 2 * 60000).toISOString(), bezPripreme: true });
    await spremiSeriju({ treningId: id, vjezbaId: 'running', redni: 1, sekunde, metara, zagrijavanje: false });
    await zavrsiTrening(id);
    return id;
  };
  const stanje = async (id: number) => {
    const t = (await db.treninzi.get(id))!;
    return [Math.round((Date.parse(t.zavrseno!) - Date.parse(t.datum)) / 60000), (t.xp ?? 0) > 0, praviTreninzi((await ucitajPodatke())!).length];
  };
  it('is a workout as long as the run, with its points', async () => {
    expect(await stanje(await trcanje(45 * 60))).toEqual([45, true, 1]);
  });
  it('by the distance alone too', async () => {
    expect((await stanje(await trcanje(undefined, 5000))).slice(1)).toEqual([true, 1]);
  });
  it('a short one is still a short one', async () => {
    expect(await stanje(await trcanje(8 * 60))).toEqual([8, false, 0]);
  });
  it('a time corrected later changes how long it was, both ways', async () => {
    const id = await trcanje(10 * 60);
    const s = (await db.serije.toArray())[0];
    await ispraviTrening(id, [{ ...s, sekunde: 100 * 60 }]);
    expect(await stanje(id)).toEqual([100, true, 1]);
    await ispraviTrening(id, [{ ...s, sekunde: 30 * 60 }]);
    expect(await stanje(id)).toEqual([30, true, 1]);
  });
  it('a workout done in the app keeps its own time', async () => {
    const id = await trening();
    await spremiSeriju({ treningId: id, vjezbaId: 'running', redni: 1, sekunde: 20 * 60, zagrijavanje: false });
    await zavrsiTrening(id);
    expect((await stanje(id))[0]).toBe(40);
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

describe('a short workout from another app', () => {
  it('counts for the week and the streak, whatever length that app gave it', async () => {
    await uvezi({ izvor: 'Strong', treninzi: [{ naziv: 'Abs', datum: new Date('2026-12-08T18:00:00'), trajanjeMin: 9, serije: [{ vjezba: 'Crunch', ponavljanja: 20, zagrijavanje: false }] }] });
    const pr = izracunajPregled((await ucitajPodatke())!);
    expect([pr.ovajTjedan, pr.niz, pr.kontekstZnacki.brojTreninga]).toEqual([1, 1, 1]);
  });
});

describe('what an import is counted by', () => {
  it('sets logged by reps stay reps, and warm-ups are not planned sets', async () => {
    const s = (vjezba: string, x: object) => ({ vjezba, zagrijavanje: false, ...x });
    await uvezi({ izvor: 'Hevy', treninzi: [{ naziv: 'Full', datum: new Date('2026-12-08T18:00:00'), trajanjeMin: 50, serije: [
      s('Bench Press (Barbell)', { kg: 40, ponavljanja: 10, zagrijavanje: true }), s('Bench Press (Barbell)', { kg: 80, ponavljanja: 12 }), s('Bench Press (Barbell)', { kg: 80, ponavljanja: 12 }),
      s('Mountain Climber', { ponavljanja: 30 }), s('Plank', { sekunde: 60 })
    ] }] });
    const t = (await db.treninzi.toArray())[0];
    expect(t.vjezbe.map((x) => [x.vjezbaId, x.serije])).toEqual([['bench', 2], ['v_mountain_climber', 1], ['plank', 1]]);
    expect(await db.vlastiteVjezbe.toArray()).toMatchObject([{ naziv: 'Mountain Climber', tip: 'ponavljanja' }]);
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
    expect(await obrisiVlastituVjezbu('v_moj_potisak')).toBeNull();
    expect(await uPlanu('bucice_ravna')).toBe(true);
    expect((await db.profil.get('ja'))?.zamjene).toEqual({});
  });

  it('changing equipment keeps the chosen split', async () => {
    await azurirajProfil({ daniTjedno: 6 }, true, 'ppl6');
    await azurirajProfil({ oprema: 'doma' }, true);
    expect((await db.plan.get('aktivni'))?.splitId).toBe('ppl6');
  });
});

describe('the weekly bonus', () => {
  it('a workout that ends after midnight on Sunday does not use up next week\'s bonus', async () => {
    const odradi = async (kada: string) => {
      vi.setSystemTime(new Date(kada));
      await zavrsiTrening(await trening());
    };
    await odradi('2026-12-11T18:00:00');
    await odradi('2026-12-14T00:20:00'); // started Sunday 23:40: the second of that week
    await odradi('2026-12-15T18:00:00');
    await odradi('2026-12-17T18:00:00');
    expect(await xpTipa('tjedni_cilj')).toBe(2);
    vi.setSystemTime(new Date('2026-12-09T12:00:00'));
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
    await db.treninzi.update(id, { datum: new Date(Date.now() - 40 * 60000).toISOString() });
    await zavrsiTrening(id);
    expect(izracunajPregled((await ucitajPodatke())!).sljedeciDan).toBe(1);
  });
});

describe('the second place', () => {
  const doma = async () => {
    const id = await zapocniTrening(1, 'doma');
    const t = (await db.treninzi.get(id))!;
    const { vjezbe } = (await ucitajPodatke())!;
    return { id, t, oprema: t.vjezbe.map((x) => vjezbe.get(x.vjezbaId)!.oprema) };
  };

  it('a program at home keeps its day, with that equipment, and the days go on in order', async () => {
    await zapocniProgram('reddit_ppl');
    const { id, t, oprema } = await doma();
    expect([t.danNaziv, t.mjesto]).toEqual(['Push', 'doma']);
    expect(t.vjezbe.length).toBeGreaterThan(3);
    expect(oprema.filter((o) => !['bucice', 'bez', 'kettlebell'].includes(o))).toEqual([]);
    await spremiSeriju({ treningId: id, vjezbaId: t.vjezbe[0].vjezbaId, redni: 1, kg: 20, ponavljanja: 10, zagrijavanje: false });
    await db.treninzi.update(id, { datum: new Date(Date.now() - 40 * 60000).toISOString() });
    await zavrsiTrening(id);
    expect(izracunajPregled((await ucitajPodatke())!).sljedeciDan).toBe(2);
  });

  it('every day of every program is still a whole workout at home and without equipment', () => {
    const prazni: string[] = [];
    for (const program of PROGRAMI) {
      const plan = planIzPrograma(program, profil, []);
      for (const mjesto of ['doma', 'bez'] as const) for (const [i, d] of plan.dani.entries()) {
        const tamo = danZaMjesto(plan, i, profil, [], mjesto)!;
        if (tamo.naziv !== d.naziv || tamo.vjezbe.length < d.vjezbe.length - 1) prazni.push(`${program.id} ${mjesto} ${d.naziv}: ${d.vjezbe.length} -> ${tamo.vjezbe.length}`);
        // Percentages of a maximum only where there is a weight to work them out for.
        if (tamo.vjezbe.some((x) => (x.posto || x.tjedni) && VJEZBE.find((v) => v.id === x.vjezbaId)!.tip !== 'kg')) prazni.push(`${program.id} ${mjesto} ${d.naziv}: % without a weight`);
      }
    }
    expect(prazni).toEqual([]);
  });

  it('a big lift is replaced by a big lift: a pull-up at home by a row, not by a pullover', () => {
    const dan = { naziv: 'Pull', vjezbe: ['zgibovi', 'bench', 'lateralno_sprava', 'cable_curl', 'cucanj'].map((vjezbaId) => ({ vjezbaId, serije: 3, repMin: 6, repMax: 10 })) };
    const tamo = danZaMjesto({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Mine', uredjen: true, dani: [dan] }, 0, profil, [], 'doma')!;
    expect(tamo.vjezbe.map((x) => x.vjezbaId)).toEqual(['veslanje_bucica', 'bucice_ravna', 'lateralno', 'biceps', 'squat_dumbbell']);
  });

  it('a plan of your own is done exercise by exercise: what home can do stays, the rest gets a stand-in for the same muscle', async () => {
    const pv = (vjezbaId: string, serije: number, uz = false) => ({ vjezbaId, serije, repMin: 6, repMax: 9, ...(uz ? { uz } : {}) });
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach', dani: [
      { naziv: 'Friday A', vjezbe: [pv('bench', 4)] }, { naziv: 'Friday B', vjezbe: [pv('bench', 5), pv('sklekovi', 2), pv('leg_press', 4), pv('biceps', 3, true)] }
    ] }, []);
    const { t, oprema } = await doma();
    expect(t.danNaziv).toBe('Friday B');
    expect(t.vjezbe.map((x) => x.serije)).toEqual([5, 2, 4, 3]);
    expect([t.vjezbe[1].vjezbaId, t.vjezbe[3].vjezbaId, t.vjezbe[3].uz]).toEqual(['sklekovi', 'biceps', true]);
    expect(oprema.filter((o) => !['bucice', 'bez', 'kettlebell'].includes(o))).toEqual([]);
    expect(new Set(t.vjezbe.map((x) => x.vjezbaId)).size).toBe(4);
  });
});

describe('swapping an exercise in the middle of it', () => {
  const pocni = async (vjezbe: { vjezbaId: string; serije: number; uz?: boolean; dropset?: boolean }[], bench: number) => {
    const id = await zapocniTrening(null);
    await db.treninzi.update(id, { vjezbe: vjezbe.map((x) => ({ repMin: 6, repMax: 10, ...x })) });
    for (let i = 0; i < bench; i++) await spremiSeriju({ treningId: id, vjezbaId: 'bench', redni: i + 1, kg: 80, ponavljanja: 8, zagrijavanje: false });
    return id;
  };
  const sto = async (id: number) => (await db.treninzi.get(id))!.vjezbe.map((x) => [x.vjezbaId, x.serije, !!x.uz, !!x.dropset]);

  it('nothing done yet: the new one simply takes its place', async () => {
    const id = await pocni([{ vjezbaId: 'bench', serije: 4 }, { vjezbaId: 'biceps', serije: 3 }], 0);
    expect(await zamijeniVjezbu(id, 0, 'bench', 'sprava_prsa')).toBe(0);
    expect(await sto(id)).toEqual([['sprava_prsa', 4, false, false], ['biceps', 3, false, false]]);
  });

  it('two sets done: they stay with the old one, the new one takes the other two, and the score still counts four', async () => {
    const id = await pocni([{ vjezbaId: 'bench', serije: 4, dropset: true }, { vjezbaId: 'biceps', serije: 3, uz: true }], 2);
    // Tapped twice, it's still one swap.
    expect(await Promise.all([zamijeniVjezbu(id, 0, 'bench', 'sprava_prsa'), zamijeniVjezbu(id, 0, 'bench', 'sprava_prsa')])).toEqual([1, 1]);
    expect(await sto(id)).toEqual([['bench', 2, false, false], ['sprava_prsa', 2, false, true], ['biceps', 3, true, false]]);
    // What was planned is remembered, so next time two sets of four don't read as everything done.
    await promijeniSerije(id, 0, 1, 2);
    expect((await db.treninzi.get(id))!.vjezbe.map((x) => x.planirano)).toEqual([4, 4, undefined]);
  });
});

describe('another machine today', () => {
  it('marks the exercise and its sets so far, and back again; the other exercises and a swap stay out of it', async () => {
    const id = await zapocniTrening(null);
    await db.treninzi.update(id, { vjezbe: ['lat_pull', 'bench'].map((vjezbaId) => ({ vjezbaId, serije: 3, repMin: 8, repMax: 12 })) });
    for (const vjezbaId of ['lat_pull', 'bench']) await spremiSeriju({ treningId: id, vjezbaId, redni: 1, kg: 60, ponavljanja: 8, zagrijavanje: false });
    const sto = async () => [(await db.treninzi.get(id))!.vjezbe.map((x) => [x.vjezbaId, !!x.drugaSprava]), (await db.serije.toArray()).map((s) => [s.vjezbaId, !!s.drugaSprava])];
    await promijeniSpravu(id, 0, 'lat_pull', true);
    expect(await sto()).toEqual([[['lat_pull', true], ['bench', false]], [['lat_pull', true], ['bench', false]]]);
    // Swapped for another exercise: the new one is on its usual machine, the set done stays as it was.
    await zamijeniVjezbu(id, 0, 'lat_pull', 'veslanje_kabel');
    expect((await sto())[0]).toEqual([['lat_pull', true], ['veslanje_kabel', false], ['bench', false]]);
    // The list has moved meanwhile: nothing else is marked by mistake.
    await promijeniSpravu(id, 2, 'lat_pull', false);
    expect((await sto())[1]).toEqual([['lat_pull', true], ['bench', false]]);
    await promijeniSpravu(id, 0, 'lat_pull', false);
    expect((await sto())[1]).toEqual([['lat_pull', false], ['bench', false]]);
  });
});

describe('an exercise I don\'t want', () => {
  const pv = (vjezbaId: string, serije = 3) => ({ vjezbaId, serije, repMin: 6, repMax: 9 });
  const vjezbe = async (dan: number) => (await db.plan.get('aktivni'))!.dani[dan].vjezbe;
  beforeEach(() => uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach', dani: [
    { naziv: 'A', vjezbe: [pv('bench', 5), pv('biceps', 4)] }, { naziv: 'B', vjezbe: [pv('lat_pull'), pv('bench', 2)] }
  ] }, []));

  it('leaves an imported plan alone but for that exercise', async () => {
    await iskljuciVjezbu('bench');
    const [a, b] = [await vjezbe(0), await vjezbe(1)];
    expect([a.length, a[0].serije, a[0].repMin, a[1], b[0], b[1].serije]).toEqual([2, 5, 6, pv('biceps', 4), pv('lat_pull'), 2]);
    expect(a[0].vjezbaId).not.toBe('bench');
    expect((await db.plan.get('aktivni'))).toMatchObject({ splitNaziv: 'Coach', uredjen: true });
    expect((await db.profil.get('ja'))!.iskljuceneVjezbe).toEqual(['bench']);
    await vratiVjezbu('bench');
    expect(await vjezbe(0)).toEqual(a);
    expect((await db.profil.get('ja'))!.iskljuceneVjezbe).toEqual([]);
  });

  it('a swap in the plan can be undone without rebuilding it', async () => {
    await zamijeniUPlanu('bench', 'bucice_ravna');
    expect((await vjezbe(1))[1]).toMatchObject({ vjezbaId: 'bucice_ravna', serije: 2, repMin: 6 });
    await zamijeniUPlanu('bucice_ravna', 'bench');
    expect(await vjezbe(0)).toEqual([pv('bench', 5), pv('biceps', 4)]);
  });

  it('undoing a swap never takes an exercise out of a day that has both', async () => {
    const plan = (await db.plan.get('aktivni'))!;
    await spremiPlan({ ...plan, dani: [{ naziv: 'A', vjezbe: [pv('bucice_ravna'), pv('biceps')] }, { naziv: 'B', vjezbe: [pv('bench'), pv('bucice_ravna')] }] }, { bench: 'bucice_ravna' });
    await zamijeniUPlanu('bucice_ravna', 'bench');
    expect([(await vjezbe(0)).map((x) => x.vjezbaId), (await vjezbe(1)).map((x) => x.vjezbaId)]).toEqual([['bench', 'biceps'], ['bench', 'bucice_ravna']]);
  });

  it('one of my own that the plan uses can\'t be deleted from under it', async () => {
    await spremiVlastituVjezbu({ id: 'v_moja', naziv: 'Moja', kategorija: 'potisak', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    const plan = (await db.plan.get('aktivni'))!;
    await spremiPlan({ ...plan, dani: [{ naziv: 'A', vjezbe: [pv('v_moja')] }, plan.dani[1]] }, {});
    expect(await obrisiVlastituVjezbu('v_moja')).toBe('plan');
    expect(await db.vlastiteVjezbe.count()).toBe(1);
    await spremiPlan({ ...plan, dani: [plan.dani[1]] }, {});
    expect(await obrisiVlastituVjezbu('v_moja')).toBeNull();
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

describe('neck work left the app', () => {
  it('an old workout keeps the name and its sets, but they count for no muscle and no rank', async () => {
    const id = await zapocniTrening(null);
    await spremiSeriju({ treningId: id, vjezbaId: 'neck_extension_plate', redni: 1, kg: 20, ponavljanja: 15, zagrijavanje: false });
    const p = (await ucitajPodatke())!;
    expect(p.vjezbe.get('neck_extension_plate')).toMatchObject({ naziv: 'Neck Extension (Plate)', ukinuta: true });
    expect(VJEZBE.some((v) => v.id.startsWith('neck_'))).toBe(false);
    expect(serijePoMisicu(p.serije, p.vjezbe, new Date(0))).toEqual({});
    expect(rangoviMisica(p.serije, p.vjezbe, p.profil, 80)).toEqual({});
  });

  it('an own neck exercise moves to the traps', async () => {
    await db.vlastiteVjezbe.put({ id: 'v_vrat', naziv: 'My neck curl', kategorija: 'ostalo', misic: 'vrat' as 'trapez', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    await popraviSpojeneVjezbe();
    expect((await db.vlastiteVjezbe.get('v_vrat'))?.misic).toBe('trapez');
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
    const s = { treningId: await zapocniTrening(0), vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 5, zagrijavanje: false };
    const sid = await spremiSeriju({ ...s, ...poljaNapora({ rir: 0 }) });
    expect(await db.serije.get(sid)).toMatchObject({ rir: 0, ocjena: 'tesko' });
    await spremiSeriju({ id: sid, ...s, ...poljaNapora({ rpe: 7 }) });
    expect(await db.serije.get(sid)).toMatchObject({ rpe: 7, ocjena: 'lako' });
    expect((await db.serije.get(sid))?.rir).toBeUndefined();
  });
});

describe('changing the plan', () => {
  const stanje = async () => ({ plan: (await db.plan.get('aktivni'))!, profil: (await db.profil.get('ja'))! });

  it('the replaced one is kept with its changes and weekdays, and comes back in one tap', async () => {
    await azurirajProfil({ daniTreninga: [1, 4] });
    const { plan } = await stanje();
    await spremiPlan({ ...plan, dani: plan.dani.map((d, i) => (i ? d : { ...d, vjezbe: [{ vjezbaId: 'bench', serije: 5, repMin: 5, repMax: 5 }] })) }, {});
    const moj = (await stanje()).plan;
    await zapocniProgram('reddit_ppl', [0, 1, 2, 3, 4, 5]);
    const s = await stanje();
    expect([s.plan.programId, s.profil.daniTjedno, s.profil.daniTreninga]).toEqual(['reddit_ppl', 6, [0, 1, 2, 3, 4, 5]]);
    expect(s.profil.stariPlanovi).toHaveLength(1);
    expect(s.profil.stariPlanovi![0]).toMatchObject({ dani: moj.dani, pocetak: moj.pocetak, daniTreninga: [1, 4] });
    // The league counts the days before today by the days that were set then.
    expect(s.profil.rasporedi?.map((r) => r.tjedno)).toEqual([2, 6]);
    const [stari] = s.profil.stariPlanovi!;
    await postaviPlan(stari, stari.daniTreninga);
    const n = await stanje();
    expect(n.plan.dani).toEqual(moj.dani);
    expect(n.plan).not.toHaveProperty('doKad');
    expect(n.plan).not.toHaveProperty('daniTreninga');
    expect([n.profil.daniTjedno, n.profil.daniTreninga]).toEqual([2, [1, 4]]);
    // Now the program is the earlier one, and the plan in use isn't listed twice.
    expect(n.profil.stariPlanovi!.map((x) => x.splitNaziv)).toEqual(['Push Pull Legs (Reddit)']);
  });

  it('undone at once, everything is as it was, the kept ones too', async () => {
    await zapocniProgram('phul', [0, 1, 3, 4]);
    const prije = await stanje();
    await zapocniProgram('arnold', [0, 1, 2, 3, 4, 5]);
    await ponistiPlan({ plan: prije.plan, profil: prije.profil });
    const n = await stanje();
    expect(n.plan.dani).toEqual(prije.plan.dani);
    expect([n.profil.daniTjedno, n.profil.daniTreninga, n.profil.stariPlanovi]).toEqual([4, [0, 1, 3, 4], prije.profil.stariPlanovi]);
  });

  it('five are kept, the last ones; the same plan twice is one; from the first questions none', async () => {
    for (const id of ['reddit_ppl', 'phul', 'arnold', 'phat', 'bro_split', 'gzclp', 'phul']) await zapocniProgram(id);
    expect((await stanje()).profil.stariPlanovi!.map((x) => x.programId)).toEqual(['gzclp', 'bro_split', 'phat', 'arnold', 'reddit_ppl']);
    await spremiProfilIPlan(profil);
    await postaviPlan(planIzPrograma(PROGRAMI[0], profil, []), [0, 1, 3, 4], true);
    expect((await stanje()).profil.stariPlanovi).toBeUndefined();
  });

  it('an earlier plan comes back without what was deleted or excluded since', async () => {
    await db.vlastiteVjezbe.put({ id: 'v_moja', naziv: 'Mine', kategorija: 'ostalo', misic: 'prsa', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach', dani: [{ naziv: 'A', vjezbe: ['v_moja', 'bench', 'lat_pull'].map((vjezbaId, i) => ({ vjezbaId, serije: 3, repMin: 8, repMax: 10, ...(i === 1 ? { uz: true } : {}) })) }] }, []);
    await zapocniProgram('phul');
    expect(await obrisiVlastituVjezbu('v_moja')).toBeNull();
    await iskljuciVjezbu('lat_pull');
    await postaviPlan((await stanje()).profil.stariPlanovi![0]);
    const { vjezbe } = (await stanje()).plan.dani[0];
    expect(vjezbe[0]).toMatchObject({ vjezbaId: 'bench', uz: false });
    expect(vjezbe).toHaveLength(2);
    expect(vjezbe[1].vjezbaId).not.toBe('lat_pull');
  });

  it('phases set by hand stay with a plan that has none, but never get into an earlier one', async () => {
    const { plan } = await stanje();
    await zapocniProgram('phul');
    await db.plan.update('aktivni', { faze: [{ naziv: 'Build', tjedana: 3 }], pocetak: '2026-12-01T10:00:00.000Z' });
    await zapocniProgram('arnold');
    expect((await stanje()).plan).toMatchObject({ faze: [{ naziv: 'Build', tjedana: 3 }], pocetak: '2026-12-01T10:00:00.000Z' });
    await postaviPlan((await stanje()).profil.stariPlanovi!.find((x) => x.dani[0].naziv === plan.dani[0].naziv)!);
    expect((await stanje()).plan.faze).toBeUndefined();
  });

  it('an imported plan keeps the one it replaces too', async () => {
    const { plan } = await stanje();
    await uveziPlan({ id: 'aktivni', splitId: 'uvezeno', splitNaziv: 'Coach', dani: [{ naziv: 'A', vjezbe: [{ vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 10 }] }] }, []);
    expect((await stanje()).profil.stariPlanovi!.map((x) => x.splitNaziv)).toEqual([plan.splitNaziv]);
  });

  it('one day of the plan becomes another workout, and back', async () => {
    const { plan } = await stanje(), novi = { naziv: 'Arms', vjezbe: [{ vjezbaId: 'biceps', serije: 3, repMin: 8, repMax: 12 }] };
    expect(await zamijeniDanPlana(1, novi)).toEqual(plan.dani[1]);
    expect((await stanje()).plan).toMatchObject({ uredjen: true, dani: [plan.dani[0], novi] });
    expect(await zamijeniDanPlana(9, novi)).toBeUndefined();
  });

  it('a workout picked for today is started as it is, leaves the plan where it was, and is picked no more', async () => {
    const vjezbe = [{ vjezbaId: 'biceps', serije: 1, repMin: 8, repMax: 12 }];
    await azurirajProfil({ umjestoDanas: { dan: '2026-12-16', naziv: 'Arms', vjezbe } });
    const id = await zapocniGotovTrening('Arms', vjezbe);
    expect(await db.treninzi.get(id)).toMatchObject({ danNaziv: 'Arms', izPlana: false, vjezbe });
    expect((await stanje()).profil.umjestoDanas).toBeUndefined();
    await spremiSeriju({ treningId: id, vjezbaId: 'biceps', redni: 1, kg: 10, ponavljanja: 10, zagrijavanje: false });
    await db.treninzi.update(id, { datum: new Date(Date.now() - 40 * 60000).toISOString() });
    await zavrsiTrening(id);
    expect(izracunajPregled((await ucitajPodatke())!).sljedeciDan).toBe(0);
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

describe('a workout that is over', () => {
  const pregled = async () => izracunajPregled((await ucitajPodatke())!);
  const unosi = async (id: number) => (await db.serije.where('treningId').equals(id).toArray()).map(({ treningId: _t, redni: _r, datum: _d, ...s }) => s);

  it('a corrected typo takes back the rank, the badge and the PR points it gave', async () => {
    await dodajMjerenje({ datum: new Date(Date.now() - 864e5).toISOString(), kg: 80 });
    const prvi = await trening(0, 80);
    await db.treninzi.update(prvi, { datum: '2026-12-07T17:00:00.000Z' });
    await db.serije.where('treningId').equals(prvi).modify({ datum: '2026-12-07T17:20:00.000Z' });
    await zavrsiTrening(prvi);
    const id = await trening(0, 180);
    await zavrsiTrening(id);
    expect((await db.znacke.toArray()).map((z) => z.id)).toContain('bench_100');
    const xpPrije = (await db.treninzi.get(id))!.xp!;
    expect((await pregled()).kategorije.potisak!.info.naziv).toMatch(/^Titan/);

    const s = await unosi(id);
    await ispraviTrening(id, s.map((x) => ({ ...x, kg: 80 })));
    expect((await pregled()).kategorije.potisak!.info.naziv).not.toMatch(/^Titan/);
    expect((await db.znacke.toArray()).map((z) => z.id)).not.toContain('bench_100');
    expect((await db.znacke.toArray()).map((z) => z.id)).toContain('prvi_trening');
    const t = (await db.treninzi.get(id))!;
    expect(t.xp).toBe(xpPrije - 40);
    // The points are stored once, on the workout's own day.
    const xp = (await db.xp.toArray()).filter((x) => x.treningId === id);
    expect(xp.reduce((a, x) => a + x.xp, 0)).toBe(t.xp);
    expect(xp.every((x) => x.datum === t.zavrseno)).toBe(true);
  });

  it('sets can be deleted and added; added ones belong to that day, and one with no working sets left is not saved', async () => {
    const id = await trening(0, 80);
    await zavrsiTrening(id);
    const [bench] = await unosi(id);
    await ispraviTrening(id, [{ ...bench, ponavljanja: 6, rir: 1 }, { vjezbaId: 'cucanj', kg: 100, ponavljanja: 5, zagrijavanje: false }]);
    const sve = await db.serije.where('treningId').equals(id).toArray();
    expect(sve.map((s) => [s.vjezbaId, s.kg, s.ponavljanja, s.redni])).toEqual([['bench', 80, 6, 1], ['cucanj', 100, 5, 1]]);
    expect(sve[1].datum > sve[0].datum).toBe(true);
    expect((await db.treninzi.get(id))!.vjezbe.some((x) => x.vjezbaId === 'cucanj')).toBe(true);
    await ispraviTrening(id, []);
    expect(await db.serije.where('treningId').equals(id).count()).toBe(2);
    expect(await db.xp.filter((x) => x.tip === 'trening').count()).toBe(1);
  });

  it('history brought from another app stays without points after a correction', async () => {
    await db.treninzi.add({ id: 500, datum: '2026-11-02T17:00:00.000Z', zavrseno: '2026-11-02T18:00:00.000Z', danNaziv: 'Hevy', izPlana: false, vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, xp: 0 });
    await db.serije.add({ id: 900, treningId: 500, vjezbaId: 'bench', redni: 1, kg: 70, ponavljanja: 5, zagrijavanje: false, datum: '2026-11-02T17:20:00.000Z' });
    await ispraviTrening(500, [{ id: 900, vjezbaId: 'bench', kg: 75, ponavljanja: 5, zagrijavanje: false }]);
    expect((await db.serije.get(900))!.kg).toBe(75);
    expect(await db.xp.count()).toBe(0);
    expect((await db.treninzi.get(500))!.vjezbe).toEqual([]);
  });

  it('a forgotten workout lands on its day with points; an old one only in the history', async () => {
    const dan = (await db.plan.get('aktivni'))!.dani[0];
    const serije = [{ vjezbaId: 'bench', kg: 80, ponavljanja: 8, zagrijavanje: false }, { vjezbaId: 'bench', kg: 80, ponavljanja: 7, zagrijavanje: false }];
    const id = (await upisiProsliTrening({ pocetak: new Date('2026-12-08T18:00:00'), minuta: 60, danNaziv: dan.naziv, vjezbe: dan.vjezbe, izPlana: true, zagrijan: true, serije }))!;
    const t = (await db.treninzi.get(id))!;
    expect([t.naknadno, t.zagrijavanje, t.danNaziv]).toEqual([true, true, dan.naziv]);
    expect(t.xp).toBeGreaterThan(30 + 20);
    const ss = await db.serije.where('treningId').equals(id).toArray();
    expect(ss.map((s) => s.redni)).toEqual([1, 2]);
    expect(ss.every((s) => s.datum > t.datum && s.datum < t.zavrseno!)).toBe(true);
    expect((await pregled()).ovajTjedan).toBe(1);
    expect((await pregled()).sljedeciDan).toBe(1);

    const star = (await upisiProsliTrening({ pocetak: new Date('2026-11-20T18:00:00'), minuta: 60, danNaziv: 'Free workout', vjezbe: [], izPlana: false, zagrijan: false, serije }))!;
    expect((await db.treninzi.get(star))!.xp).toBe(0);
    expect((await db.treninzi.get(star))!.vjezbe).toHaveLength(1);
    expect(await db.xp.filter((x) => x.treningId === star).count()).toBe(0);
    // Nothing from the future, and nothing without a working set.
    expect(await upisiProsliTrening({ pocetak: new Date('2026-12-09T18:00:00'), minuta: 60, danNaziv: 'x', vjezbe: [], izPlana: false, zagrijan: false, serije })).toBeNull();
    expect(await upisiProsliTrening({ pocetak: new Date('2026-12-08T18:00:00'), minuta: 60, danNaziv: 'x', vjezbe: [], izPlana: false, zagrijan: false, serije: [] })).toBeNull();
  });

  it('a set and Finish seconds later is no workout: not for the week, the streak, the next day or the league', async () => {
    await zavrsiTrening(await trening(0, 80, 0));
    const p = (await ucitajPodatke())!;
    expect(p.treninzi).toHaveLength(1);
    const pr = izracunajPregled(p);
    expect([pr.ovajTjedan, pr.niz, pr.sljedeciDan, pr.kontekstZnacki.brojTreninga]).toEqual([0, 0, 0, 0]);
    // It was done all the same: the day has its tick, and the first one its badge.
    expect(pr.daniOvajTjedan).toHaveLength(1);
    expect((await db.znacke.toArray()).map((z) => z.id)).toContain('prvi_trening');
    expect(ulazRanga(p).treninzi).toEqual([]);
    // Its set still counts for what it is: a lift.
    expect(pr.kontekstZnacki.najbolje.bench).toBeGreaterThan(80);
    await zavrsiTrening(await trening(0, 80, 20));
    expect(izracunajPregled((await ucitajPodatke())!).ovajTjedan).toBe(1);
  });
});

describe('a workout opened one day and trained on another', () => {
  const SRIJEDA = '2026-12-09T12:00:00';
  /** Opens a workout, then logs a set of bench at each of the times, and finishes it at the last one. */
  async function odradi(otvoren: string, serije: string[], kraj: string) {
    vi.setSystemTime(new Date(otvoren));
    const id = await zapocniTrening(0);
    for (const [i, kada] of serije.entries()) {
      vi.setSystemTime(new Date(kada));
      await spremiSeriju({ treningId: id, vjezbaId: 'bench', redni: i + 1, kg: 80, ponavljanja: 8, zagrijavanje: false });
    }
    vi.setSystemTime(new Date(kraj));
    await zavrsiTrening(id);
    return { t: (await db.treninzi.get(id))!, pr: izracunajPregled((await ucitajPodatke())!) };
  }
  const minuta = (t: { datum: string; zavrseno?: string }) => (Date.parse(t.zavrseno!) - Date.parse(t.datum)) / 60_000;

  it('is that day\'s: its week, its points and its length', async () => {
    const { t, pr } = await odradi('2026-12-06T20:00:00', ['2026-12-09T18:10:00', '2026-12-09T18:20:00', '2026-12-09T18:30:00'], '2026-12-09T18:40:00');
    expect(new Date(t.datum).toDateString()).toBe(new Date('2026-12-09').toDateString());
    expect(minuta(t)).toBe(45);
    expect([pr.ovajTjedan, pr.daniOvajTjedan, pr.niz]).toEqual([1, [2], 1]);
    expect(t.xp).toBeGreaterThan(0);
    expect(pr.xpOvajTjedan).toBe(t.xp);
    vi.setSystemTime(new Date(SRIJEDA));
  });

  it('opened on Sunday evening and trained after midnight, it belongs to Monday and its week, the bonus too', async () => {
    await db.profil.update('ja', { daniTjedno: 1 });
    const { t, pr } = await odradi('2026-12-13T21:00:00', ['2026-12-14T00:20:00', '2026-12-14T00:40:00'], '2026-12-14T00:50:00');
    expect(new Date(t.datum).getDate()).toBe(14);
    expect([pr.ovajTjedan, pr.daniOvajTjedan]).toEqual([1, [0]]);
    expect((await db.xp.toArray()).filter((x) => x.tip === 'tjedni_cilj').map((x) => x.treningId)).toEqual([t.id]);
    vi.setSystemTime(new Date(SRIJEDA));
  });

  it('with the phone\'s clock set back before Finish it still has its length and points', async () => {
    const { t } = await odradi('2026-12-09T18:00:00', ['2026-12-09T18:20:00', '2026-12-09T18:40:00'], '2026-12-09T17:45:00');
    expect(minuta(t)).toBe(40);
    expect(t.xp).toBeGreaterThan(0);
    vi.setSystemTime(new Date(SRIJEDA));
  });
});

describe('the weekly bonus when a workout is deleted', () => {
  const bonus = async () => (await db.xp.toArray()).filter((x) => x.tip === 'tjedni_cilj').map((x) => x.treningId);
  const zbrojevi = async () => {
    const xp = await db.xp.toArray();
    return (await db.treninzi.toArray()).every((t) => t.xp === xp.filter((x) => x.treningId === t.id).reduce((a, x) => a + x.xp, 0));
  };
  /** Three workouts in a row that day; the second reaches the week's goal of two. */
  const tri = async () => {
    const id: number[] = [];
    for (const i of [0, 1, 2]) {
      id.push(await trening(i % 2, 80, 40));
      await zavrsiTrening(id[i]);
    }
    return id;
  };

  it('moves to the workout that reaches the goal now', async () => {
    const [prvi, drugi, treci] = await tri();
    expect(await bonus()).toEqual([drugi]);
    await obrisiTrening(drugi);
    expect(await bonus()).toEqual([treci]);
    expect(await zbrojevi()).toBe(true);
    await obrisiTrening(prvi);
    expect(await bonus()).toEqual([]);
    expect(await zbrojevi()).toBe(true);
  });

  it('stays while the rest still reach the goal, and goes when they don\'t', async () => {
    const [prvi, drugi, treci] = await tri();
    await obrisiTrening(prvi);
    expect(await bonus()).toEqual([drugi]);
    await obrisiTrening(treci);
    expect(await bonus()).toEqual([]);
    expect(await zbrojevi()).toBe(true);
  });

  it('is measured by the goal of that week, not by a higher one set since', async () => {
    const [prvi, drugi] = await tri();
    vi.setSystemTime(new Date('2026-12-16T12:00:00'));
    await azurirajProfil({ daniTjedno: 5 });
    await obrisiTrening(prvi);
    expect(await bonus()).toEqual([drugi]);
    vi.setSystemTime(new Date('2026-12-09T12:00:00'));
  });
});

describe('a workout saved with only warm-up sets', () => {
  it('gets its points once the working sets are added', async () => {
    const id = await zapocniTrening(0);
    await db.treninzi.update(id, { datum: new Date(Date.now() - 45 * 60000).toISOString(), bezPripreme: true });
    const zag = { vjezbaId: 'bench', kg: 80, ponavljanja: 8, zagrijavanje: true };
    const sid = await spremiSeriju({ treningId: id, redni: 1, ...zag });
    await zavrsiTrening(id);
    expect((await db.treninzi.get(id))!.xp).toBe(0);
    await ispraviTrening(id, [{ id: sid, ...zag }, { ...zag, zagrijavanje: false }]);
    expect((await db.treninzi.get(id))!.xp).toBeGreaterThan(30);
  });
});

describe('half an emoji in a note', () => {
  const pola = `${'a'.repeat(299)}💪`.slice(0, 300);
  it('never reaches the backup, and goes for good on the next start', async () => {
    const id = await zapocniTrening(0);
    await azurirajTrening(id, { biljeska: pola });
    const uKopiji = async () => ((await sadrzajKopije()).podaci.treninzi as { biljeska?: string }[])[0].biljeska;
    expect(await uKopiji()).toBe('a'.repeat(299));
    const izmjena = (await db.treninzi.get(id))!.izmjena;
    await popraviSpojeneVjezbe();
    // Not a change the user made: it must not win over what another phone says.
    expect(await db.treninzi.get(id)).toMatchObject({ biljeska: 'a'.repeat(299), izmjena });
  });
  it('a note is cut by whole characters', async () => {
    await spremiBiljesku('bench', `${'a'.repeat(199)}💪 and more`);
    expect((await db.profil.get('ja'))?.biljeske?.bench).toBe(`${'a'.repeat(199)}💪`);
  });
});

describe('the yearly trophy', () => {
  it('becomes a badge when a year of training is over, with the stars earned then, and only once', async () => {
    await db.profil.update('ja', { stazPrijeMjeseci: 23.9 });
    await dodajMjerenje({ datum: new Date(Date.now() - 864e5).toISOString(), kg: 80 });
    // The first workout tips it over two years. One solid lift of five: no stars.
    const id = await trening(0, 80);
    await zavrsiTrening(id);
    const godine = async () => (await db.znacke.toArray()).filter((z) => z.id.startsWith('godina_')).map((z) => [z.id, z.treningId]);
    expect(await godine()).toEqual([['godina_2_0', id]]);
    expect(nadjiZnacku('godina_2_0')).toMatchObject({ naziv: 'Year 2', tekstIkone: 'Y2' });
    await zavrsiTrening(await trening(0, 80));
    expect(await godine()).toHaveLength(1);
    // Corrected to something stronger: the same year's badge, with its stars counted again.
    const s = { zagrijavanje: false, ponavljanja: 1 };
    await ispraviTrening(id, [{ ...s, vjezbaId: 'bench', kg: 90 }, { ...s, vjezbaId: 'cucanj', kg: 120 }, { ...s, vjezbaId: 'mrtvo', kg: 150 }]);
    expect(await godine()).toEqual([['godina_2_1', id]]);
  });

  it('years finished before the app give none', () => {
    expect(godinaZaZnacku(24.2, 24, [])).toBeNull();
    expect(godinaZaZnacku(35.9, 24, [])).toBeNull();
    expect(godinaZaZnacku(36, 24, [])).toBe(3);
    expect(godinaZaZnacku(36.5, 24, ['godina_3_2'])).toBeNull();
    expect(godinaZaZnacku(11, 0, [])).toBeNull();
    expect(godinaZaZnacku(12, 0, [])).toBe(1);
    expect(['godina_1_0', 'godina_1_3', 'bench_100', 'nema'].map(razinaZnacke)).toEqual(['bronca', 'dijamant', 'zlato', 'bronca']);
  });
});
