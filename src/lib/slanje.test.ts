import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateVAPIDKeys } from 'web-push';

const poslano = vi.hoisted(() => [] as { p: { endpoint: string }; poruka: Record<string, unknown>; o: { TTL: number; topic?: string; vapidDetails: { publicKey: string } }; zaglavlja: object }[]);
const odgovor = vi.hoisted(() => ({ greska: null as { statusCode: number; body: string } | null }));
const cekaju = vi.hoisted(() => [] as Promise<unknown>[]);
// Everything but the call itself is real: the message is encrypted and signed, so a wrong key or option fails here.
vi.mock('web-push', async (original) => {
  const m = await original<typeof import('web-push')>();
  return { ...m, sendNotification: async (p: never, t: string, o: never) => {
    if (odgovor.greska) throw odgovor.greska;
    poslano.push({ p, poruka: JSON.parse(t), o, zaglavlja: m.generateRequestDetails(p, t, o).headers });
  } };
});
vi.mock('@vercel/functions', () => ({ waitUntil: (p: Promise<unknown>) => cekaju.push(p) }));

import { readFileSync } from 'node:fs';
import { BAZA, JAVNI_KLJUC, mreza } from '../../api/_baza';
import { lozinkaPodsjetnika, provjeriPretplatu } from '../../api/_slanje';
import { POST as odmor } from '../../api/odmor';
import { POST as podsjetnici } from '../../api/podsjetnici';

const k = generateVAPIDKeys();
const tel = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: k.publicKey, auth: 'BTBZMqHH6r4Tts7J_aSIgg' } };
const zahtjev = (put: string, tijelo: unknown, zaglavlja: Record<string, string> = {}) =>
  new Request(`https://musculus.test${put}`, { method: 'POST', body: JSON.stringify(tijelo), headers: { origin: 'https://musculus.test', host: 'musculus.test', ...zaglavlja } });

/** The database as the server sees it: what it answers, and everything it was sent. */
const baza = { odgovor: 'sam' as string | number, trazeno: [] as { url: string; zaglavlja: Record<string, string>; tijelo: Record<string, unknown> }[] };
const zapisi = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

