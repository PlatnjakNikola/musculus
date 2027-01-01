import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** 0010_odmori.sql on a real Postgres: a rest waits in the database, once for each phone, and nobody can flood it. */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  create schema net; create table net.poslano (url text, body jsonb, headers jsonb);
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$
    insert into net.poslano values (url, body, headers); select 1::bigint $$;
  create schema cron; create table cron.poslovi (ime text primary key, kada text, sto text);
  create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$
    insert into cron.poslovi values (ime, kada, sto) on conflict do nothing; select 1::bigint $$;`;
const migracija = (ime: string) => readFileSync(new URL(`../../supabase/migrations/${ime}.sql`, import.meta.url), 'utf8')
  .replace(/create extension if not exists \w+;/g, '').replace("podsjetnici', 'STAVI_LOZINKU'", "podsjetnici', 'tajna'");

let db: PGlite;
const tel = (n: number) => ({ endpoint: `https://web.push.apple.com/${n}`, keys: { p256dh: 'p', auth: 'a' } });
async function ostavi(n: number, za: number, x: { kraj?: number; mreza?: string; lozinka?: string | null; pretplata?: object; uloga?: string } = {}): Promise<string> {
  await db.exec(`set role ${x.uloga ?? 'anon'}`);
  try {
    return (await db.query<{ r: string }>('select public.cekaj_odmor($1, $2::jsonb, $3, $4, $5) as r',
      [x.lozinka === undefined ? 'tajna' : x.lozinka, JSON.stringify(x.pretplata ?? tel(n)), x.kraj ?? 1000 + n, za, x.mreza ?? 'dom'])).rows[0].r;
  } finally { await db.exec('reset role'); }
}
type Gotov = { pretplata: { endpoint: string }; kraj: number; kada: number };
/** What the database would hand over this many seconds from now. */
const uzmi = async (zaSek: number) => (await db.query<{ r: Gotov[] | null }>('select podsjetnici.uzmi_odmore(now() + make_interval(secs => $1)) as r', [zaSek])).rows[0].r;
const broj = async (t: string) => (await db.query<{ n: number }>(`select count(*)::int as n from podsjetnici.${t}`)).rows[0].n;

