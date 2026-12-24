import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * 0009_popravci.sql on a real Postgres (PGlite), through the same roles the API uses, as in prijateljiServer.test.ts. The
 * owner runs it by hand, so it also has to come out the same with or without 0008 before it, and when it's run again.
 */
const datoteka = (ime: string) => readFileSync(new URL(`../../supabase/migrations/${ime}`, import.meta.url), 'utf8').replace(/create extension if not exists \w+;/g, '');
const PRIJE = ['0001_kopije.sql', '0002_liga.sql', '0003_osam_liga.sql', '0004_rang_liga.sql', '0005_preimenuj_ligu.sql', '0006_podsjetnici.sql', '0007_prijatelji.sql'];
const OSAM = '0008_pocetak_sezone.sql';
const DEVET = '0009_popravci.sql';

const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role supabase_auth_admin nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
  grant usage on schema auth, public to anon, authenticated;
  grant usage on schema auth to supabase_auth_admin; grant all on auth.users to supabase_auth_admin;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema net; create table net.poslano (body jsonb);
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$
    insert into net.poslano values (body); select 1::bigint $$;
  create schema cron;
  create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$ select 1::bigint $$;`;
const POMICNI_SAT = `create or replace function liga.sada() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('musculus.sada', true), '')::timestamptz, now()) $$;`;

let db: PGlite;
const revizije = new Map<string, number>();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sada = (iso: string) => db.query(`select set_config('musculus.sada', $1, false)`, [iso]);
const tel = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'p', auth: 'a' } });

async function kao<T = Record<string, unknown>>(uid: string, sql: string, parametri: unknown[] = []): Promise<T[]> {
  await db.exec('set role authenticated');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try {
    return (await db.query<T>(sql, parametri)).rows;
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}
const jedan = async <T>(uid: string, sql: string, parametri: unknown[] = []) => (await kao<{ r: T }>(uid, sql, parametri))[0].r;

async function osoba(n: number, ime: string) {
  await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id(n), `o${n}@example.com`, JSON.stringify({ full_name: ime })]);
  return id(n);
}
async function spremi(uid: string, podaci: object) {
  const r = await jedan<number>(uid, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, $3, $4) as r', [JSON.stringify({ aplikacija: 'rangiraj', verzija: 1, podaci }), '{}', revizije.get(uid) ?? 0, 'test']);
  revizije.set(uid, Number(r));
}
const treninzi = (...kad: string[]) => ({ treninzi: kad.map((d) => ({ datum: d, zavrseno: d, danNaziv: 'A' })) });
const tjedan = (uid: string, t: string, plan: number, gotovo: number) => kao(uid, 'select public.objavi_tjedne($1::jsonb)', [JSON.stringify([{ t, plan, gotovo, odmor: false }])]);
const mjesto = (uid: string, stanje: object | null, javno: object | null = null) => kao(uid, 'select public.objavi_rang($1::jsonb, $2::jsonb)', [stanje && JSON.stringify(stanje), javno && JSON.stringify(javno)]);
const bodovi = async (uid: string) => (await db.query<{ bodovi: number }>('select bodovi from liga.rang where user_id = $1', [uid])).rows[0].bodovi;

interface Duel { liga: string; par?: string; pobjeda?: boolean; ljudi: { ime: string; ja: boolean; postotak: number; pobjeda: number | boolean }[] }
interface Odg { dvoboji: Duel[]; prosli: Duel[]; vijesti: { vrsta: string; sto: string }[] }
const pogled = (uid: string) => jedan<Odg>(uid, 'select public.prijatelji() as r');
const poslano = async () => {
  await db.exec('select podsjetnici.posalji()');
  const r = (await db.query<{ body: { red: { naslov: string; tekst: string; pretplata: { endpoint: string } }[] } }>('delete from net.poslano returning body')).rows;
  return r.flatMap((x) => x.body.red.map((m) => [m.pretplata.endpoint.split('/').at(-1), m.naslov, m.tekst]));
};
async function druzina(ime: string, ...ljudi: string[]) {
  const l = await jedan<{ id: string; kod: string }>(ljudi[0], 'select public.stvori_malu_ligu($1) as r', [ime]);
  for (const u of ljudi.slice(1)) await kao(u, 'select public.pridruzi_se($1)', [l.kod]);
  return l;
}
async function nova(...poslije: string[]) {
  // Each database takes a lot of memory, and this file goes through many.
  await db?.close();
  db = new PGlite();
  revizije.clear();
  await db.exec(SUPABASE);
  for (const f of PRIJE) await db.exec(datoteka(f));
  for (const f of poslije) await db.exec(datoteka(f));
  await db.exec(POMICNI_SAT);
}

const TJ = '2027-01-04';
let n: string, s: string;
afterAll(() => db.close());
beforeEach(async () => {
  await nova(OSAM, DEVET);
  await sada('2027-01-10 12:00+01');
  n = await osoba(1, 'Nikola Platnjak'); s = await osoba(2, 'Sogi Horvat');
});

describe('points against the backup', () => {
  it('days that don\'t exist count for nothing, and a real one never more than two of the app\'s own days', async () => {
    const izmisljeni = Array.from({ length: 3000 }, (_, k) => ({ datum: `2027-01-0${String.fromCodePoint(0x4e00 + k)}`, xp: 600 }));
    await spremi(n, { xp: [...izmisljeni, { datum: '2027-02-31T10:00:00.000Z', xp: 600 }, ...Array.from({ length: 9 }, (_, k) => ({ datum: `2027-01-05T1${k}:00:00.000Z`, xp: 600 }))] });
    await mjesto(n, { sezona: 1, liga: 7, divizija: 2, xp: 9_000_000 });
    expect(await bodovi(n)).toBe(1340);
  });

  it('a season starts at midnight where the person is', async () => {
    // Auckland: Monday 14 December 2026, 7 in the morning. In Zagreb it's still Sunday, before the first season.
    await spremi(n, { xp: [{ datum: '2026-12-13T18:00:00.000Z', xp: 250 }] });
    await mjesto(n, { sezona: 1, liga: 0, divizija: 0, xp: 250 });
    expect(await bodovi(n)).toBe(250);
  });

  it('a made-up strength score stays off the ladder, the strongest real one doesn\'t', async () => {
    await mjesto(n, null, { rang: 'Titan I', dots: 1000 });
    await mjesto(s, null, { rang: 'Titan I', dots: 693.8 });
    const l = await jedan<{ lista: { ime: string }[] }>(s, 'select public.dots_ljestvica() as r');
    expect(l.lista.map((x) => x.ime)).toEqual(['Sogi H.']);
  });
});

describe('duels', () => {
  it.each([
    // The third workout on Sunday at 19:00: past midnight in Zagreb.
    ['New York', '2027-01-04', '2027-01-11T01:30:00Z', ['2027-01-04T23:00:00.000Z', '2027-01-06T23:00:00.000Z', '2027-01-11T00:00:00.000Z']],
    // The first one on Monday at 7 in the morning: still Sunday in Zagreb.
    ['Auckland', '2027-01-04', '2027-01-08T12:00:00Z', ['2027-01-03T18:00:00.000Z', '2027-01-05T18:00:00.000Z', '2027-01-07T18:00:00.000Z']]
  ])('%s: a workout at the edge of the person\'s own week counts', async (_, t, kad, datumi) => {
    await sada(kad);
    await spremi(n, treninzi(...datumi));
    await tjedan(n, t, 3, 3);
    expect((await db.query('select gotovo from liga.tjedni where user_id = $1', [n])).rows).toEqual([{ gotovo: 3 }]);
    // Still never more than the backup has.
    await spremi(n, treninzi(...datumi.slice(1)));
    await tjedan(n, t, 3, 3);
    expect((await db.query('select gotovo from liga.tjedni where user_id = $1', [n])).rows).toEqual([{ gotovo: 2 }]);
  });

  /** Nikola did `mojih` of 3 workouts, Sogi one, and they are each other's opponents. */
  async function dvoboj(mojih: number) {
    const l = await druzina('Gym crew', n, s);
    await kao(n, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(1))]);
    const dani = ['2027-01-04T12:00:00.000Z', '2027-01-05T12:00:00.000Z', '2027-01-06T12:00:00.000Z'];
    await spremi(n, treninzi(...dani.slice(0, mojih)));
    await tjedan(n, TJ, 3, mojih);
    await spremi(s, treninzi(dani[0]));
    await tjedan(s, TJ, 3, 1);
    await pogled(n);
    return l;
  }

  it('leaving on Sunday doesn\'t take the win from someone who did the whole week', async () => {
    const l = await dvoboj(3);
    await kao(s, 'select public.napusti_malu_ligu($1)', [l.id]);
    await kao(s, 'select public.pridruzi_se($1)', [l.kod]);
    await sada('2027-01-11 08:05+01');
    expect(await poslano()).toEqual([['1', 'You won last week\'s duel', 'You 100%. A new one starts today.']]);
    const p = await pogled(n);
    expect(p.prosli[0]).toMatchObject({ pobjeda: true, ljudi: [{ ime: 'Nikola P.', postotak: 100 }] });
    expect(p.dvoboji[0].ljudi.map((c) => [c.ime, Number(c.pobjeda)])).toEqual([['Nikola P.', 1], ['Sogi H.', 0]]);
    expect((await pogled(s)).prosli).toEqual([]);
  });

  it('without the whole week there is no win against nobody', async () => {
    const l = await dvoboj(2);
    await kao(s, 'select public.napusti_malu_ligu($1)', [l.id]);
    await sada('2027-01-11 08:05+01');
    expect(await poslano()).toEqual([]);
    expect((await pogled(n)).prosli).toEqual([]);
  });

  it.each([
    ['turned duels and news off', 'select public.postavi_dijeljenje(false)'],
    ['left the league', 'select public.napusti_malu_ligu($1)']
  ])('last week\'s result no longer shows someone who %s', async (_, sql) => {
    const l = await dvoboj(3);
    await sada('2027-01-11 09:00+01');
    expect((await pogled(n)).prosli[0].ljudi.map((c) => c.ime)).toEqual(['Nikola P.', 'Sogi H.']);
    await kao(s, sql, sql.includes('$1') ? [l.id] : []);
    const p = (await pogled(n)).prosli[0];
    expect([p.pobjeda, p.ljudi.map((c) => c.ime)]).toEqual([true, ['Nikola P.']]);
    expect(JSON.stringify(await pogled(n))).not.toContain('Sogi');
  });

  it('two duels with two people of the same name have different marks, the same person in two leagues one', async () => {
    const [i1, i2] = [await osoba(4, 'Ivan Horvat'), await osoba(5, 'Ivan Hrvatin')];
    await druzina('Gym', n, i1); await druzina('Work', n, i2); await druzina('Gym again', n, i1);
    for (const u of [n, i1, i2]) await tjedan(u, TJ, 3, 0);
    const d = (await pogled(n)).dvoboji;
    const par = (liga: string) => d.find((x) => x.liga === liga)!.par;
    expect(d.map((x) => x.ljudi[1].ime)).toEqual(['Ivan H.', 'Ivan H.', 'Ivan H.']);
    expect(par('Gym')).toBe(par('Gym again'));
    expect(par('Gym')).not.toBe(par('Work'));
    // The mark says nothing about the account.
    expect(par('Gym')).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(d)).not.toContain('00000000-0000');
  });
});

describe('messages and news', () => {
  it.each([
    ['turns duels and news off', 'select public.postavi_dijeljenje(false)'],
    ['leaves the league', 'select public.napusti_malu_ligu($1)'],
    ['deletes the account', 'select public.obrisi_racun()']
  ])('a message that waited for the morning doesn\'t go out about someone who meanwhile %s', async (_, sql) => {
    const l = await druzina('Gym crew', n, s);
    await kao(n, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(1))]);
    await sada('2027-01-08 23:00+01');
    await spremi(s, treninzi('2027-01-04T12:00:00.000Z', '2027-01-05T12:00:00.000Z', '2027-01-08T20:00:00.000Z'));
    await tjedan(s, TJ, 3, 3);
    expect((await db.query('select naslov from podsjetnici.poruke')).rows).toEqual([{ naslov: 'Sogi H. finished the week' }]);
    await kao(s, sql, sql.includes('$1') ? [l.id] : []);
    // A deleted account takes its name along at once, not only when it's time to send.
    if (sql.includes('obrisi')) expect((await db.query('select 1 from podsjetnici.poruke')).rows).toEqual([]);
    await sada('2027-01-09 08:00+01');
    expect(await poslano()).toEqual([]);
  });

  it('a rank or a league that came back is no news, also when the first one never was', async () => {
    await druzina('Gym crew', n, s);
    for (const rang of ['Elite I', 'Elite II', 'Elite I']) await mjesto(s, null, { rang, dots: 300 });
    await spremi(s, { xp: Array.from({ length: 9 }, (_, k) => ({ datum: `2027-01-0${k + 1}T10:00:00.000Z`, xp: 600 })) });
    for (const liga of [2, 1, 2]) await mjesto(s, { sezona: 1, liga, divizija: 0, xp: 5 }, { rang: 'Elite I', dots: 300 });
    expect((await pogled(n)).vijesti).toEqual([]);
    await mjesto(s, { sezona: 1, liga: 3, divizija: 0, xp: 5 }, { rang: 'Veteran III', dots: 300 });
    expect((await pogled(n)).vijesti.map((v) => [v.vrsta, v.sto]).sort()).toEqual([['liga', '3'], ['rang', 'Veteran III']]);
  });

  it('an account deleted from the Supabase dashboard goes with everything, also from a friend league', async () => {
    await druzina('Gym crew', n, s);
    await tjedan(n, TJ, 3, 0); await tjedan(s, TJ, 3, 0);
    await pogled(n);
    // The triggers have to reach the tables whoever deletes; before Postgres 18 they run with the rights of the one who does.
    expect((await db.query(`select p.proname from pg_trigger t join pg_proc p on p.oid = t.tgfoid
      where not t.tgisinternal and (t.tgtype & 8) > 0 and t.tgrelid::regclass::text like 'liga.%' and not p.prosecdef`)).rows).toEqual([]);
    await db.exec('set role supabase_auth_admin');
    await db.query('delete from auth.users where id = $1', [s]);
    await db.exec('reset role');
    for (const t of ['liga.igraci', 'liga.clanovi_male', 'liga.dvoboji', 'liga.tjedni']) expect((await db.query(`select 1 from ${t} where user_id = $1`, [s])).rows, t).toEqual([]);
  });
});

describe('names', () => {
  it('a name that shows nothing is refused, a real one stays as it is', async () => {
    for (const ime of ['\u3164', '\u2800 \u2800', '\u00ad', '\u034f', '\u061c', '\u00a0', '\ufe0f', '\u{e0041}']) {
      await expect(jedan(n, 'select public.postavi_igraca($1, true) as r', [ime]), JSON.stringify(ime)).rejects.toThrow(/1 to 24 characters/);
      await expect(jedan(n, 'select public.stvori_malu_ligu($1) as r', [ime]), JSON.stringify(ime)).rejects.toThrow(/1 to 40 characters/);
    }
    for (const ime of ['🔥 Ana', '❤️', 'محمد علي', 'Željko Č.', '李雷', '7']) expect(await jedan(n, 'select public.postavi_igraca($1, true) as r', [ime])).toBe(ime);
  });
});

describe('running it by hand', () => {
  /** Everything the database would do, and who may ask for it. */
  const slika = async () => ({
    funkcije: (await db.query(`select p.oid::regprocedure::text as f, md5(pg_get_functiondef(p.oid)) as d, has_function_privilege('authenticated', p.oid, 'execute') as prijavljen, has_function_privilege('anon', p.oid, 'execute') as stranac
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'liga', 'podsjetnici') and p.proname <> 'sada' order by 1`)).rows as { f: string; stranac: boolean; prijavljen: boolean }[],
    okidaci: (await db.query(`select pg_get_triggerdef(oid) as t from pg_trigger where not tgisinternal order by 1`)).rows,
    stupci: (await db.query(`select table_schema, table_name, column_name, data_type from information_schema.columns where table_schema in ('public', 'liga', 'podsjetnici') order by 1, 2, 3`)).rows
  });

  it('0008 and 0009 pasted together, either one first, and each twice: always the same database', async () => {
    const ocekivano = await slika();
    expect(ocekivano.funkcije.filter((f) => f.stranac)).toEqual([]);
    expect(ocekivano.funkcije.filter((f) => f.prijavljen && !f.f.startsWith('public.') && !/^[a-z_]+\(/.test(f.f))).toEqual([]);
    for (const red of [[DEVET, OSAM], [OSAM, OSAM, DEVET, DEVET], [DEVET, OSAM, DEVET, OSAM]]) {
      await nova(...red);
      expect(await slika(), red.join()).toEqual(ocekivano);
    }
    // One paste, as in the SQL editor: the last answer says it's done.
    await nova();
    const r = await db.exec(`${datoteka(OSAM)}\n${datoteka(DEVET)}`);
    expect(r.at(-1)!.rows).toEqual([{ rezultat: 'The fixes are in' }]);
    expect(await slika()).toEqual(ocekivano);
    // Without 0008 only its own two functions differ.
    await nova(DEVET, DEVET);
    const bez = await slika();
    const razlika = ocekivano.funkcije.filter((f) => !bez.funkcije.some((x) => JSON.stringify(x) === JSON.stringify(f)));
    expect(razlika.map((f) => f.f).sort()).toEqual(['liga.pocetna_liga(uuid,smallint)', 'objavi_rang(jsonb,jsonb)']);
  }, 120_000);

  it('what was there stays: places, news, duels and messages already waiting', async () => {
    await nova();
    await sada('2027-01-10 12:00+01');
    [n, s] = [await osoba(1, 'Nikola Platnjak'), await osoba(2, 'Sogi Horvat')];
    await druzina('Gym crew', n, s);
    for (const [u, t] of [[n, 1], [s, 2]] as const) {
      await kao(u, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(t))]);
      await spremi(u, { ...treninzi('2027-01-04T12:00:00.000Z'), xp: [{ datum: '2027-01-04T13:00:00.000Z', xp: 400 }, { datum: '2027-01-05T13:00:00.000Z', xp: 600 }] });
      await mjesto(u, { sezona: 1, liga: 0, divizija: 1, xp: 5 }, { rang: 'Rookie I', dots: 250 });
      await mjesto(u, { sezona: 1, liga: 1, divizija: 0, xp: 5 }, { rang: 'Athlete I', dots: 260 });
      await tjedan(u, TJ, 1, 1);
      await pogled(u);
    }
    const sve = async () => Object.fromEntries(await Promise.all(['public.kopije', 'liga.igraci', 'liga.rang', 'liga.tjedni', 'liga.dvoboji', 'liga.vijesti', 'liga.sake', 'liga.male_lige', 'liga.clanovi_male', 'podsjetnici.poruke', 'podsjetnici.prijatelji']
      .map(async (t) => [t, (await db.query<{ r: string }>(`select (to_jsonb(x) - '{najbolji_rang,najbolja_liga,o_kome}'::text[])::text as r from ${t} x order by 1`)).rows.map((x) => x.r)])));
    const prije = await sve();
    expect(prije['podsjetnici.poruke'].length).toBeGreaterThan(0);
    for (let i = 0; i < 2; i++) { await db.exec(datoteka(DEVET)); await db.exec(POMICNI_SAT); expect(await sve()).toEqual(prije); }
    // Messages from before go out as they were, and what was reached before isn't news again.
    expect((await poslano()).length).toBe(prije['podsjetnici.poruke'].length);
    for (const [liga, rang] of [[0, 'Rookie I'], [1, 'Athlete I']] as const) await mjesto(s, { sezona: 1, liga, divizija: 0, xp: 5 }, { rang, dots: 250 });
    expect((await db.query('select 1 from liga.vijesti')).rows.length).toBe(prije['liga.vijesti'].length);
  }, 60_000);
});
