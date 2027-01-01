import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  azurirajProfil, dodajMjerenje, dodajTest, ispraviTrening, napraviKopiju, obrisiMjerenje, obrisiSeriju, obrisiTrening, obrisiVlastituVjezbu,
  ocistiPohranu, pohranaPrijeSpajanja, postaviMaks, sadrzajKopije, spojiKopiju, spremiBiljesku, spremiPlan, spremiProfilIPlan, spremiSeriju, spremiVlastituVjezbu,
  upisiProsliTrening, uvezi, vratiKopiju, zapocniTrening, zavrsiTrening, azurirajTrening, postaviPlan
} from './akcije';
import { db, bezBiljezenja } from './db';
import { uveziCsv } from './lib/csv';
import { procitajKopiju, type Kopija } from './lib/kopija';
import { procitajRacun, PROMJENA, zapisiRacun } from './lib/racun';
import { procitajStranu, spoji, spojiProfil } from './lib/spajanje';
import { kljucTjedna } from './lib/vrijeme';
import { XP } from './lib/xp';
import { planIzPrograma, PROGRAMI } from './lib/programi';
import type { Profil, Vjezba } from './types';

/**
 * Several phones on one account. The database is one, so a "phone" is its content put aside and brought back; the
 * cloud keeps the same rule as the real one: a save names the revision it builds on, or it is refused.
 */

const profil: Profil = {
  id: 'ja', ime: 'Test', spol: 'm', godinaRodjenja: 1995, visina: 180, cilj: 'misici', daniTjedno: 2, trajanje: 60,
  oprema: 'teretana', problemi: [], iskljuceneVjezbe: [], stazPrijeMjeseci: 0, tema: 'auto', sakrijKilazu: false,
  kreirano: '2026-12-01T10:00:00.000Z'
};

vi.useFakeTimers({ toFake: ['Date'] });
vi.stubGlobal('sessionStorage', { clear: () => undefined });
// Each phone has its own memory of the account, so the app's real "something to save" mark is what the test goes by.
let skladiste = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => skladiste.get(k) ?? null, setItem: (k: string, v: string) => void skladiste.set(k, v), removeItem: (k: string) => void skladiste.delete(k)
});
vi.stubGlobal('window', new EventTarget());
afterAll(() => vi.useRealTimers());

interface Mobitel { tablice: Record<string, unknown[]> | null; skladiste: Map<string, string> }
let oblak: { kopija: Kopija; revizija: number } | null = null;
let mobiteli: Record<string, Mobitel> = {};
let sada = '';

async function spremiStanje() {
  if (!sada) return;
  mobiteli[sada].tablice = Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, structuredClone(await t.toArray())])));
}

/** Takes another phone in hand. */
async function na(ime: string): Promise<void> {
  if (ime === sada) return;
  await spremiStanje();
  sada = ime;
  mobiteli[ime] ??= { tablice: null, skladiste: new Map() };
  skladiste = mobiteli[ime].skladiste;
  if (!procitajRacun().email) zapisiRacun({ email: 'test@example.com' });
  const t = mobiteli[ime].tablice;
  await db.transaction('rw', db.tables, async () => {
    bezBiljezenja();
    for (const x of db.tables) {
      await x.clear();
      if (t) await x.bulkAdd(t[x.name]);
    }
  });
}

/** What the app does when it opens: bring in news, then save if there is something to. Through JSON, like the real thing. */
async function uskladi(): Promise<void> {
  if (oblak && oblak.revizija !== procitajRacun().revizija) {
    const k = JSON.parse(JSON.stringify(oblak.kopija)) as Kopija;
    let novo = 0;
    const cuj = () => { novo++; };
    window.addEventListener(PROMJENA, cuj);
    const slati = (await db.profil.get('ja')) ? await spojiKopiju(k) : (await vratiKopiju(k, false), false);
    window.removeEventListener(PROMJENA, cuj);
    zapisiRacun({ revizija: oblak.revizija, promjena: slati || novo > 0 });
  }
  if (!procitajRacun().promjena) return;
  oblak = { kopija: JSON.parse(JSON.stringify(await sadrzajKopije())) as Kopija, revizija: (oblak?.revizija ?? 0) + 1 };
  zapisiRacun({ revizija: oblak.revizija, promjena: false });
}

const pomakni = (min: number) => vi.setSystemTime(new Date(Date.now() + min * 60_000));

