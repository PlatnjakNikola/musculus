import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** 0006_podsjetnici.sql on a real Postgres: who can write, what's handed over and what never gets out. */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  create schema net; create table net.poslano (url text, body jsonb, headers jsonb);
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$
    insert into net.poslano values (url, body, headers); select 1::bigint $$;
  create schema cron; create table cron.poslovi (ime text primary key, kada text, sto text);
  create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$
    insert into cron.poslovi values (ime, kada, sto) on conflict do nothing; select 1::bigint $$;`;
const sql = readFileSync(new URL('../../supabase/migrations/0006_podsjetnici.sql', import.meta.url), 'utf8')
  .replace(/create extension if not exists \w+;/g, '').replaceAll('STAVI_LOZINKU', 'tajna');

let db: PGlite;
const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002';
const tel = (n: number) => ({ endpoint: `https://web.push.apple.com/${n}`, keys: { p256dh: 'p', auth: 'a' } });
const za = (min: number, n = 'Push today') => ({ k: new Date(Date.now() + min * 60_000).toISOString(), n, t: 'x' });

async function kao(uloga: string, uid: string, upit: string, par: unknown[] = []) {
  await db.exec(`set role ${uloga}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try { return (await db.query<{ r: number }>(upit, par)).rows; } finally { await db.exec('reset role'); }
}
const postavi = async (uid: string, p: object, red: object[] | null) =>
  (await kao('authenticated', uid, 'select public.postavi_podsjetnike($1::jsonb, $2::jsonb) as r', [JSON.stringify(p), red && JSON.stringify(red)]))[0].r;
const uzmi = async (min: number) =>
  (await db.query<{ r: { naslov: string; pretplata: { endpoint: string } }[] | null }>('select podsjetnici.uzmi_dospjele($1::timestamptz) as r', [new Date(Date.now() + min * 60_000).toISOString()])).rows[0].r;

describe('reminders in the database', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(SUPABASE);
    // Twice: running it again must be harmless.
    await db.exec(sql);
    await db.exec(sql);
    await db.query('insert into auth.users values ($1), ($2)', [A, B]);
  });
  beforeEach(() => db.exec('delete from podsjetnici.telefoni; delete from net.poslano;'));

  it('hands over what is due once, and drops what is over two hours late', async () => {
    expect(await postavi(A, tel(1), [za(10), za(60 * 24, 'Pull today')])).toBe(2);
    expect(await uzmi(5)).toBeNull();
    expect((await uzmi(12))!.map((x) => [x.naslov, x.pretplata.endpoint])).toEqual([['Push today', 'https://web.push.apple.com/1']]);
    expect(await uzmi(13)).toBeNull();
    // The server was away for a whole day and more: too late to remind of anything.
    expect(await uzmi(60 * 24 + 121)).toBeNull();
    expect(await uzmi(60 * 24 + 122)).toBeNull();
  });

  it('a new list replaces the old one, an empty one ends them, and junk stays out', async () => {
    await postavi(A, tel(1), [za(10)]);
    await postavi(A, tel(1), [za(20, 'Legs today'), za(-5, 'past'), za(60 * 24 * 60, 'too far'), za(30, '')]);
    expect((await uzmi(25))!.map((x) => x.naslov)).toEqual(['Legs today']);
    await postavi(A, tel(1), [za(10)]);
    expect(await postavi(A, tel(1), [])).toBe(0);
    expect(await uzmi(15)).toBeNull();
    for (const endpoint of ['https://evil.example/x', 'http://web.push.apple.com/1', 'https://web.push.apple.com.evil.example/1']) {
      await expect(postavi(A, { ...tel(1), endpoint }, [za(10)]), endpoint).rejects.toThrow(/not a push address/);
    }
  });

  it('a phone belongs to whoever is signed in on it, five phones at most, and a deleted account leaves nothing', async () => {
    await postavi(A, tel(1), [za(10)]);
    await postavi(B, tel(1), [za(10, 'Pull today')]);
    expect((await uzmi(12))!.map((x) => x.naslov)).toEqual(['Pull today']);
    for (let i = 1; i <= 7; i++) await postavi(A, tel(i), [za(10)]);
    expect((await db.query<{ n: number }>('select count(*)::int n from podsjetnici.telefoni where user_id = $1', [A])).rows[0].n).toBe(5);
    await db.query('delete from auth.users where id = $1', [A]);
    expect((await db.query<{ n: number }>('select count(*)::int n from podsjetnici.telefoni where user_id = $1', [A])).rows[0].n).toBe(0);
    await db.query('insert into auth.users values ($1)', [A]);
  });

  it('nobody without an account writes, and no one reads the phones or the password', async () => {
    await expect(kao('anon', '', 'select public.postavi_podsjetnike(null, null)')).rejects.toThrow(/permission denied/);
    await expect(kao('authenticated', '', 'select public.postavi_podsjetnike(null, null)')).rejects.toThrow(/not signed in/);
    for (const u of ['anon', 'authenticated']) {
      for (const q of ['select * from podsjetnici.telefoni', 'select * from podsjetnici.postavke', 'select podsjetnici.uzmi_dospjele()', 'select podsjetnici.posalji()']) {
        await expect(kao(u, A, q), `${u}: ${q}`).rejects.toThrow(/permission denied/);
      }
    }
  });

  it('the clock calls the app\'s server with the password, only when there is something to send', async () => {
    expect((await db.query<{ sto: string }>('select * from cron.poslovi')).rows).toMatchObject([{ ime: 'musculus-podsjetnici', kada: '*/5 * * * *' }]);
    await db.query('select podsjetnici.posalji()');
    expect((await db.query('select * from net.poslano')).rows).toHaveLength(0);
    await postavi(A, tel(1), [za(10)]);
    await db.query(`update podsjetnici.telefoni set red = jsonb_set(red, '{0,k}', to_jsonb(to_char((now() - interval '1 minute') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))`);
    await db.query('select podsjetnici.posalji()');
    expect((await db.query('select * from net.poslano')).rows).toMatchObject([{
      url: 'https://musculus-psi.vercel.app/api/podsjetnici', headers: { Authorization: 'Bearer tajna' }, body: { red: [{ naslov: 'Push today', tekst: 'x' }] }
    }]);
  });
});
