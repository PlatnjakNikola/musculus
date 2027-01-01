import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profil } from '../types';

/**
 * One phone, several people: who signs in after whom, and what of the one before may leave the phone. Against a server
 * that keeps a copy per account, with the rule of the real one (a save names the revision it builds on).
 */
const spremnik = () => {
  const m = new Map<string, string>();
  return new Proxy({
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear()
  }, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
};
const mobitel = { onLine: true, userAgent: 'x', serviceWorker: { getRegistration: async () => undefined } };
vi.stubGlobal('localStorage', spremnik());
vi.stubGlobal('sessionStorage', spremnik());
vi.stubGlobal('navigator', mobitel);
vi.stubGlobal('Notification', { permission: 'granted' });
vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: () => ({ matches: false }), PushManager: {}, Notification: {} }));
vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
vi.stubGlobal('location', { href: 'http://x/', search: '', origin: 'http://x', pathname: '/' });
afterAll(() => vi.unstubAllGlobals());

type Red = Record<string, any>;
const server = vi.hoisted(() => ({ slusac: undefined as ((d: string, s: unknown) => void) | undefined, sesija: null as Red | null, tko: { id: '', email: '' }, kopije: {} as Record<string, Red>, pozivi: [] as [string, string, Red][] }));
vi.mock('./supabase', () => ({ GOOGLE_CLIENT_ID: 'x', supabase: {
  auth: {
    onAuthStateChange: (f: typeof server.slusac) => { server.slusac = f; },
    getSession: async () => ({ data: { session: server.sesija } }),
    signInWithIdToken: async () => { server.sesija = { user: { ...server.tko, user_metadata: {} } }; return { error: null }; },
    signOut: async () => { server.sesija = null; return { error: null }; }
  },
  from: () => ({ select: () => ({ limit: async () => ({ data: server.kopije[server.sesija?.user.id] ? [server.kopije[server.sesija?.user.id]] : [], error: null }) }) }),
  rpc: async (ime: string, t: Red) => {
    const id = server.sesija?.user.id;
    server.pozivi.push([id, ime, t]);
    if (ime === 'obrisi_racun') delete server.kopije[id];
    if (ime !== 'spremi_kopiju') return { data: null, error: null };
    const revizija = server.kopije[id]?.revizija ?? 0;
    if (t.p_osnova !== revizija) return { data: null, error: null };
    server.kopije[id] = { podaci: JSON.parse(JSON.stringify(t.p_podaci)), revizija: revizija + 1, sazetak: t.p_sazetak, spremljeno: '', uredaj: null };
    return { data: revizija + 1, error: null };
  }
} }));

const { dodajMjerenje, obrisiSve, pohranaPrijeSpajanja, spremiProfilIPlan, upisiProsliTrening } = await import('../akcije');
const { db } = await import('../db');
const { osvjeziPretplatu, procitajObavijesti, zapisiObavijesti } = await import('./obavijesti');
const oblak = await import('./oblak');
const { javiPrijatelje, objaviPodsjetnike, serverZna } = await import('./podsjetniciServer');
const { stoTraziti, zapisiPristanak } = await import('./pristanak');
const { procitajRacun } = await import('./racun');

const profil: Profil = {
  id: 'ja', ime: 'Ana', spol: 'z', godinaRodjenja: 1995, visina: 170, stazPrijeMjeseci: 12, daniTjedno: 3, trajanje: 60, cilj: 'misici', oprema: 'teretana', problemi: ['koljeno'],
  iskljuceneVjezbe: [], tema: 'auto', sakrijKilazu: false, kreirano: '2026-01-01T00:00:00.000Z'
};
const prijavi = (id: string, email = `${id}@x`) => { server.tko = { id, email }; return oblak.prijaviTokenom('t', 'n'); };
/** The sign-in ended by itself: revoked, or the account deleted from another phone. */
const istekla = async () => { server.sesija = null; server.slusac!('SIGNED_OUT', null); await new Promise((r) => setTimeout(r, 5)); };
const trening = () => upisiProsliTrening({ pocetak: new Date(Date.now() - 2 * 864e5), minuta: 60, danNaziv: 'A', vjezbe: [], izPlana: false, zagrijan: false, serije: [{ vjezbaId: 'bench', kg: 40, ponavljanja: 8, zagrijavanje: false }] });
const uOblaku = (id: string) => server.kopije[id]?.podaci.podaci;
const poslano = (ime: string) => server.pozivi.filter((p) => p[1] === ime);
const pretplata = { endpoint: 'e1', keys: {} } as PushSubscriptionJSON;

