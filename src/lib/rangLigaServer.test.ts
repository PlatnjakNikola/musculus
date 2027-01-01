import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { bodoviZa, ligaNakonReseta } from './rangLiga';

/**
 * The league ladder on the server (0004_rang_liga.sql, 0008_pocetak_sezone.sql, 0009_popravci.sql) on a real Postgres (PGlite), through the same roles the API
 * uses, as in ligaPravila.test.ts: what's kept, what's checked against the backup, and what others get to see.
 */
const datoteka = (ime: string) => readFileSync(new URL(`../../supabase/migrations/${ime}`, import.meta.url), 'utf8').replace(/create extension if not exists \w+;/g, '');

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
  $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create schema net; create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ select 1::bigint $$;
  create schema cron; create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$ select 1::bigint $$;
`;
const POMICNI_SAT = `create or replace function liga.sada() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('musculus.sada', true), '')::timestamptz, now()) $$;`;

let db: PGlite;
const revizije = new Map<string, number>();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function korisnik(n: number, ime = `Osoba${n} Test`) {
  await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id(n), `o${n}@example.com`, JSON.stringify({ full_name: ime })]);
  return id(n);
}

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
const sada = (zagreb: string) => db.query(`select set_config('musculus.sada', $1, false)`, [`${zagreb}+01`]);

/** A backup with these XP entries, then the place the app worked out, as it sends it after every backup. */
async function objavi(uid: string, xp: { datum: string; xp: number }[], stanje: object | null, javno: object | null = null) {
  const kopija = { aplikacija: 'rangiraj', verzija: 1, podaci: { profil: [{ id: 'ja' }], xp } };
  const r = await jedan<number>(uid, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, $3, $4) as r', [JSON.stringify(kopija), '{}', revizije.get(uid) ?? 0, 'test']);
  revizije.set(uid, Number(r));
  await kao(uid, 'select public.objavi_rang($1::jsonb, $2::jsonb)', [stanje && JSON.stringify(stanje), javno && JSON.stringify(javno)]);
}
const red = async (uid: string, sezona = 1) =>
  (await db.query<{ liga: number; divizija: number; xp: number; bodovi: number; boss: Record<string, number> | null; najbolji_bodovi: number }>(
    'select liga, divizija, xp, bodovi, boss, najbolji_bodovi from liga.rang where user_id = $1 and sezona = $2', [uid, sezona])).rows[0];

interface Red { ime: string; rang: string | null; liga: number; divizija: number; xp: number; bodovi: number; mjesto: number; ja: boolean }
interface Rang { sezona: number; mjesto: number | null; od: number; oko: Red[] | null; vrh: Red[] | null; legende: Red[] | null }
const rang = (uid: string) => jedan<Rang>(uid, 'select public.rang_lige() as r');

beforeEach(async () => {
  db = new PGlite();
  revizije.clear();
  await db.exec(SUPABASE);
  await db.exec(datoteka('0001_kopije.sql'));
  await db.exec(datoteka('0002_liga.sql'));
  await db.exec(datoteka('0004_rang_liga.sql'));
  await db.exec(datoteka('0004_rang_liga.sql'));
  await db.exec(datoteka('0006_podsjetnici.sql'));
  await db.exec(datoteka('0007_prijatelji.sql'));
  await db.exec(datoteka('0008_pocetak_sezone.sql'));
  await db.exec(datoteka('0008_pocetak_sezone.sql'));
  await db.exec(datoteka('0009_popravci.sql'));
  await db.exec(datoteka('0012_prosle_sezone.sql'));
  await db.exec(datoteka('0012_prosle_sezone.sql'));
  await db.exec(POMICNI_SAT);
  await sada('2027-01-10 12:00');
});

const XP = (n: number, od = '2027-01-02') => Array.from({ length: n }, (_, k) => ({ datum: `${od.slice(0, 8)}${String(Number(od.slice(8)) + k).padStart(2, '0')}T17:00:00.000Z`, xp: 300 }));

describe('the league ladder on the server', () => {
  it('keeps the place the app sends when the backup has the XP for it, and today\'s rank names', async () => {
    const a = await korisnik(1);
    await objavi(a, XP(4), { sezona: 1, liga: 1, divizija: 0, xp: 120, najbolji_bodovi: 1020 }, { rang: 'Veteran II', dots: 301.24 });
    expect(await red(a)).toMatchObject({ liga: 1, divizija: 0, xp: 120, bodovi: 1020, najbolji_bodovi: 1020, boss: null });
    const g = (await db.query<{ rang: string; dots: string }>('select rang, dots from liga.igraci where user_id = $1', [a])).rows[0];
    expect([g.rang, Number(g.dots)]).toEqual(['Veteran II', 301.2]);
    // A made-up rank name never reaches others.
    await objavi(a, XP(4), null, { rang: 'Visit my site I' });
    expect((await db.query<{ rang: string | null }>('select rang from liga.igraci where user_id = $1', [a])).rows[0].rang).toBeNull();
  });

  it('a place higher than the XP in the backup allows is cut down to it', async () => {
    const a = await korisnik(1);
    // Wolf I claimed, but the backup holds 500 XP this season: Mouse II with 200.
    await objavi(a, [{ datum: '2027-01-05T17:00:00.000Z', xp: 500 }], { sezona: 1, liga: 2, divizija: 2, xp: 100, najbolji_bodovi: 99999 });
    expect(await red(a)).toMatchObject({ liga: 0, divizija: 1, xp: 200, bodovi: 500, najbolji_bodovi: 500 });
    // XP from before the season or from the future doesn't count either, nor more than two of the app's own days in one.
    await objavi(a, [
      { datum: '2026-12-10T10:00:00.000Z', xp: 400 },
      ...[10, 11, 12, 13].map((h) => ({ datum: `2027-01-05T${h}:00:00.000Z`, xp: 450 })),
      { datum: '2027-01-11T10:00:00.000Z', xp: 300 }
    ], { sezona: 1, liga: 7, divizija: 2, xp: 50000 });
    expect((await red(a)).bodovi).toBe(1340);
  });

  it('the boss is kept only with a full bar in division I, and only as counts', async () => {
    const a = await korisnik(1);
    await objavi(a, XP(4), { sezona: 1, liga: 0, divizija: 2, xp: 300, boss: { liga: 1, potrebno: 1, pr: ['bench'], treninga: 2 } });
    expect((await red(a)).boss).toEqual({ potrebno: 1, pr: 1, treninga: 2 });
    await objavi(a, XP(4), { sezona: 1, liga: 0, divizija: 1, xp: 100, boss: { potrebno: 1, pr: 0, treninga: 0 } });
    expect((await red(a)).boss).toBeNull();
  });

  it('ignores a phone on another season, and anything that isn\'t a place', async () => {
    const a = await korisnik(1);
    await objavi(a, XP(2), { sezona: 2, liga: 0, divizija: 1, xp: 10 });
    await objavi(a, XP(2), { sezona: 1, liga: 'Dragon', divizija: 0, xp: 0 });
    expect(await red(a)).toBeUndefined();
  });

  it('a new season starts at half of last season\'s league: that is all it may claim before new XP', async () => {
    const a = await korisnik(1);
    await db.query('insert into liga.rang (user_id, sezona, liga, divizija, xp, bodovi) values ($1, 1, 3, 1, 0, $2)', [a, bodoviZa(3, 1, 0)]);
    await sada('2027-07-03 12:00');
    // Eagle → Snake (league 1). With 200 XP since 1 July, Snake III with 200 is fine; Wolf isn't.
    await objavi(a, [{ datum: '2027-07-02T10:00:00.000Z', xp: 200 }], { sezona: 2, liga: 2, divizija: 0, xp: 0 });
    expect(await red(a, 2)).toMatchObject({ liga: 1, divizija: 0, xp: 200, bodovi: bodoviZa(1, 0, 200) });
  });

  it('the first sign-in after a season starts from the league its XP reached, not from the bottom', async () => {
    // 40 days of 300 XP in the first season.
    const uSezoni = Array.from({ length: 40 }, (_, k) => ({ datum: new Date(Date.UTC(2027, 0, 5 + k, 17)).toISOString(), xp: 300 }));
    const dosegnuto = (await db.query<{ liga: number }>('select liga from liga.mjesto_iz_bodova(12000)')).rows[0].liga;
    const pocetna = ligaNakonReseta(dosegnuto);
    expect(pocetna).toBeGreaterThan(0);
    await sada('2027-07-03 12:00');
    const a = await korisnik(1);
    const nova = { datum: '2027-07-02T10:00:00.000Z', xp: 200 };
    await objavi(a, [...uSezoni, nova], { sezona: 2, liga: pocetna, divizija: 0, xp: 200 });
    expect(await red(a, 2)).toMatchObject({ liga: pocetna, divizija: 0, xp: 200 });
    // Not one league more than that, and nothing for someone with no XP from before.
    const b = await korisnik(2);
    await objavi(b, [...uSezoni, nova], { sezona: 2, liga: pocetna + 1, divizija: 0, xp: 0 });
    expect(await red(b, 2)).toMatchObject({ liga: pocetna, divizija: 0, xp: 200 });
    const c = await korisnik(3);
    await objavi(c, [nova], { sezona: 2, liga: pocetna, divizija: 0, xp: 200 });
    expect(await red(c, 2)).toMatchObject({ liga: 0, divizija: 0, xp: 200 });
    // Two seasons on it halves twice.
    await sada('2028-01-03 12:00');
    const d = await korisnik(4);
    await objavi(d, uSezoni, { sezona: 3, liga: 7, divizija: 0, xp: 0 });
    expect(await red(d, 3)).toMatchObject({ liga: ligaNakonReseta(pocetna), divizija: 0, xp: 0 });
  });

  it('the standings: your place, three around you, the top five, and the ten best Dragons as Legends', async () => {
    const ljudi: string[] = [];
    for (let n = 1; n <= 12; n++) {
      ljudi.push(await korisnik(n, `Osoba${n} Test`));
      await db.query('select liga.osiguraj_igraca($1)', [id(n)]);
    }
    // Give each a place straight away (the check is tested above): 12 people, the first two in Dragon.
    for (const [k, u] of ljudi.entries()) {
      const [l, d, x] = k === 0 ? [7, 2, 9000] : k === 1 ? [7, 0, 100] : [Math.max(0, 6 - k), 1, 10];
      await db.query('insert into liga.rang (user_id, sezona, liga, divizija, xp, bodovi) values ($1, 1, $2, $3, $4, $5)', [u, l, d, x, bodoviZa(l, d, x)]);
    }
    const r = await rang(ljudi[6]);
    expect([r.sezona, r.mjesto, r.od]).toEqual([1, 7, 12]);
    expect(r.oko!.map((o) => o.mjesto)).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(r.oko!.find((o) => o.ja)!.ime).toBe('Osoba7 T.');
    expect(r.vrh!.map((o) => o.ime)).toEqual(['Osoba1 T.', 'Osoba2 T.', 'Osoba3 T.', 'Osoba4 T.', 'Osoba5 T.']);
    expect(r.legende!.map((o) => o.ime)).toEqual(['Osoba1 T.', 'Osoba2 T.']);
    // Names, ranks and places only: no ids, no weights.
    expect(Object.keys(r.oko![0]).sort()).toEqual(['bodovi', 'divizija', 'ime', 'ja', 'liga', 'mjesto', 'rang', 'xp']);
    // Hidden people aren't in anyone else's standings, but still see their own place.
    await kao(ljudi[0], 'select public.postavi_igraca($1, false)', ['Osoba1 T.']);
    expect((await rang(ljudi[6])).legende!.map((o) => o.ime)).toEqual(['Osoba2 T.']);
    expect((await rang(ljudi[0])).mjesto).toBe(1);
  });

  it('a friend league shows everyone on the ladder, best first, and adds nothing to anyone', async () => {
    const a = await korisnik(1, 'Nikola Platnjak');
    const b = await korisnik(2, 'Ana Kovac');
    const nova = await jedan<{ id: string; kod: string }>(a, 'select public.stvori_malu_ligu($1) as r', ['Gym crew']);
    await kao(b, 'select public.pridruzi_se($1)', [nova.kod]);
    await db.query('insert into liga.rang (user_id, sezona, liga, divizija, xp, bodovi) values ($1, 1, 1, 2, 50, $2)', [b, bodoviZa(1, 2, 50)]);
    const m = await jedan<{ clanovi: Red[] }>(a, 'select public.mala_liga($1) as r', [nova.id]);
    expect(m.clanovi.map((c) => [c.ime, c.liga, c.divizija, c.xp])).toEqual([['Ana K.', 1, 2, 50], ['Nikola P.', 0, 0, 0]]);
    const moje = await jedan<{ mjesto: number }[]>(a, 'select public.moje_male_lige() as r');
    expect(moje[0].mjesto).toBe(2);
  });

  it('past seasons: your own places only, as the ladder stood at the end, and nothing of the season that is on', async () => {
    const [a, b, c, d] = [await korisnik(1), await korisnik(2), await korisnik(3), await korisnik(4)];
    for (const u of [a, b, c, d]) await db.query('select liga.osiguraj_igraca($1)', [u]);
    const upisi = (u: string, sezona: number, bodovi: number) => db.query('insert into liga.rang (user_id, sezona, liga, divizija, xp, bodovi) values ($1, $2, 0, 0, 0, $3)', [u, sezona, bodovi]);
    for (const [u, n] of [[a, 500], [b, 900], [c, 700], [d, 100]] as const) await upisi(u, 1, n);
    for (const [u, n] of [[a, 800], [b, 300]] as const) await upisi(u, 2, n);
    await upisi(a, 3, 10);
    const sezone = (u: string) => jedan<{ sezona: number; mjesto: number; od: number }[]>(u, 'select public.moje_sezone() as r');
    expect(await sezone(a)).toEqual([]);
    await sada('2027-07-03 12:00');
    expect(await sezone(a)).toEqual([{ sezona: 1, mjesto: 3, od: 4 }]);
    await sada('2028-01-03 12:00');
    expect(await sezone(a)).toEqual([{ sezona: 2, mjesto: 1, od: 2 }, { sezona: 1, mjesto: 3, od: 4 }]);
    expect(await sezone(d)).toEqual([{ sezona: 1, mjesto: 4, od: 4 }]);
    // Someone hidden is in nobody's count but their own.
    await kao(b, 'select public.postavi_igraca($1, false)', ['Osoba2 T.']);
    expect((await sezone(a))[1]).toEqual({ sezona: 1, mjesto: 2, od: 3 });
    expect((await sezone(b))[1]).toEqual({ sezona: 1, mjesto: 1, od: 4 });
    await db.exec('set role anon');
    await expect(db.query('select public.moje_sezone()')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });

  it('nobody reads the table directly', async () => {
    const a = await korisnik(1);
    await expect(kao(a, 'select * from liga.rang')).rejects.toThrow(/permission denied/);
  });
});
