import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bezPodataka, javiGresku, postaviSlanjeGresaka, prijavaGreske, type Prijava } from './greske';

const pohrana = new Map<string, string>();
const spremiste = {
  getItem: (k: string) => pohrana.get(k) ?? null, setItem: (k: string, v: string) => void pohrana.set(k, v), removeItem: (k: string) => void pohrana.delete(k)
};
beforeEach(() => {
  pohrana.clear();
  vi.stubGlobal('localStorage', spremiste);
  vi.stubGlobal('window', { location: { pathname: '/povijest/12/uredi', hostname: 'musculus-psi.vercel.app' }, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('navigator', { onLine: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', maxTouchPoints: 5 });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('what an error says about a person: nothing', () => {
  it.each([
    [`Unexpected token 'N', "Nikola, 84 kg, "... is not valid JSON`, 'Unexpected token …, …... is not valid JSON'],
    [`Cannot read properties of undefined (reading 'kg')`, 'Cannot read properties of undefined (reading kg)'],
    [`undefined is not an object (evaluating 'x.serije.length')`, 'undefined is not an object (evaluating x.serije.length)'],
    ['No exercise “Mamin čučanj” for nikola@example.com at https://x.hr/a?kod=ABC', 'No exercise … for (email) at (address)'],
    ['Row 1234567 of 12', 'Row # of 12'],
    ['a\n  b', 'a b']
  ])('%s', (pise, ostaje) => expect(bezPodataka(pise)).toBe(ostaje));

  it('the screen without its number, the place in the code, the version and the kind of phone', () => {
    const e = new TypeError('x is not a function');
    e.stack = 'TypeError: x is not a function\n at https://musculus-psi.vercel.app/assets/Trening-BxY_1.js:1:2345\n at https://musculus-psi.vercel.app/assets/index-a.js:2:2';
    expect(prijavaGreske('app', e, '/vjezba/v_moja_vjezba', 'iPhone', 'abc1234')).toEqual({
      p_vrsta: 'app', p_poruka: 'TypeError: x is not a function (Trening-BxY_1.js:1:2345)', p_mjesto: '/vjezba/:id', p_verzija: 'abc1234', p_platforma: 'iPhone'
    });
    // What Supabase hands back isn't an Error, and an address of its own isn't a screen.
    expect(prijavaGreske('sync', { message: 'value too long', code: '22001' }, '/nema/ovoga', 'iPhone', 'a')).toMatchObject({ p_poruka: 'Error: value too long', p_mjesto: '' });
  });
});

describe('counting', () => {
  const poslano: Prijava[] = [], salji = async (p: Prijava) => void poslano.push(p);
  beforeEach(() => void poslano.splice(0));

  it('the same error once a day, and at most ten a day from one phone', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-05T10:00:00Z') });
    expect(await javiGresku('app', new Error('first'), salji)).toBe(true);
    expect(await javiGresku('app', new Error('first'), salji)).toBe(false);
    for (let i = 0; i < 20; i++) await javiGresku('app', new Error(`other ${'x'.repeat(i)}`), salji);
    expect(poslano).toHaveLength(10);
    expect(poslano[0]).toMatchObject({ p_mjesto: '/povijest/:id/uredi', p_platforma: 'iPhone' });
    vi.setSystemTime(new Date('2027-01-06T10:00:00Z'));
    expect(await javiGresku('app', new Error('first'), salji)).toBe(true);
  });

  it('nothing for a lost connection, a page being left, a phone offline, or someone who turned it off', async () => {
    for (const t of ['Failed to fetch', 'Load failed', 'The operation was aborted.', 'Failed to fetch dynamically imported module: https://x/y.js', 'signal timed out']) {
      expect(await javiGresku('sync', new TypeError(t), salji), t).toBe(false);
    }
    vi.stubGlobal('navigator', { ...navigator, onLine: false });
    expect(await javiGresku('app', new Error('x'), salji)).toBe(false);
    vi.stubGlobal('navigator', { ...navigator, onLine: true });
    postaviSlanjeGresaka(false);
    expect(await javiGresku('app', new Error('x'), salji)).toBe(false);
    postaviSlanjeGresaka(true);
    expect(await javiGresku('app', new Error('x'), salji)).toBe(true);
    expect(poslano).toHaveLength(1);
  });

  it('a phone that is full or can\'t open its database is told apart from a broken screen', async () => {
    const puna = Object.assign(new Error('QuotaExceededError: the quota has been exceeded.'), { name: 'AbortError' });
    await javiGresku('app', puna, salji);
    await javiGresku('app', Object.assign(new Error('Another connection wants to delete it'), { name: 'DatabaseClosedError' }), salji);
    await javiGresku('app', new RangeError('Invalid time value'), salji);
    expect(poslano.map((p) => p.p_vrsta)).toEqual(['baza', 'baza', 'app']);
  });

  it('a server that doesn\'t answer, or storage that is blocked, never makes a second error', async () => {
    expect(await javiGresku('app', new Error('x'), () => Promise.reject(new Error('500')))).toBe(false);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    expect(await javiGresku('app', new Error('y'), salji)).toBe(false);
    expect(poslano).toEqual([]);
  });
});
