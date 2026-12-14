import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

/**
 * The cloud backup's rules, run on a real Postgres (PGlite) with the pieces of Supabase they rely on: the anon and
 * authenticated roles, auth.users, and auth.uid() reading the user from the sign-in token. Every test acts as a
 * signed-in user or an anonymous visitor through the same roles the API uses, so a rule that leaks fails here.
 */
const MIGRACIJA = readFileSync(new URL('../../supabase/migrations/0001_kopije.sql', import.meta.url), 'utf8');

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`;

const ANA = '11111111-1111-4111-8111-111111111111';
const BOJAN = '22222222-2222-4222-8222-222222222222';
const kopija = (oznaka: string) => JSON.stringify({ aplikacija: 'rangiraj', verzija: 1, podaci: { oznaka } });

let db: PGlite;

/** Runs a query as a signed-in user (or anonymous with null), then goes back to the owner. */
async function kao<T>(korisnik: string | null, sql: string, parametri: unknown[] = []): Promise<T[]> {
  await db.exec(`set role ${korisnik ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [korisnik ?? '']);
  try {
    return (await db.query<T>(sql, parametri)).rows;
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

const spremi = (korisnik: string | null, oznaka: string, osnova: number, velika = false) =>
  kao<{ r: number | null }>(korisnik, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, $3, $4) as r', [
    velika ? JSON.stringify({ x: 'a'.repeat(5 * 1024 * 1024 + 10) }) : kopija(oznaka), JSON.stringify({ treninga: 3 }), osnova, 'iPhone'
  ]).then((r) => r[0].r);

beforeEach(async () => {
  db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(MIGRACIJA);
  await db.query('insert into auth.users (id, email) values ($1, $2), ($3, $4)', [ANA, 'ana@example.com', BOJAN, 'bojan@example.com']);
});

describe('cloud backup rules', () => {
  it('saves a first copy, then each save needs the revision the phone last saw', async () => {
    expect(await spremi(ANA, 'prva', 0)).toBe(1);
    expect(await spremi(ANA, 'druga', 1)).toBe(2);
    // Another phone still thinks it is revision 1: nothing is written, the app has to ask.
    expect(await spremi(ANA, 'stara', 1)).toBeNull();
    // A phone that never saved does not overwrite an existing copy either.
    expect(await spremi(ANA, 'nova', 0)).toBeNull();
    const [r] = await kao<{ podaci: { podaci: { oznaka: string } }; revizija: number; velicina: number; uredaj: string }>(ANA, 'select podaci, revizija, velicina, uredaj from public.kopije');
    expect([r.podaci.podaci.oznaka, r.revizija, r.uredaj]).toEqual(['druga', 2, 'iPhone']);
    expect(r.velicina).toBeGreaterThan(10);
  });

  it('shows each user only their own copy, and never writes into someone else\'s', async () => {
    await spremi(ANA, 'anina', 0);
    await spremi(BOJAN, 'bojanova', 0);
    expect((await kao<{ user_id: string }>(BOJAN, 'select user_id from public.kopije')).map((r) => r.user_id)).toEqual([BOJAN]);
    expect(await kao(BOJAN, 'select * from public.kopije where user_id = $1', [ANA])).toEqual([]);
    // Bojan saving at Ana's revision changes only his own copy.
    await spremi(BOJAN, 'bojan opet', 1);
    const [ana] = await kao<{ podaci: { podaci: { oznaka: string } } }>(ANA, 'select podaci from public.kopije');
    expect(ana.podaci.podaci.oznaka).toBe('anina');
  });

  it('lets nobody write, change or delete rows directly, not even their own', async () => {
    await spremi(ANA, 'anina', 0);
    await expect(kao(ANA, `insert into public.kopije (user_id, podaci) values ($1, '{}')`, [ANA])).rejects.toThrow(/permission denied/);
    await expect(kao(ANA, `update public.kopije set podaci = '{}'`)).rejects.toThrow(/permission denied/);
    await expect(kao(BOJAN, `update public.kopije set podaci = '{}' where user_id = $1`, [ANA])).rejects.toThrow(/permission denied/);
    await expect(kao(BOJAN, 'delete from public.kopije')).rejects.toThrow(/permission denied/);
  });

  it('gives anonymous visitors nothing', async () => {
    await spremi(ANA, 'anina', 0);
    await expect(kao(null, 'select * from public.kopije')).rejects.toThrow(/permission denied/);
    await expect(spremi(null, 'x', 0)).rejects.toThrow(/permission denied/);
    await expect(kao(null, 'select public.obrisi_racun()')).rejects.toThrow(/permission denied/);
  });

  it('refuses a copy over 5 MB, a summary that is not small, and a list instead of a backup', async () => {
    await expect(spremi(ANA, '', 0, true)).rejects.toThrow(/too large/);
    await expect(kao(ANA, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, 0, null)', [kopija('a'), JSON.stringify({ x: 'a'.repeat(3000) })])).rejects.toThrow(/Bad input/);
    await expect(kao(ANA, `select public.spremi_kopiju('[]'::jsonb, '{}'::jsonb, 0, null)`)).rejects.toThrow(/Not a backup/);
    expect(await kao(ANA, 'select * from public.kopije')).toEqual([]);
  });

  it('deletes the account and its copy, and only that one', async () => {
    await spremi(ANA, 'anina', 0);
    await spremi(BOJAN, 'bojanova', 0);
    await kao(ANA, 'select public.obrisi_racun()');
    expect((await db.query<{ id: string }>('select id from auth.users')).rows.map((r) => r.id)).toEqual([BOJAN]);
    expect((await db.query<{ user_id: string }>('select user_id from public.kopije')).rows.map((r) => r.user_id)).toEqual([BOJAN]);
  });

  it('can be run again on a project that already has it', async () => {
    await spremi(ANA, 'anina', 0);
    await db.exec(MIGRACIJA);
    expect(await spremi(ANA, 'opet', 1)).toBe(2);
  });
});