describe('rests in the database', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(SUPABASE);
    await db.exec(migracija('0006_podsjetnici'));
    // Twice: running it again must be harmless.
    await db.exec(migracija('0010_odmori'));
    const odgovor = await db.exec(migracija('0010_odmori'));
    expect(odgovor.at(-1)!.rows).toEqual([{ rezultat: 'Rests are ready' }]);
  });
  beforeEach(() => db.exec('delete from podsjetnici.odmori; delete from podsjetnici.zahtjevi; delete from net.poslano;'));

  it('hands a rest over once, shortly before it ends, with the moment it ends', async () => {
    const sada = Date.now();
    expect(await ostavi(1, 90)).toBe('ceka');
    expect(await uzmi(70)).toBeNull();
    const [o] = (await uzmi(80))!;
    expect(o).toMatchObject({ pretplata: tel(1), kraj: 1001 });
    expect(Math.abs(o.kada - sada - 90_000)).toBeLessThan(3000);
    expect(await uzmi(85)).toBeNull();
    expect(await broj('odmori')).toBe(0);
  });

  it('the same rest asked for twice is one message, and a newer rest takes the place of the older', async () => {
    await ostavi(1, 90, { kraj: 5 });
    await ostavi(1, 90, { kraj: 5 });
    expect(await broj('odmori')).toBe(1);
    await ostavi(1, 150, { kraj: 6 });
    expect(await uzmi(100)).toBeNull();
    expect((await uzmi(150))!.map((x) => x.kraj)).toEqual([6]);
  });

  it('a short rest is left to the server, and one the server missed by a minute is dropped', async () => {
    expect(await ostavi(1, 15)).toBe('sam');
    expect(await broj('odmori')).toBe(0);
    await ostavi(1, 60);
    expect(await uzmi(125)).toBeNull();
    expect(await broj('odmori')).toBe(0);
  });

  it('one phone can ask thirty times in ten minutes, and the others next to it aren\'t touched', async () => {
    for (let i = 0; i < 30; i++) expect(await ostavi(1, 60, { kraj: i })).toBe('ceka');
    expect(await ostavi(1, 60)).toBe('telefon');
    expect(await ostavi(2, 60)).toBe('ceka');
    await db.exec(`update podsjetnici.zahtjevi set od = od - interval '11 minutes'`);
    expect(await ostavi(1, 60)).toBe('ceka');
  });

  it('a gym on one Wi-Fi is fine, a flood from one network isn\'t, and other networks don\'t notice', async () => {
    // 150 phones with four rests each in ten minutes.
    for (let n = 0; n < 600; n++) expect(await ostavi(n % 150, 60, { kraj: n, mreza: 'teretana' })).toBe('ceka');
    expect(await ostavi(999, 60, { mreza: 'teretana' })).toBe('mreza');
    expect(await ostavi(999, 60, { mreza: 'dom' })).toBe('ceka');
  });

  it('never keeps more than two thousand rests, whoever asks', async () => {
    await db.exec(`insert into podsjetnici.odmori select 'x' || i, '{}', 0, now() + interval '1 hour' from generate_series(1, 2000) i`);
    expect(await ostavi(1, 60)).toBe('puno');
    expect(await broj('odmori')).toBe(2000);
  });

  it('without the password nothing is kept or counted, and nobody can read or call the rest of it', async () => {
    for (const lozinka of ['kriva', '', null]) await expect(ostavi(1, 60, { lozinka })).rejects.toThrow(/wrong password/);
    await expect(ostavi(1, 60, { uloga: 'authenticated' })).rejects.toThrow(/permission denied/);
    expect([await broj('odmori'), await broj('zahtjevi')]).toEqual([0, 0]);
    await db.exec('set role anon');
    for (const q of ['select * from podsjetnici.odmori', 'select * from podsjetnici.postavke', 'select podsjetnici.uzmi_odmore()', `select podsjetnici.broji('x')`]) await expect(db.query(q), q).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });

  it('takes only real push addresses and possible rests', async () => {
    for (const endpoint of ['https://evil.example/x', 'http://web.push.apple.com/1', 'https://web.push.apple.com.evil.example/1']) await expect(ostavi(1, 60, { pretplata: { ...tel(1), endpoint } }), endpoint).rejects.toThrow(/not a rest/);
    for (const za of [0, -5, 1801]) await expect(ostavi(1, za), String(za)).rejects.toThrow(/not a rest/);
  });

  it('every ten seconds it sends them on with the password, keeps no address of a network, and forgets old counts', async () => {
    await ostavi(1, 16);
    await db.exec(`update podsjetnici.odmori set kada = now() + interval '9 seconds'; update podsjetnici.zahtjevi set od = od - interval '11 minutes'`);
    await ostavi(2, 90);
    await db.exec('select podsjetnici.posalji_odmore(); select podsjetnici.posalji_odmore();');
    const p = (await db.query<{ url: string; body: { odmori: Gotov[] }; headers: Record<string, string> }>('select * from net.poslano')).rows;
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ url: 'https://musculus-psi.vercel.app/api/podsjetnici', body: { odmori: [{ kraj: 1001 }] }, headers: { Authorization: 'Bearer tajna' } });
    expect(await broj('odmori')).toBe(1);
    expect((await db.query<{ tko: string }>('select tko from podsjetnici.zahtjevi order by 1')).rows.map((x) => x.tko.replace(/[0-9a-f]{64}/, 'kod'))).toEqual(['m dom', 't kod']);
    expect((await db.query<{ kada: string }>(`select kada from cron.poslovi where ime = 'musculus-odmori'`)).rows).toEqual([{ kada: '10 seconds' }]);
  });
});