/** A finished 40-minute workout that starts now. */
async function trening(kg = 80, serija = 3, vjezba = 'bench', dan: number | null = 0): Promise<string> {
  const id = await zapocniTrening(dan);
  for (let i = 1; i <= serija; i++) {
    pomakni(40 / serija);
    await spremiSeriju({ treningId: id, vjezbaId: vjezba, redni: i, kg, ponavljanja: 5, zagrijavanje: false });
  }
  await zavrsiTrening(id);
  return (await db.treninzi.get(id))!.uid!;
}
const poUidu = async (uid: string) => (await db.treninzi.toArray()).find((t) => t.uid === uid)!;
const serijeOd = async (uid: string) => db.serije.where('treningId').equals((await poUidu(uid)).id!).toArray();
const uidovi = async () => (await db.treninzi.toArray()).map((t) => t.uid).sort();

/** Everything on this phone without its own numbers, to compare phones. */
async function slika() {
  const s = procitajStranu(await sadrzajKopije());
  const bez = (x: object) => Object.fromEntries(Object.entries(x).filter(([k, v]) => !['id', 'treningId'].includes(k) && v !== undefined));
  const red = <T,>(m: Map<string, T>, f: (x: T) => unknown) => Object.fromEntries([...m].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, f(v)]));
  return {
    profil: s.profil, plan: s.plan, vlastite: red(s.vlastite, (v) => v),
    treninzi: red(s.treninzi, (x) => ({ t: bez(x.t), serije: red(x.serije, bez), xp: x.xp.map((e) => `${e.datum} ${e.tip} ${e.xp}`).sort() })),
    mjerenja: red(s.mjerenja, bez), testovi: red(s.testovi, bez), tjedniXp: red(s.tjedniXp, bez),
    znacke: red(s.znacke, (z) => [z.z.datum, z.trening]), obrisano: red(s.obrisano, (x) => x)
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  oblak = null;
  mobiteli = {};
  sada = '';
  vi.setSystemTime(new Date('2026-12-07T09:00:00')); // a Monday
  await na('A');
  await spremiProfilIPlan(profil);
});

/** Both phones start from the same account. */
async function dva() {
  await uskladi();
  await na('B');
  await uskladi();
}

