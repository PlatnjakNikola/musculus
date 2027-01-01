import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The whole database after every migration in the folder, on a real Postgres (PGlite): who may touch what. The lists are
 * exact, so a new table or function fails here until someone decides who it is for. What each function does is tested in
 * the files next to this one; here a stranger tries all of them with other people's ids.
 */
const MAPA = new URL('../../supabase/migrations/', import.meta.url);
const MIGRACIJE = readdirSync(MAPA).filter((f) => f.endsWith('.sql')).sort();
const SHEME = `('public', 'liga', 'podsjetnici', 'zapisi')`;

/**
 * What a visitor may call: what the app's own server calls that way, with a password (0010_odmori.sql), and counting an
 * error, which also happens to people who never signed in (0011_greske.sql).
 */
const ZA_POSJETITELJE = ['cekaj_odmor', 'javi_gresku', 'zdravlje'];
/** What the app may call when someone is signed in. */
const ZA_PRIJAVLJENE = [
  'azuriraj_ligu', 'dots_ljestvica', 'izbaci_iz_male_lige', 'javi_gresku', 'javi_prijatelje', 'mala_liga', 'moja_liga', 'moje_male_lige', 'moje_sezone', 'napusti_malu_ligu',
  'objavi_rang', 'objavi_tjedne', 'obrisi_malu_ligu', 'obrisi_racun', 'postavi_dijeljenje', 'postavi_igraca', 'postavi_podsjetnike', 'pozivnica',
  'preimenuj_malu_ligu', 'pridruzi_se', 'prijatelji', 'rang_lige', 'saka', 'spremi_kopiju', 'stvori_malu_ligu', 'zdravlje'
];

const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role supabase_auth_admin nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema net;
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ select 1::bigint $$;
  create schema cron;
  create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$ select 1::bigint $$;`;

let db: PGlite;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [ANA, BOJAN, STRANAC] = [id(1), id(2), id(3)];
const redovi = async <T>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;

async function kao<T = { r: unknown }>(uid: string, sql: string, p: unknown[] = []): Promise<T[]> {
  await db.exec('set role authenticated');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try {
    return (await db.query<T>(sql, p)).rows;
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE);
  for (const f of MIGRACIJE) await db.exec(readFileSync(new URL(f, MAPA), 'utf8').replace(/create extension if not exists \w+;/g, ''));
});
afterAll(() => db.close());

describe('who may touch what', () => {
  it('every table has row level security', async () => {
    const t = await redovi<{ ime: string; rls: boolean }>(`select n.nspname || '.' || c.relname as ime, c.relrowsecurity as rls
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ${SHEME} and c.relkind in ('r', 'p') order by 1`);
    expect(t.length).toBeGreaterThan(12);
    expect(t.filter((x) => !x.rls).map((x) => x.ime)).toEqual([]);
  });

  it('nobody has direct rights on a table, but for reading their own backup', async () => {
    const prava = await redovi<{ r: string }>(`select n.nspname || '.' || c.relname || ' ' || u.uloga || ' ' || p.pravo as r
      from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated']) u(uloga),
      unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p(pravo)
      where n.nspname in ${SHEME} and c.relkind in ('r', 'p', 'v', 'm') and has_table_privilege(u.uloga, c.oid, p.pravo)`);
    expect(prava.map((x) => x.r)).toEqual(['public.kopije authenticated select']);
    const pravila = await redovi<{ r: string }>(`select schemaname || '.' || tablename || ': ' || cmd || ' ' || qual as r from pg_policies where schemaname in ${SHEME}`);
    expect(pravila).toHaveLength(1);
    expect(pravila[0].r).toMatch(/^public\.kopije: SELECT .*auth\.uid\(\).* = user_id/);
  });

  it('a visitor can call only what has a password or counts an error, and someone signed in only what the app needs', async () => {
    const smije = (uloga: string) => redovi<{ ime: string }>(`select n.nspname || '.' || p.proname as ime from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ${SHEME} and has_function_privilege($1, p.oid, 'execute') order by 1`, [uloga]).then((r) => r.map((x) => x.ime));
    expect(await smije('anon')).toEqual(ZA_POSJETITELJE.map((f) => `public.${f}`));
    expect(await smije('authenticated')).toEqual(ZA_PRIJAVLJENE.map((f) => `public.${f}`));
    const opis = readFileSync(new URL('../../docs/how-it-works.md', import.meta.url), 'utf8');
    for (const f of [...ZA_POSJETITELJE, ...ZA_PRIJAVLJENE]) expect(opis, `${f} in docs/how-it-works.md`).toContain(`\`${f}\``);
  });

  it('every function looks things up only where it says, so a table with the same name elsewhere can\'t fool it', async () => {
    const f = await redovi<{ ime: string; put: string | null }>(`select n.nspname || '.' || p.proname as ime, array_to_string(p.proconfig, ',') as put
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ${SHEME}`);
    expect(f.length).toBeGreaterThan(40);
    expect(f.filter((x) => x.put !== 'search_path=""').map((x) => x.ime)).toEqual([]);
  });
});