oblak.pokreni();
beforeEach(async () => {
  await db.delete();
  await db.open();
  mobitel.onLine = true;
  await istekla();
  localStorage.clear();
  server.kopije = {};
  server.pozivi.length = 0;
  await spremiProfilIPlan(profil);
  await dodajMjerenje({ datum: new Date().toISOString(), kg: 71 });
});

describe('someone else signs in on this phone', () => {
  it('a new account is asked first, and starting empty leaves nothing of the other person in it', async () => {
    await trening();
    expect(await prijavi('ana')).toBe('spremljeno');
    await oblak.odjavi();
    server.pozivi.length = 0;
    expect(await prijavi('bojan')).toBe('sukob');
    expect(oblak.procitajOblak().sukob).toMatchObject({ ovdje: { treninga: 1 }, oblak: null });
    await oblak.uskladiSad();
    expect([server.kopije.bojan, poslano('objavi_rang')]).toEqual([undefined, []]);

    expect(await oblak.rijesiSukob('racun')).toBe('nova');
    expect([await db.profil.count(), await db.treninzi.count(), await db.mjerenja.count()]).toEqual([0, 0, 0]);
    // Ana's side is kept on this phone, as before any merge.
    expect((await pohranaPrijeSpajanja())!.ovdje!.podaci.treninzi).toHaveLength(1);
    await spremiProfilIPlan({ ...profil, ime: 'Bojan' });
    await oblak.spremiSad();
    expect([uOblaku('bojan').profil[0].ime, uOblaku('bojan').treninzi, uOblaku('bojan').mjerenja]).toEqual(['Bojan', [], []]);
    expect(JSON.stringify(server.kopije.bojan)).not.toContain('Ana');
  });

  it('"they\'re mine" puts them in the empty account', async () => {
    await trening();
    await prijavi('ana');
    await oblak.odjavi();
    await prijavi('ana2');
    expect(await oblak.rijesiSukob('zajedno')).toBe('spremljeno');
    expect(uOblaku('ana2').treninzi).toHaveLength(1);
    // From now on they are this account's: no question the next time.
    await oblak.odjavi();
    expect(await prijavi('ana2')).toBe('spojeno');
  });

  it('after deleting the account the same person isn\'t asked, someone else is, and no id or email stays here', async () => {
    await trening();
    await prijavi('ana');
    await zapisiPristanak({ zdravlje: new Date().toISOString() });
    await oblak.obrisiRacun();
    // The consent to keep health data in the cloud ends with the copy it was for: the next time it is asked again.
    expect(server.kopije.ana).toBeUndefined();
    expect(stoTraziti(await db.profil.get('ja'), true).zdravlje).toBe(true);
    for (const trag of ['ana', '@x']) expect(Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(), trag).not.toContain(trag);
    expect(await prijavi('bojan')).toBe('sukob');
    await oblak.odjavi();
    // The same Google account, under the new number it gets.
    expect(await prijavi('ana-nova', 'Ana@x')).toBe('spremljeno');
    expect(uOblaku('ana-nova').treninzi).toHaveLength(1);
  });

  it('a phone with only the first answers takes the account\'s copy and adds no bodyweight to it', async () => {
    await prijavi('ana');
    const kopija = server.kopije.ana;
    await db.delete();
    await db.open();
    localStorage.clear();
    await spremiProfilIPlan({ ...profil, ime: 'Bojan', visina: 190 });
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 110 });
    expect(await prijavi('ana')).toBe('vraceno');
    expect((await db.mjerenja.toArray()).map((m) => m.kg)).toEqual([71]);
    expect([(await db.profil.get('ja'))!.visina, server.kopije.ana]).toEqual([170, kopija]);
    expect((await pohranaPrijeSpajanja())!.ovdje!.podaci.mjerenja).toMatchObject([{ kg: 110 }]);
  });
});

