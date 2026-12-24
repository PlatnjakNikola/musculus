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

import { lozinkaPodsjetnika, provjeriPretplatu } from '../../api/_slanje';
import { POST as odmor } from '../../api/odmor';
import { POST as podsjetnici } from '../../api/podsjetnici';

const k = generateVAPIDKeys();
const tel = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: k.publicKey, auth: 'BTBZMqHH6r4Tts7J_aSIgg' } };
const zahtjev = (put: string, tijelo: unknown, zaglavlja: Record<string, string> = {}) =>
  new Request(`https://musculus.test${put}`, { method: 'POST', body: JSON.stringify(tijelo), headers: { origin: 'https://musculus.test', host: 'musculus.test', ...zaglavlja } });

describe('the server that sends notifications', () => {
  beforeEach(() => { poslano.length = 0; cekaju.length = 0; odgovor.greska = null; process.env.VAPID_PRIVATE_KEY = k.privateKey; });

  it('waits out the rest and sends one short message, signed with the app\'s key', async () => {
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
    for (const x of [{ za: 60 }, { ...dobro, za: 0 }, { ...dobro, za: 600 }, { ...dobro, za: 'x' }, { ...dobro, pretplata: { ...tel, endpoint: 'https://evil.example/x' } }]) {
      expect((await odmor(zahtjev('/api/odmor', x))).status, JSON.stringify(x)).toBe(400);
    }
    delete process.env.VAPID_PRIVATE_KEY;
    expect((await odmor(zahtjev('/api/odmor', dobro))).status).toBe(503);
    expect(cekaju).toHaveLength(0);
  });

  it('one address can\'t keep more than a hundred rests waiting, and others aren\'t touched by it', async () => {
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