describe('two phones, one account', () => {
  it('workouts from both stay, each once, with their sets', async () => {
    const prvi = await trening(80);
    await dva();
    expect(await uidovi()).toEqual([prvi]);
    pomakni(24 * 60);
    const naB = await trening(60, 4, 'squat');
    await na('A');
    pomakni(24 * 60);
    const naA = await trening(82.5);
    await uskladi();
    await na('B');
    await uskladi();
    await na('A');
    await uskladi();
    for (const m of ['A', 'B']) {
      await na(m);
      expect(await uidovi()).toEqual([prvi, naA, naB].sort());
      expect((await serijeOd(naB)).map((s) => [s.vjezbaId, s.kg])).toEqual(Array(4).fill(['squat', 60]));
      expect(await serijeOd(naA)).toHaveLength(3);
    }
  });

  it.each([['in the same project', false], ['in a new project, signed in again', true]])('a server put back to last night\'s copy %s gets the rest from the phones', async (_, novi) => {
    const star = await trening(80), zaBrisanje = await trening(70);
    await dva();
    const nocna = structuredClone(oblak!);
    // The day after the copy: something new on each phone, and something deleted.
    const naB = await trening(60, 4, 'squat');
    await obrisiTrening((await poUidu(zaBrisanje)).id!);
    await uskladi();
    await na('A');
    await uskladi();
    const naA = await trening(82.5);
    await uskladi();
    oblak = nocna;
    for (const m of ['B', 'A', 'B', 'A']) {
      await na(m);
      if (novi && procitajRacun().revizija > nocna.revizija + 1) zapisiRacun({ revizija: 0 });
      await uskladi();
    }
    for (const m of ['A', 'B']) {
      await na(m);
      expect(await uidovi()).toEqual([star, naA, naB].sort());
      expect(await serijeOd(naB)).toHaveLength(4);
    }
    expect(JSON.stringify(oblak)).toContain(naA);
    expect(JSON.stringify(oblak)).toContain(naB);
  });

  it('the later change of the same workout wins, and sets added on both are both kept', async () => {
    const uid = await trening();
    await dva();
    pomakni(5);
    const b = await poUidu(uid);
    const sB = await serijeOd(uid);
    await ispraviTrening(b.id!, [{ ...sB[0], kg: 100 }, sB[1], sB[2], { vjezbaId: 'squat', kg: 70, ponavljanja: 8, zagrijavanje: false }]);
    await na('A');
    pomakni(5);
    const sA = await serijeOd(uid);
    await ispraviTrening((await poUidu(uid)).id!, [{ ...sA[0], kg: 90 }, sA[1], sA[2], { vjezbaId: 'plank', sekunde: 60, zagrijavanje: false }]);
    await uskladi();
    await na('B');
    await uskladi();
    await na('A');
    await uskladi();
    const serije = await serijeOd(uid);
    expect(serije.map((s) => [s.vjezbaId, s.kg]).sort()).toEqual([['bench', 80], ['bench', 80], ['bench', 90], ['plank', undefined], ['squat', 70]]);
    // The exercise from the other phone is on the workout's list too.
    expect((await poUidu(uid)).vjezbe.map((v) => v.vjezbaId)).toEqual(expect.arrayContaining(['plank', 'squat']));
    const naA = await slika();
    await na('B');
    expect(await slika()).toEqual(naA);
  });

  it('deleted stays deleted on both: a workout, a set, a measurement and an own exercise', async () => {
    const [w1, w2] = [await trening(), (pomakni(24 * 60), await trening(85))];
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 85 });
    await spremiVlastituVjezbu({ id: 'v_moja', naziv: 'Moja' } as Vjezba);
    await dva();
    pomakni(1);
    await obrisiTrening((await poUidu(w1)).id!);
    await obrisiSeriju((await serijeOd(w2))[0].id!);
    await obrisiMjerenje((await db.mjerenja.toArray())[0]);
    await obrisiVlastituVjezbu('v_moja');
    await uskladi();
    await na('A');
    // The other phone still has it all and has something new of its own to save.
    pomakni(24 * 60);
    const w3 = await trening(87.5);
    await uskladi();
    await na('B');
    await uskladi();
    for (const m of ['A', 'B']) {
      await na(m);
      expect(await uidovi()).toEqual([w2, w3].sort());
      expect(await serijeOd(w2)).toHaveLength(2);
      expect([await db.mjerenja.count(), await db.vlastiteVjezbe.count()]).toEqual([0, 0]);
      expect((await db.xp.toArray()).filter((x) => x.tip === 'mjerenje')).toEqual([]);
      const ids = new Set((await db.treninzi.toArray()).map((t) => t.id));
      expect((await db.serije.toArray()).every((s) => ids.has(s.treningId))).toBe(true);
      expect((await db.xp.toArray()).every((x) => x.treningId === undefined || ids.has(x.treningId))).toBe(true);
    }
  });

  it('a workout changed after the other phone deleted it stays: the last thing done counts', async () => {
    const uid = await trening();
    await dva();
    await obrisiTrening((await poUidu(uid)).id!);
    await uskladi();
    await na('A');
    pomakni(10);
    await azurirajTrening((await poUidu(uid)).id!, { biljeska: 'good one' });
    await uskladi();
    await na('B');
    await uskladi();
    expect((await poUidu(uid)).biljeska).toBe('good one');
    expect(await serijeOd(uid)).toHaveLength(3);
  });

  it('a workout in progress stays on its phone, and nothing takes it away there', async () => {
    await trening();
    await dva();
    pomakni(24 * 60);
    const id = await zapocniTrening(1);
    await spremiSeriju({ treningId: id, vjezbaId: 'squat', redni: 1, kg: 100, ponavljanja: 5, zagrijavanje: false });
    const uid = (await db.treninzi.get(id))!.uid!;
    await uskladi();
    await na('A');
    await uskladi();
    expect(await poUidu(uid)).toBeUndefined();
    // Its own workout can start and finish meanwhile.
    const naA = await trening(82.5);
    await uskladi();
    await na('B');
    await uskladi();
    expect((await poUidu(uid)).zavrseno).toBeUndefined();
    expect(await serijeOd(uid)).toHaveLength(1);
    expect((await zapocniTrening(0))).toBe((await poUidu(uid)).id);
    await zavrsiTrening(id);
    await uskladi();
    await na('A');
    await uskladi();
    expect((await poUidu(uid)).zavrseno).toBeTruthy();
    expect(await uidovi()).toHaveLength(3);
    expect(await poUidu(naA)).toBeTruthy();
  });

  it('a new phone gets the open workout too, and discarding it there does not take it from the one in the gym', async () => {
    const id = await zapocniTrening(0);
    await spremiSeriju({ treningId: id, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 5, zagrijavanje: false });
    const uid = (await db.treninzi.get(id))!.uid!;
    await uskladi();
    await na('B');
    await uskladi();
    pomakni(1);
    await obrisiTrening((await poUidu(uid)).id!);
    await uskladi();
    await na('A');
    await uskladi();
    expect(await serijeOd(uid)).toHaveLength(1);
    pomakni(20);
    await spremiSeriju({ treningId: id, vjezbaId: 'bench', redni: 2, kg: 80, ponavljanja: 5, zagrijavanje: false });
    await zavrsiTrening(id);
    await uskladi();
    await na('B');
    await uskladi();
    expect(await serijeOd(uid)).toHaveLength(2);
  });
});