describe('the server that sends notifications', () => {
  beforeEach(() => {
    poslano.length = 0; cekaju.length = 0; odgovor.greska = null; process.env.VAPID_PRIVATE_KEY = k.privateKey;
    baza.odgovor = 'sam'; baza.trazeno.length = 0; zapisi.mockClear();
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      baza.trazeno.push({ url, zaglavlja: o.headers as Record<string, string>, tijelo: JSON.parse(o.body as string) });
      if (baza.odgovor === 'ne radi') throw new TypeError('fetch failed');
      return typeof baza.odgovor === 'number' ? new Response('{}', { status: baza.odgovor }) : Response.json(baza.odgovor);
    });
  });

  it('leaves a rest with the database and doesn\'t stay awake for it', async () => {
    baza.odgovor = 'ceka';
    const r = await odmor(zahtjev('/api/odmor', { pretplata: tel, za: 600, kraj: 1_798_000_000_000 }, { 'x-real-ip': '1.2.3.4' }));
    expect(r.status).toBe(202);
    expect([cekaju.length, poslano.length]).toEqual([0, 0]);
    const [t] = baza.trazeno;
    expect(t).toMatchObject({ url: `${BAZA}/rest/v1/rpc/cekaj_odmor`, zaglavlja: { apikey: JAVNI_KLJUC },
      tijelo: { p_lozinka: lozinkaPodsjetnika(k.privateKey), p_pretplata: tel, p_kraj: 1_798_000_000_000, p_za: 600 } });
    // The network goes there only as a code.
    expect(t.tijelo.p_mreza).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(t)).not.toContain('1.2.3.4');
  });

  it('says no when the database counted too many, or doesn\'t answer, and writes down why without anyone\'s address', async () => {
    for (const [o, status] of [['telefon', 429], ['mreza', 429], ['puno', 429], [500, 503], ['ne radi', 503]] as const) {
      baza.odgovor = o;
      expect((await odmor(zahtjev('/api/odmor', { pretplata: tel, za: 60 }))).status, String(o)).toBe(status);
    }
    expect([cekaju.length, poslano.length]).toEqual([0, 0]);
    expect(zapisi.mock.calls.map(([x]) => JSON.parse(x as string))).toEqual(['telefon', 'mreza', 'puno'].map((odbijen) => ({ sto: 'odmor', odbijen })));
  });

  it('sends the rests the database hands back, each in its own second, and only for the database', async () => {
    vi.useFakeTimers();
    const red = { odmori: [{ pretplata: tel, kraj: 7, kada: Date.now() + 9_000 }, { pretplata: { ...tel, endpoint: 'https://web.push.apple.com/drugi' }, kraj: 8, kada: Date.now() - 500 }, { pretplata: { endpoint: 'https://evil.example' }, kraj: 9, kada: 0 }] };
    expect((await podsjetnici(zahtjev('/api/podsjetnici', red, { authorization: 'Bearer kriva' }))).status).toBe(401);
    const r = podsjetnici(zahtjev('/api/podsjetnici', red, { authorization: `Bearer ${lozinkaPodsjetnika(k.privateKey)}` }));
    await vi.advanceTimersByTimeAsync(8_000);
    expect(poslano.map((x) => x.poruka)).toEqual([{ v: 'odmor', kraj: 8 }]);
    await vi.advanceTimersByTimeAsync(1_100);
    expect(poslano.map((x) => x.poruka)).toEqual([{ v: 'odmor', kraj: 8 }, { v: 'odmor', kraj: 7 }]);
    expect(poslano[1].o.TTL).toBe(60);
    expect(await (await r).json()).toEqual({ poslano: 2, od: 3 });
    vi.useRealTimers();
  });

  it('the address and key of the database are the app\'s own', () => {
    const env = readFileSync(new URL('../../.env', import.meta.url), 'utf8');
    for (const x of [`VITE_SUPABASE_URL=${BAZA}`, `VITE_SUPABASE_PUBLISHABLE_KEY=${JAVNI_KLJUC}`]) expect(env.replaceAll('"', '').split('\n')).toContain(x);
  });

  it('a home or a phone with IPv6 is one network, however many addresses it takes', () => {
    expect(mreza('1.2.3.4')).toBe('1.2.3.4');
    expect(['2a01:4f8:c0:1:aaaa::1', '2a01:4f8:c0:1::2', '2a01:4f8:c0:1:1:2:3:4'].map(mreza)).toEqual(Array(3).fill('2a01:4f8:c0:1'));
    expect(mreza('2a01::1')).toBe('2a01:0:0:0');
    expect(mreza('')).toBe('');
  });

  it('before the migration it waits out the rest itself and sends one short message, signed with the app\'s key', async () => {
    baza.odgovor = 404;
    vi.useFakeTimers();
    const r = await odmor(zahtjev('/api/odmor', { pretplata: tel, za: 90, kraj: 1_798_000_000_000 }));
    expect(r.status).toBe(202);
    await vi.advanceTimersByTimeAsync(89_000);
    expect(poslano).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1_500);
    vi.useRealTimers();
    await Promise.all(cekaju);
    expect(poslano).toMatchObject([{ poruka: { v: 'odmor', kraj: 1_798_000_000_000 }, o: { TTL: 60, vapidDetails: { publicKey: k.publicKey } } }]);
    // Apple turned every message away because of it (400 BadWebPushTopic).
    expect(Object.keys(poslano[0].zaglavlja).map((x) => x.toLowerCase())).not.toContain('topic');
  });

  it('a test says how the push service answered', async () => {
    vi.useFakeTimers();
    const proba = async () => { const r = odmor(zahtjev('/api/odmor', { pretplata: tel, za: 5, proba: true })); await vi.advanceTimersByTimeAsync(6_000); return (await r).json(); };
    expect(await proba()).toEqual({ razlog: null });
    odgovor.greska = { statusCode: 400, body: '{"reason":"BadWebPushTopic"}' };
    expect(await proba()).toEqual({ razlog: '400 BadWebPushTopic' });
    odgovor.greska = { statusCode: 410, body: '<html>gone</html>' };
    expect(await proba()).toEqual({ razlog: '410' });
    vi.useRealTimers();
  });

  it('refuses other sites, other addresses and impossible rests', async () => {
    const dobro = { pretplata: tel, za: 60 };
    expect((await odmor(zahtjev('/api/odmor', dobro, { origin: 'https://evil.example' }))).status).toBe(403);
    expect((await odmor(zahtjev('/api/odmor', dobro, { origin: 'null' }))).status).toBe(403);
    for (const x of [null, 5, { za: 60 }, { ...dobro, za: 0 }, { ...dobro, za: 1801 }, { ...dobro, za: 'x' }, { ...dobro, za: 60, proba: true }, { ...dobro, pretplata: { ...tel, endpoint: 'https://evil.example/x' } }]) {
      expect((await odmor(zahtjev('/api/odmor', x))).status, JSON.stringify(x)).toBe(400);
    }
    delete process.env.VAPID_PRIVATE_KEY;
    expect((await odmor(zahtjev('/api/odmor', dobro))).status).toBe(503);
    expect(cekaju).toHaveLength(0);
    // Nothing of that even reached the database.
    expect(baza.trazeno).toHaveLength(0);
  });

  it('before the migration one address can\'t keep more than a hundred rests waiting, and others aren\'t touched by it', async () => {
    baza.odgovor = 404;
    expect((await odmor(zahtjev('/api/odmor', { pretplata: tel, za: 286 }))).status).toBe(400);
    vi.useFakeTimers();
    const trazi = async (ip: string) => (await odmor(zahtjev('/api/odmor', { pretplata: tel, za: 60 }, { 'x-real-ip': ip }))).status;
    const prvih = await Promise.all(Array.from({ length: 103 }, () => trazi('1.2.3.4')));
    expect([prvih.filter((x) => x === 202).length, prvih.filter((x) => x === 429).length]).toEqual([100, 3]);
    expect(await trazi('5.6.7.8')).toBe(202);
    // Once they are sent there is room again.
    await vi.advanceTimersByTimeAsync(61_000);
    vi.useRealTimers();
    await Promise.all(cekaju);
    expect(await trazi('1.2.3.4')).toBe(202);
  });

  it('only calls the push services browsers use', () => {
    for (const e of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://db5p.notify.windows.com/w/?token=x']) expect(provjeriPretplatu({ ...tel, endpoint: e }), e).not.toBeNull();
    for (const e of ['http://fcm.googleapis.com/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:444/x', 'https://a@fcm.googleapis.com/x', 'x']) expect(provjeriPretplatu({ ...tel, endpoint: e }), e).toBeNull();
  });

  it('reminders go out only for the database, which has the password', async () => {
    const red = [{ pretplata: tel, naslov: 'Push today', tekst: 'Keep going.' }, { pretplata: { endpoint: 'https://evil.example' }, naslov: 'x', tekst: '' }];
    expect((await podsjetnici(zahtjev('/api/podsjetnici', { red }, { authorization: 'Bearer kriva' }))).status).toBe(401);
    expect(poslano).toHaveLength(0);
    const r = await podsjetnici(zahtjev('/api/podsjetnici', { red }, { authorization: `Bearer ${lozinkaPodsjetnika(k.privateKey)}` }));
    expect(await r.json()).toEqual({ poslano: 1, od: 2 });
    expect(poslano[0]).toMatchObject({ poruka: { v: 'trening', naslov: 'Push today', tekst: 'Keep going.' }, o: { TTL: 3 * 3600 } });
  });
});
