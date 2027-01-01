import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ADRESE } from './adrese';
import { prijavaGreske } from './greske';

const SQL = readFileSync(new URL('../../supabase/migrations/0011_greske.sql', import.meta.url), 'utf8');
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; grant usage on schema public to anon, authenticated;
    create schema cron; create table cron.job (jobid bigint, jobname text); create table cron.job_run_details (jobid bigint, status text, start_time timestamptz);`);
  await db.exec(SQL);
  // Safe to run twice.
  await db.exec(SQL);
});
afterAll(() => db.close());
beforeEach(() => db.exec('truncate zapisi.greske; truncate cron.job; truncate cron.job_run_details'));

const kaoStranac = async <T>(sql: string, p: unknown[] = []) => {
  await db.exec('set role anon');
  try { return (await db.query<T>(sql, p)).rows; } finally { await db.exec('reset role'); }
};
const javi = (...x: unknown[]) => kaoStranac('select public.javi_gresku($1, $2, $3, $4, $5)', x);
const redovi = async () => (await db.query<{ vrsta: string; poruka: string; broj: number }>('select vrsta, poruka, broj from zapisi.greske order by 1, 2')).rows;
const zdravlje = async (sati = 24) => (await kaoStranac<{ z: { nove: number; puta: Record<string, number>; sat: Record<string, boolean> } }>('select public.zdravlje($1) as z', [sati]))[0].z;

describe('errors on the server', () => {
  it('the same one the same day is one row with a number', async () => {
    for (let i = 0; i < 3; i++) await javi('app', 'TypeError: x', '/trening', 'abc1234', 'iPhone');
    await javi('app', 'TypeError: x', '/trening', 'abc1234', 'Android');
    await javi('push', 'fcm.googleapis.com: 403', '', 'abc1234', 'server');
    expect(await redovi()).toEqual([{ vrsta: 'app', poruka: 'TypeError: x', broj: 3 }, { vrsta: 'app', poruka: 'TypeError: x', broj: 1 }, { vrsta: 'push', poruka: 'fcm.googleapis.com: 403', broj: 1 }]);
  });

  it('takes what the app sends from every screen', async () => {
    for (const a of Object.keys(ADRESE)) {
      const p = prijavaGreske('baza', new Error('čudno\u0000 “ime” 12345'), a.replace(/:\w+/g, '7'), 'Android app', 'abc1234');
      expect(p.p_mjesto).toBe(a.replace('/povijest/7', '/povijest/:id'));
      await javi(...Object.values(p));
    }
    expect((await redovi()).every((r) => r.poruka === 'Error: čudno … #')).toBe(true);
  });

  it('and nothing else: another kind, a long address, a text for a version, an empty message', async () => {
    for (const x of [['sport', 'a', '', 'v', 'iPhone'], ['app', 'a', `/${'a'.repeat(80)}`, 'v', 'iPhone'], ['app', 'a', '/povijest/12', 'v', 'iPhone'], ['app', 'a', '', 'Nikola Platnjak', 'iPhone'], ['app', 'a', '', 'v', 'Nokia'], ['app', '', '', 'v', 'iPhone'], ['app', null, null, null, null]]) {
      await expect(javi(...x), JSON.stringify(x)).rejects.toThrow('not an error report');
    }
    await javi('app', 'b'.repeat(5000), '', 'v', 'iPhone');
    expect((await redovi()).map((r) => r.poruka.length)).toEqual([200]);
  });

  it('a flood stops at 300 kinds a day, and the ones already there are still counted', async () => {
    await db.exec(`insert into zapisi.greske select (now() at time zone 'utc')::date, 'app', 'e' || n, '', 'v', 'iPhone', 1, now(), now() from generate_series(1, 300) n`);
    await javi('app', 'one more', '', 'v', 'iPhone');
    await javi('app', 'e7', '', 'v', 'iPhone');
    const r = await redovi();
    expect(r).toHaveLength(300);
    expect(r.find((x) => x.poruka === 'e7')?.broj).toBe(2);
  });

  it('old ones go after 60 days', async () => {
    await db.exec(`insert into zapisi.greske select (now() at time zone 'utc')::date - n, 'app', 'old', '', 'v', 'iPhone', 1, now() - n * interval '1 day', now() - n * interval '1 day' from unnest(array[59, 60, 61, 300]) n`);
    await javi('app', 'new', '', 'v', 'iPhone');
    expect((await redovi()).filter((x) => x.poruka === 'old')).toHaveLength(2);
  });

  it('nobody can read what an error was, only how many there are', async () => {
    await javi('app', 'TypeError: x', '/trening', 'abc1234', 'iPhone');
    await expect(kaoStranac('select * from zapisi.greske')).rejects.toThrow(/permission denied/);
    expect(JSON.stringify(await zdravlje())).not.toContain('TypeError');
  });
});

describe('how the app is', () => {
  it('a kind of error is new until it was met before the last so many hours, in any version', async () => {
    await db.exec(`insert into zapisi.greske values ((now() at time zone 'utc')::date - 3, 'app', 'known', '', 'v1', 'iPhone', 4, now() - interval '3 days', now() - interval '3 days')`);
    await javi('app', 'known', '', 'v2', 'Android');
    expect(await zdravlje()).toMatchObject({ nove: 0, puta: { app: 1 } });
    await javi('sync', 'fresh', '', 'v2', 'Android');
    await javi('sync', 'fresh', '', 'v2', 'iPhone');
    expect(await zdravlje()).toMatchObject({ nove: 1, puta: { app: 1, sync: 2 } });
  });

  it('the database\'s clock is late when its last good run is', async () => {
    expect((await zdravlje()).sat).toEqual({ 'musculus-odmori': true, 'musculus-podsjetnici': true });
    await db.exec(`insert into cron.job values (1, 'musculus-odmori'), (2, 'musculus-podsjetnici');
      insert into cron.job_run_details values (1, 'succeeded', now() - interval '10 seconds'), (2, 'failed', now() - interval '2 minutes'), (2, 'succeeded', now() - interval '40 minutes')`);
    expect((await zdravlje()).sat).toEqual({ 'musculus-odmori': true, 'musculus-podsjetnici': false });
  });
});
