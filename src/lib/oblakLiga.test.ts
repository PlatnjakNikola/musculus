import 'fake-indexeddb/auto';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { Profil } from '../types';

/** The order in which the account talks to the server, against a server that takes a moment to answer. */

const spremnik = () => {
  const m = new Map<string, string>();
  return new Proxy({
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear()
  }, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
};
const mreza = { ima: true };
vi.stubGlobal('localStorage', spremnik());
vi.stubGlobal('sessionStorage', spremnik());
vi.stubGlobal('navigator', { onLine: true, userAgent: 'x' });
vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: () => ({ matches: false }) }));
vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
vi.stubGlobal('location', { href: 'http://x/', search: '', origin: 'http://x', pathname: '/' });
afterAll(() => vi.unstubAllGlobals());

const pozivi: string[] = [];
type Slusac = (d: string, s: unknown) => void;
const server = vi.hoisted(() => ({ slusac: undefined as Slusac | undefined, sesija: null as unknown }));
vi.mock('./supabase', () => {
  const kasnije = async (f: () => object) => {
    await new Promise((r) => setTimeout(r, 40));
    return mreza.ima ? f() : { data: null, error: { message: 'Failed to fetch' } };
  };
  return { GOOGLE_CLIENT_ID: 'x', supabase: {
    auth: {
      onAuthStateChange: (f: Slusac) => { server.slusac = f; setTimeout(() => f('INITIAL_SESSION', server.sesija), 5); },
      getSession: async () => ({ data: { session: server.sesija } }),
      signInWithIdToken: async () => { server.sesija = { user: { id: 'u1', email: 'a@x', user_metadata: {} } }; server.slusac?.('SIGNED_IN', server.sesija); return { error: null }; },
      signOut: async () => { server.sesija = null; server.slusac?.('SIGNED_OUT', null); return { error: null }; }
    },
    from: () => ({ select: () => ({ limit: () => kasnije(() => ({ data: [], error: null })) }) }),
    rpc: (ime: string, t: { p_da?: boolean }) => {
      pozivi.push(ime === 'javi_prijatelje' ? `${ime} ${t.p_da}` : ime);
      return kasnije(() => ({ data: ime === 'spremi_kopiju' ? 1 : null, error: null }));
    }
  } };
});

const { spremiProfilIPlan } = await import('../akcije');
const oblak = await import('./oblak');
const { objaviRang, rangLigeServer } = await import('./liga');
const { procitajRacun } = await import('./racun');
const { javiPrijatelje } = await import('./podsjetniciServer');
const { procitajObavijesti, zapisiObavijesti } = await import('./obavijesti');

describe('the account and the league', () => {
  it('signing in from the League: your place goes out before the standings are read', async () => {
    const profil: Profil = {
      id: 'ja', ime: 'A', spol: 'm', godinaRodjenja: 1995, visina: 180, stazPrijeMjeseci: 12, daniTjedno: 3, trajanje: 60, cilj: 'misici', oprema: 'teretana', problemi: [], iskljuceneVjezbe: [],
      tema: 'auto', sakrijKilazu: false, kreirano: '2026-01-01T00:00:00.000Z'
    };
    await spremiProfilIPlan(profil);
    oblak.pokreni();
    await new Promise((r) => setTimeout(r, 20));
    // The League screen opens the moment the account is known, while the sign-in is still comparing copies.
    const ekran = new Promise<void>((gotovo) => {
      const f = () => {
        if (!procitajRacun().email) return;
        window.removeEventListener('musculus-oblak', f);
        setTimeout(() => void oblak.uskladiZaLigu().then(objaviRang).then(rangLigeServer).then(() => gotovo()), 5);
      };
      window.addEventListener('musculus-oblak', f);
    });
    await oblak.prijaviTokenom('t', 'n');
    await ekran;
    expect(pozivi.indexOf('objavi_rang')).toBeGreaterThan(pozivi.indexOf('spremi_kopiju'));
    expect(pozivi.indexOf('rang_lige')).toBeGreaterThan(pozivi.indexOf('objavi_rang'));
  });

  it('messages turned off without a connection still end with signing out', async () => {
    zapisiObavijesti({ prijatelji: true, pretplata: { endpoint: 'e1', keys: {} } as PushSubscriptionJSON });
    expect(await javiPrijatelje(true)).toBe('da');
    mreza.ima = false;
    zapisiObavijesti({ prijatelji: false });
    expect(await javiPrijatelje(false)).toBe('greska');
    mreza.ima = true;
    pozivi.length = 0;
    await oblak.odjavi();
    expect(pozivi).toContain('javi_prijatelje false');
    expect([procitajRacun().email, procitajObavijesti().prijatelji]).toEqual([null, false]);
  });
});