describe('points, badges and the week, counted once', () => {
  it('the weekly bonus comes once and the daily limit holds for both phones together', async () => {
    await dva();
    // Two workouts are the week's goal; each phone reaches it on its own.
    const jedan = [await trening(80, 12, 'bench', null), (pomakni(24 * 60), await trening(85, 12, 'squat', null))];
    expect((await db.xp.toArray()).filter((x) => x.tip === 'tjedni_cilj')).toHaveLength(1);
    await na('A');
    vi.setSystemTime(new Date('2026-12-07T15:00:00'));
    const drugi = [await trening(70, 12, 'deadlift', null), (pomakni(24 * 60), await trening(60, 12, 'ohp', null))];
    expect((await db.xp.toArray()).filter((x) => x.tip === 'tjedni_cilj')).toHaveLength(1);
    await uskladi();
    await na('B');
    await uskladi();
    await na('A');
    await uskladi();
    for (const m of ['A', 'B']) {
      await na(m);
      expect(await uidovi()).toEqual([...jedan, ...drugi].sort());
      const xp = await db.xp.toArray();
      expect(xp.filter((x) => x.tip === 'tjedni_cilj')).toHaveLength(1);
      const poDanu = new Map<string, number>();
      for (const x of xp) if (x.tip !== 'tjedni_cilj') poDanu.set(x.datum.slice(0, 10), (poDanu.get(x.datum.slice(0, 10)) ?? 0) + x.xp);
      for (const zbroj of poDanu.values()) expect(zbroj).toBeLessThanOrEqual(XP.dnevniMax);
      // What the workout says it earned is what its points add up to.
      for (const t of await db.treninzi.toArray()) expect(t.xp).toBe(xp.filter((x) => x.treningId === t.id).reduce((a, x) => a + x.xp, 0));
    }
  });

  it('points of weeks only one phone trained in are left exactly as they were', async () => {
    await trening(80);
    pomakni(7 * 24 * 60);
    await trening(85);
    const prije = (await db.xp.toArray()).map((x) => [x.datum, x.tip, x.xp]);
    // Points given by older rules: a merge must not count them again.
    await db.xp.toCollection().first().then((x) => db.xp.update(x!.id!, { xp: 777 }));
    await uskladi();
    await na('B');
    await uskladi();
    pomakni(7 * 24 * 60);
    await trening(90);
    await uskladi();
    await na('A');
    await uskladi();
    const poslije = (await db.xp.toArray()).map((x) => [x.datum, x.tip, x.xp]);
    expect(poslije.slice(0, prije.length)).toEqual([[prije[0][0], prije[0][1], 777], ...prije.slice(1)]);
  });

  it('a bodyweight typed in on both phones the same week earns its points once', async () => {
    await dva();
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 85 });
    await na('A');
    pomakni(60);
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 84.5 });
    await dodajTest({ datum: new Date().toISOString(), tip: 'sklekovi', vrijednost: 40 });
    await uskladi();
    await na('B');
    await uskladi();
    expect((await db.mjerenja.toArray()).map((m) => m.kg).sort()).toEqual([84.5, 85]);
    expect((await db.xp.toArray()).map((x) => x.tip).sort()).toEqual(['mjerenje', 'test']);
  });

  it('badges: earned first counts, together they can earn more, and one taken back stays away', async () => {
    for (let i = 0; i < 5; i++) { await trening(80); pomakni(24 * 60); }
    await dva();
    for (let i = 0; i < 3; i++) { await trening(80); pomakni(24 * 60); }
    expect((await db.znacke.get('treninga_10'))).toBeUndefined();
    await na('A');
    for (let i = 0; i < 3; i++) { await trening(80); pomakni(24 * 60); }
    await uskladi();
    await na('B');
    await uskladi();
    expect(await db.treninzi.count()).toBe(11);
    expect(await db.znacke.get('treninga_10')).toBeTruthy();
    // A 300 kg typo hands out a badge on one phone; correcting it there takes the badge back on the other too.
    const uid = await trening(300);
    const dobivene = (await db.znacke.toArray()).filter((z) => z.treningId !== undefined).map((z) => z.id);
    await uskladi();
    await na('A');
    await uskladi();
    expect((await db.znacke.toArray()).map((z) => z.id)).toEqual(expect.arrayContaining(dobivene));
    await na('B');
    pomakni(5);
    await ispraviTrening((await poUidu(uid)).id!, (await serijeOd(uid)).map((s) => ({ ...s, kg: 80 })));
    const ostale = (await db.znacke.toArray()).map((z) => z.id).sort();
    await uskladi();
    await na('A');
    await uskladi();
    expect((await db.znacke.toArray()).map((z) => z.id).sort()).toEqual(ostale);
  });
});