describe('a stranger with other people\'s ids', () => {
  let liga: string, clanAna: string, clanBojan: string, vijest: string;
  /** Everything that belongs to the two friends. */
  const stanje = async () => Object.fromEntries(await Promise.all([
    ['auth.users', 'id'], ['public.kopije', 'user_id'], ['liga.igraci', 'user_id'], ['liga.rang', 'user_id'], ['liga.tjedni', 'user_id'], ['liga.clanovi_male', 'user_id'],
    ['liga.male_lige', 'vlasnik'], ['liga.vijesti', 'user_id'], ['liga.sake', 'user_id'], ['podsjetnici.telefoni', 'user_id'], ['podsjetnici.prijatelji', 'user_id']
  ].map(async ([t, stupac]) => [t, await redovi(`select to_jsonb(x) as r from ${t} x where x.${stupac} in ($1, $2) order by 1`, [ANA, BOJAN])])));
  const tel = (n: number) => JSON.stringify({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'p', auth: 'a' } });

  beforeAll(async () => {
    for (const [uid, ime] of [[ANA, 'Ana Anic'], [BOJAN, 'Bojan Bojic'], [STRANAC, 'Netko Treci']]) {
      await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [uid, `${uid}@example.com`, JSON.stringify({ full_name: ime })]);
      await kao(uid, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, 0, $3)', [JSON.stringify({ podaci: { treninzi: [], tajna: ime } }), '{}', 'test']);
      await kao(uid, 'select public.azuriraj_ligu(null)');
    }
    await kao(ANA, 'select public.stvori_malu_ligu($1)', ['Ekipa']);
    const [l] = await redovi<{ id: string; kod: string }>('select id, kod from liga.male_lige');
    liga = l.id;
    await kao(BOJAN, 'select public.pridruzi_se($1)', [l.kod]);
    clanAna = (await redovi<{ clan: string }>('select clan from liga.clanovi_male where user_id = $1', [ANA]))[0].clan;
    clanBojan = (await redovi<{ clan: string }>('select clan from liga.clanovi_male where user_id = $1', [BOJAN]))[0].clan;
    await kao(ANA, 'select public.postavi_podsjetnike($1::jsonb, $2::jsonb)', [tel(1), '[]']);
    await kao(ANA, 'select public.javi_prijatelje($1::jsonb, true)', [tel(1)]);
    await db.query(`insert into liga.vijesti (user_id, vrsta, sto, kljuc) values ($1, 'liga', '3', 'proba')`, [ANA]);
    vijest = (await redovi<{ id: string }>('select id from liga.vijesti'))[0].id;
  });

  it('sees nothing of theirs, whichever id is asked for', async () => {
    expect(await kao(STRANAC, 'select user_id from public.kopije')).toEqual([{ user_id: STRANAC }]);
    expect(await kao(STRANAC, 'select podaci from public.kopije where user_id = $1', [ANA])).toEqual([]);
    const inace = await kao(STRANAC, 'select public.mala_liga($1) as r', [liga]).then((r) => r[0].r, () => null);
    expect(inace).toBeNull();
    expect((await kao(STRANAC, 'select public.moje_male_lige() as r'))[0].r).toEqual([]);
    expect(JSON.stringify((await kao(STRANAC, 'select public.prijatelji() as r'))[0].r)).not.toMatch(/Ana|Bojan/);
  });

  it('changes nothing of theirs: every function that takes an id or a phone leaves their rows as they were', async () => {
    const prije = await stanje();
    expect(prije['liga.clanovi_male']).toHaveLength(2);
    expect(prije['liga.vijesti']).toHaveLength(1);
    const pokusaji: [string, unknown[]][] = [
      ['public.preimenuj_malu_ligu($1, $2)', [liga, 'Moja']], ['public.obrisi_malu_ligu($1)', [liga]], ['public.napusti_malu_ligu($1)', [liga]],
      ['public.izbaci_iz_male_lige($1, $2)', [liga, clanAna]], ['public.saka($1)', [vijest]],
      // Someone else's id slipped into what is sent.
      ['public.objavi_rang($1::jsonb, null)', [JSON.stringify({ user_id: ANA, sezona: 1, liga: 7, divizija: 2, xp: 9999 })]],
      ['public.objavi_tjedne($1::jsonb)', [JSON.stringify([{ user_id: ANA, t: '2026-12-21', plan: 3, gotovo: 3, odmor: false }])]],
      ['public.spremi_kopiju($1::jsonb, $2::jsonb, 1, $3)', [JSON.stringify({ user_id: ANA, podaci: {} }), '{}', 'x']],
      ['public.postavi_igraca($1, false)', ['Ana Anic']], ['public.postavi_dijeljenje(false)', []]
    ];
    for (const [poziv, p] of pokusaji) await kao(STRANAC, `select ${poziv}`, p).catch(() => undefined);
    expect(await stanje()).toEqual(prije);
    // And the stranger's own account, deleted, takes nobody else with it.
    await kao(STRANAC, 'select public.obrisi_racun()');
    expect(await stanje()).toEqual(prije);
  });

  it('a member who isn\'t the owner can\'t rename the league, delete it or remove anyone', async () => {
    const prije = await stanje();
    for (const [poziv, p] of [['public.preimenuj_malu_ligu($1, $2)', [liga, 'Moja']], ['public.obrisi_malu_ligu($1)', [liga]], ['public.izbaci_iz_male_lige($1, $2)', [liga, clanAna]]] as [string, unknown[]][]) {
      await kao(BOJAN, `select ${poziv}`, p).catch(() => undefined);
    }
    expect(await stanje()).toEqual(prije);
  });

  it('and the owner can: the calls above were refused for who made them, not for how they were made', async () => {
    await kao(ANA, 'select public.preimenuj_malu_ligu($1, $2)', [liga, 'Moja']);
    await kao(BOJAN, 'select public.saka($1)', [vijest]);
    expect(await redovi('select ime from liga.male_lige')).toEqual([{ ime: 'Moja' }]);
    expect(await redovi('select user_id from liga.sake')).toEqual([{ user_id: BOJAN }]);
    await kao(ANA, 'select public.izbaci_iz_male_lige($1, $2)', [liga, clanBojan]);
    expect(await redovi('select user_id from liga.clanovi_male')).toEqual([{ user_id: ANA }]);
    await kao(ANA, 'select public.obrisi_malu_ligu($1)', [liga]);
    expect(await redovi('select id from liga.male_lige')).toEqual([]);
  });
});