describe('messages after a sign-in that ended by itself', () => {
  beforeEach(async () => {
    await prijavi('ana');
    zapisiObavijesti({ trening: true, prijatelji: true, pretplata });
    await javiPrijatelje(true);
    await objaviPodsjetnike([{ k: 'x', n: 'Push today', t: 'Keep your 5-week streak going.' }]);
    await istekla();
    expect(procitajRacun().prekinuto).toBe(true);
    server.pozivi.length = 0;
  });

  it('another account gets neither the switches nor the messages of the one before', async () => {
    await prijavi('bojan');
    const o = procitajObavijesti();
    expect([o.trening, o.prijatelji]).toEqual([false, false]);
    // What the app does when the account or the switches change (App): the server hears that this phone wants nothing.
    await javiPrijatelje(o.prijatelji);
    await objaviPodsjetnike([]);
    expect(poslano('javi_prijatelje').map(([id, , t]) => [id, t.p_da])).toEqual([['bojan', false]]);
    expect(poslano('postavi_podsjetnike').map(([id, , t]) => [id, t.p_red])).toEqual([['bojan', []]]);
  });

  it('the same person with a new account (the old one was deleted elsewhere) is known to the server again', async () => {
    server.kopije = {};
    await prijavi('ana-nova', 'ana@x');
    await vi.waitFor(() => expect(poslano('javi_prijatelje').map(([id, , t]) => [id, t.p_da])).toEqual([['ana-nova', true]]));
    expect([procitajObavijesti().prijatelji, serverZna().trening]).toEqual([true, true]);
    await objaviPodsjetnike([{ k: 'x', n: 'Push today', t: 'Keep your 5-week streak going.' }]);
    expect(poslano('postavi_podsjetnike')).toHaveLength(1);
  });

  it('notifications blocked in the phone\'s settings: the server is told which address to forget', async () => {
    await prijavi('ana');
    server.pozivi.length = 0;
    vi.stubGlobal('Notification', { permission: 'denied' });
    await osvjeziPretplatu();
    vi.stubGlobal('Notification', { permission: 'granted' });
    const o = procitajObavijesti();
    expect([o.odmor, o.trening, o.prijatelji]).toEqual([false, false, false]);
    await javiPrijatelje(o.prijatelji, o.pretplata);
    await objaviPodsjetnike([], o.pretplata);
    expect(server.pozivi.map(([, ime, t]) => [ime, t.p_pretplata.endpoint, t.p_da ?? t.p_red])).toEqual([['javi_prijatelje', 'e1', false], ['postavi_podsjetnike', 'e1', []]]);
  });
});

describe('starting over', () => {
  it('says when the latest changes aren\'t in the account yet, and that they are once online', async () => {
    await prijavi('ana');
    mobitel.onLine = false;
    await dodajMjerenje({ datum: new Date().toISOString(), kg: 72 });
    expect(await oblak.sveSpremljeno()).toBe(false);
    mobitel.onLine = true;
    expect(await oblak.sveSpremljeno()).toBe(true);
    expect(uOblaku('ana').mjerenja).toHaveLength(2);
  });

  it('deleting everything leaves nothing next to the database but the theme', async () => {
    await prijavi('ana');
    zapisiObavijesti({ odmor: true, pretplata });
    for (const k of ['tema-tamna', 'citat-dana', 'musculus-greske', 'musculus-tijek', 'rang-vidjen', 'musculus-pozivnica']) localStorage.setItem(k, '1');
    await oblak.odjavi();
    await obrisiSve();
    expect(Object.keys(localStorage)).toEqual(['tema-tamna']);
    expect(await db.profil.count()).toBe(0);
    // Signed out without a connection: the address still has to go, so the next start knows.
    zapisiObavijesti({ novaAdresa: true, pretplata });
    await obrisiSve();
    expect(procitajObavijesti()).toMatchObject({ novaAdresa: true, pretplata: null, odmor: false });
  });
});