describe('settings and the plan', () => {
  it('different settings changed on two phones both stay; the same one goes to the later change', async () => {
    await dva();
    pomakni(1);
    await azurirajProfil({ tema: 'tamna', sipka: 15 });
    await spremiBiljesku('bench', 'elbows in');
    await na('A');
    pomakni(1);
    await azurirajProfil({ ime: 'Nikola', sipka: 20 });
    await spremiBiljesku('squat', 'knees out');
    await postaviMaks('bench', 100);
    await uskladi();
    await na('B');
    await uskladi();
    const p = (await db.profil.get('ja'))!;
    expect([p.ime, p.tema, p.sipka]).toEqual(['Nikola', 'tamna', 20]);
    expect(p.biljeske).toEqual({ bench: 'elbows in', squat: 'knees out' });
    expect(p.maksimumi).toEqual({ bench: 100 });
    // A note removed on one phone is gone on both.
    pomakni(1);
    await spremiBiljesku('squat', '');
    await uskladi();
    await na('A');
    await uskladi();
    expect((await db.profil.get('ja'))!.biljeske).toEqual({ bench: 'elbows in' });
  });

  it('only what really changed is stamped, not the whole profile', async () => {
    await azurirajProfil({ sakrijKilazu: true });
    expect(Object.keys((await db.profil.get('ja'))!.izmjene!)).toEqual(['sakrijKilazu']);
    await azurirajProfil({ sakrijKilazu: true });
    pomakni(1);
    await postaviMaks('bench', 90);
    expect(Object.keys((await db.profil.get('ja'))!.izmjene!).sort()).toEqual(['maksimumi/bench', 'sakrijKilazu']);
  });

  it('the plan changed last is the plan on both', async () => {
    await dva();
    pomakni(1);
    const plan = (await db.plan.get('aktivni'))!;
    await spremiPlan({ ...plan, splitNaziv: 'Mine', dani: plan.dani.slice(0, 1) }, {});
    await na('A');
    await uskladi();
    pomakni(1);
    await na('B');
    await uskladi();
    await na('A');
    await uskladi();
    expect((await db.plan.get('aktivni'))!.splitNaziv).toBe('Mine');
    expect((await db.profil.get('ja'))!.daniTjedno).toBe(1);
  });

  it('a plan changed on one phone brings the earlier one along to the other', async () => {
    const stari = (await db.plan.get('aktivni'))!;
    await uskladi();
    await na('B');
    await uskladi();
    await na('A');
    pomakni(5);
    await postaviPlan(planIzPrograma(PROGRAMI.find((x) => x.id === 'reddit_ppl')!, profil, []), [0, 1, 2, 3, 4, 5]);
    await uskladi();
    await na('B');
    await uskladi();
    const p = (await db.profil.get('ja'))!;
    expect((await db.plan.get('aktivni'))!.programId).toBe('reddit_ppl');
    expect([p.daniTjedno, p.daniTreninga, p.stariPlanovi?.map((x) => x.splitNaziv)]).toEqual([6, [0, 1, 2, 3, 4, 5], [stari.splitNaziv]]);
  });

  it('answers to the first questions on a second phone never replace the profile and plan in use', async () => {
    await trening();
    await postaviPlan(planIzPrograma(PROGRAMI.find((x) => x.id === 'reddit_ppl')!, profil, []));
    const [p, plan] = [await db.profil.get('ja'), await db.plan.get('aktivni')];
    await uskladi();
    await na('B');
    pomakni(24 * 60);
    await spremiProfilIPlan({ ...profil, ime: 'New', daniTjedno: 5, kreirano: new Date().toISOString() });
    await uskladi();
    expect([(await db.profil.get('ja'))!.ime, (await db.profil.get('ja'))!.daniTjedno, (await db.profil.get('ja'))!.kreirano]).toEqual([p!.ime, p!.daniTjedno, p!.kreirano]);
    expect((await db.plan.get('aktivni'))!.dani).toEqual(plan!.dani);
  });

  it('and the other way round: the phone in use wins over a new one that reached the account first', async () => {
    await na('B');
    await spremiProfilIPlan({ ...profil, ime: 'New' });
    await uskladi();
    await na('A');
    await trening();
    await uskladi();
    expect((await db.profil.get('ja'))!.ime).toBe('Test');
    await na('B');
    await uskladi();
    expect((await db.profil.get('ja'))!.ime).toBe('Test');
  });
});

describe('copies from before the marks', () => {
  const bezOznaka = (k: Kopija): Kopija => {
    const c = JSON.parse(JSON.stringify(k)) as Kopija;
    delete c.obrisano;
    for (const t of Object.values(c.podaci) as { uid?: string; izmjena?: number; izmjene?: unknown }[][]) for (const r of t) { delete r.uid; delete r.izmjena; delete r.izmjene; }
    return c;
  };

  it('two phones with the same old history recognise it as one', async () => {
    await trening(80);
    pomakni(24 * 60);
    await trening(85, 5);
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 85 });
    const stara = bezOznaka(await sadrzajKopije());
    await vratiKopiju(stara, false);
    pomakni(24 * 60);
    await trening(90);
    const s = spoji(procitajStranu(await sadrzajKopije()), procitajStranu(stara));
    expect(s.strana.treninzi.size).toBe(3);
    expect([...s.strana.treninzi.values()].map((x) => x.serije.size)).toEqual([3, 5, 3]);
    expect([s.strana.mjerenja.size, s.ponovno.size, s.slati]).toEqual([1, 0, true]);
  });

  it('the database made before the marks gets them on opening', async () => {
    const { Baza } = await import('./db');
    const { default: Dexie } = await import('dexie');
    const stara = new Dexie('stara');
    stara.version(1).stores({
      profil: 'id', plan: 'id', vlastiteVjezbe: 'id', treninzi: '++id, datum, zavrseno', serije: '++id, treningId, vjezbaId, datum',
      mjerenja: '++id, datum', testovi: '++id, datum, tip', xp: '++id, datum, treningId', znacke: 'id'
    });
    await stara.table('treninzi').bulkAdd([{ datum: '2026-12-01T17:00:00.000Z', vjezbe: [] }, { datum: '2026-12-01T17:00:00.000Z', vjezbe: [] }]);
    await stara.table('serije').add({ treningId: 1, vjezbaId: 'bench', redni: 1, datum: '2026-12-01T17:05:00.000Z' });
    stara.close();
    const nova = new Baza('stara');
    const t = await nova.treninzi.toArray();
    expect(t.map((x) => x.uid)).toEqual([expect.stringMatching(/^s\w+$/), `${t[0].uid}-2`]);
    expect(t.every((x) => x.izmjena === undefined)).toBe(true);
    expect((await nova.serije.toArray())[0].uid).toMatch(/^s\w+$/);
    nova.close();
  });

  it('the same Hevy file imported on both phones is one history', async () => {
    const csv = 'title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps\n"Push","1 Nov 2026, 17:00","1 Nov 2026, 18:00","Bench Press (Barbell)",0,"normal",80,5\n"Push","1 Nov 2026, 17:00","1 Nov 2026, 18:00","Bench Press (Barbell)",1,"normal",80,5\n';
    await dva();
    expect((await uvezi(uveziCsv(csv, 'kg')!)).treninga).toBe(1);
    await na('A');
    await uvezi(uveziCsv(csv, 'kg')!);
    await uskladi();
    await na('B');
    await uskladi();
    expect([await db.treninzi.count(), await db.serije.count()]).toEqual([1, 2]);
  });

  it('two forgotten workouts written down for the same minute stay two', async () => {
    const u = { pocetak: new Date(Date.now() - 20 * 36e5), minuta: 50, danNaziv: 'Free workout', vjezbe: [], izPlana: false, zagrijan: false, serije: [{ vjezbaId: 'bench', kg: 80, ponavljanja: 5, zagrijavanje: false }] };
    await upisiProsliTrening(u);
    await upisiProsliTrening(u);
    await dva();
    expect(await db.treninzi.count()).toBe(2);
  });
});

describe('safety', () => {
  it('keeps both sides from before the first merge, for a month', async () => {
    const a = await trening(80);
    await uskladi();
    await na('B');
    await spremiProfilIPlan(profil);
    const b = await trening(60);
    await uskladi();
    const p = (await pohranaPrijeSpajanja())!;
    const uid = (k?: Kopija) => (k!.podaci.treninzi as { uid: string }[]).map((t) => t.uid);
    expect([uid(p.ovdje), uid(p.oblak)]).toEqual([[b], [a]]);
    // The kept copy is a backup like any other.
    expect(() => procitajKopiju(JSON.stringify(p.ovdje))).not.toThrow();
    pomakni(31 * 24 * 60);
    expect(await pohranaPrijeSpajanja()).toBeNull();
    // Not only hidden: the next start really removes them.
    await ocistiPohranu();
    expect(await db.pohrana.get('prije-spajanja')).toEqual({ id: 'prije-spajanja', kad: p.kad });
  });

  it('a workout brought back from a file is not deleted again by the other phone', async () => {
    const uid = await trening();
    await dva();
    const datoteka = procitajKopiju(await (await napraviKopiju()).text());
    pomakni(1);
    await obrisiTrening((await poUidu(uid)).id!);
    await uskladi();
    await na('A');
    await uskladi();
    expect(await uidovi()).toEqual([]);
    await na('B');
    pomakni(1);
    await vratiKopiju(datoteka);
    await uskladi();
    await na('A');
    await uskladi();
    expect(await uidovi()).toEqual([uid]);
    expect(await serijeOd(uid)).toHaveLength(3);
  });

  it('a save whose answer never came back is not sent a second time, and a change after it is', async () => {
    await uskladi();
    await trening();
    const prije = { ...procitajRacun() };
    await uskladi();
    const rev = oblak!.revizija;
    // The app was closed before the answer: this phone still thinks it has something to send, on the old revision.
    zapisiRacun({ revizija: prije.revizija, promjena: true });
    await uskladi();
    expect([oblak!.revizija, procitajRacun().promjena]).toEqual([rev, false]);
    zapisiRacun({ revizija: prije.revizija, promjena: true });
    await spremiBiljesku('bench', 'after the lost answer');
    await uskladi();
    expect(oblak!.revizija).toBe(rev + 1);
    expect((oblak!.kopija.podaci.profil[0] as Profil).biljeske).toEqual({ bench: 'after the lost answer' });
  });

  it('merging again changes nothing and has nothing to send', async () => {
    await trening();
    await dva();
    await trening(70);
    await uskladi();
    const prije = await slika();
    expect(await spojiKopiju(JSON.parse(JSON.stringify(oblak!.kopija)))).toBe(false);
    expect(await slika()).toEqual(prije);
  });

  it('a profile field removed on purpose stays removed', () => {
    const a = { ...profil, izmjene: { drugoMjesto: 5 } };
    const b = { ...profil, drugoMjesto: 'doma' as const, izmjene: { drugoMjesto: 3 } };
    expect(spojiProfil(a, b, 'oblak').drugoMjesto).toBeUndefined();
    expect(spojiProfil(b, a, 'oblak').drugoMjesto).toBeUndefined();
    expect(spojiProfil({ ...profil }, b, 'ovdje').drugoMjesto).toBe('doma');
  });
});

describe('any order at all', () => {
  /** A repeatable random. */
  const slucajno = (sjeme: number) => () => {
    sjeme = (sjeme + 0x6d2b79f5) | 0;
    let t = Math.imul(sjeme ^ (sjeme >>> 15), 1 | sjeme);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const moja = (naziv: string): Vjezba => ({ id: 'v_moja', naziv, kategorija: 'ostalo', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 });

  it.each(process.env.SJEMENA ? Array.from({ length: Number(process.env.SJEMENA) }, (_, i) => i + 1) : [1, 2, 3, 4, 5, 6])('three phones training, correcting, deleting and syncing at random end up the same (%i)', async (sjeme) => {
    const r = slucajno(sjeme);
    const od = <T,>(x: T[]) => x[Math.floor(r() * x.length)];
    const stvoreni = new Set<string>();
    const obrisani = new Set<string>();
    await uskladi();
    for (const m of ['B', 'C']) { await na(m); await uskladi(); }
    for (let i = 0; i < 120; i++) {
      await na(od(['A', 'B', 'C']));
      pomakni(1 + Math.floor(r() * 600));
      const gotovi = (await db.treninzi.toArray()).filter((t) => t.zavrseno);
      const otvoren = (await db.treninzi.toArray()).find((t) => !t.zavrseno);
      const x = r();
      if (x < 0.12) {
        // In the middle of a workout: one more set, or done.
        const id = otvoren?.id ?? (await zapocniTrening(od([0, 1, null])));
        stvoreni.add((await db.treninzi.get(id))!.uid!);
        const n = await db.serije.where('treningId').equals(id).count();
        if (n && r() < 0.3) await zavrsiTrening(id);
        else if (n && r() < 0.15) await obrisiSeriju((await db.serije.where('treningId').equals(id).last())!.id!);
        else {
          if (!(await db.vlastiteVjezbe.get('v_moja'))) await spremiVlastituVjezbu(moja('Mine'));
          await spremiSeriju({ treningId: id, vjezbaId: od(['bench', 'squat', 'v_moja']), redni: n + 1, kg: 60, ponavljanja: 8, zagrijavanje: false });
        }
      } else if (otvoren && x < 0.14) {
        obrisani.add(otvoren.uid!);
        await obrisiTrening(otvoren.id!);
      } else if (x < 0.3) stvoreni.add(await trening(60 + Math.floor(r() * 20) * 2.5, 1 + Math.floor(r() * 6), od(['bench', 'squat', 'deadlift', 'plank']), od([0, 1, null])));
      else if (x < 0.4 && gotovi.length) {
        const t = od(gotovi);
        const s = await db.serije.where('treningId').equals(t.id!).toArray();
        const ostaje = s.filter((_, j) => j === 0 || r() < 0.7).map((y) => ({ ...y, kg: r() < 0.5 ? 77.5 : y.kg }));
        await ispraviTrening(t.id!, [...ostaje, ...(r() < 0.4 ? [{ vjezbaId: 'row', kg: 50, ponavljanja: 8, zagrijavanje: false }] : [])]);
      } else if (x < 0.47 && gotovi.length) {
        const t = od(gotovi);
        obrisani.add(t.uid!);
        await obrisiTrening(t.id!);
      } else if (x < 0.55) await dodajMjerenje({ datum: new Date().toISOString(), kg: 80 + Math.floor(r() * 5) });
      else if (x < 0.58) { const m = (await db.mjerenja.toArray()).at(-1); if (m) await obrisiMjerenje(m); }
      else if (x < 0.65) await spremiBiljesku(od(['bench', 'squat']), od(['a', 'b', '']));
      else if (x < 0.7) await azurirajProfil(od<Partial<Profil>>([{ tema: 'tamna' }, { tema: 'svijetla' }, { sipka: 15 }, { sipka: undefined }, { daniTjedno: 3 }]), r() < 0.3);
      else if (x < 0.73) await spremiVlastituVjezbu({ ...moja(od(['Mine', 'My own'])), id: od(['v_moja', 'v_druga']) });
      else if (x < 0.75) await obrisiVlastituVjezbu(od(['v_moja', 'v_druga']));
      else if (x < 0.78) { const plan = (await db.plan.get('aktivni'))!; await spremiPlan({ ...plan, splitNaziv: `Plan ${i}` }, {}); }
      else {
        const prije = otvoren && { t: otvoren, n: await db.serije.where('treningId').equals(otvoren.id!).count() };
        await uskladi();
        // A sync never touches the workout someone is in the middle of.
        if (prije) expect([(await db.treninzi.get(prije.t.id!))?.zavrseno, await db.serije.where('treningId').equals(prije.t.id!).count()]).toEqual([undefined, prije.n]);
        expect((await db.treninzi.toArray()).filter((t) => !t.zavrseno).length).toBeLessThanOrEqual(1);
      }
    }
    for (const m of ['A', 'B', 'C']) {
      await na(m);
      const t = (await db.treninzi.toArray()).find((y) => !y.zavrseno);
      if (t) await zavrsiTrening(t.id!);
    }
    for (let krug = 0; krug < 3; krug++) for (const m of ['A', 'B', 'C']) { await na(m); await uskladi(); }
    const slike = [];
    for (const m of ['A', 'B', 'C']) {
      await na(m);
      slike.push(await slika());
      const imam = new Set(await uidovi());
      // Nothing lost: every workout made and never deleted is here; and nothing here that nobody made.
      for (const uid of stvoreni) if (!obrisani.has(uid)) expect(imam.has(uid)).toBe(true);
      for (const uid of imam) expect(stvoreni.has(uid!)).toBe(true);
      // Every exercise a set points at exists: own ones aren't deleted from under them.
      const vlastite = new Set((await db.vlastiteVjezbe.toArray()).map((v) => v.id));
      for (const y of await db.serije.toArray()) if (y.vjezbaId.startsWith('v_')) expect(vlastite.has(y.vjezbaId)).toBe(true);
      const xp = await db.xp.toArray();
      const pocetak = new Map((await db.treninzi.toArray()).map((t) => [t.id, t.datum]));
      const tjedna = (tip: string) => xp.filter((e) => e.tip === tip).map((e) => kljucTjedna(new Date(pocetak.get(e.treningId) ?? e.datum)));
      for (const tip of ['mjerenje', 'tjedni_cilj']) expect(new Set(tjedna(tip)).size).toBe(tjedna(tip).length);
      const rev = oblak!.revizija;
      await uskladi();
      expect(oblak!.revizija).toBe(rev);
    }
    expect(slike[1]).toEqual(slike[0]);
    expect(slike[2]).toEqual(slike[0]);
  }, 60_000);
});
