import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

/**
 * The league's rules on a real Postgres (PGlite), with the pieces of Supabase they rely on, as in
 * oblakPravila.test.ts. Each call goes through the same roles the API uses, so a leak or a wrong count fails here.
 */
const KOPIJE = readFileSync(new URL('../../supabase/migrations/0001_kopije.sql', import.meta.url), 'utf8');
const LIGA = readFileSync(new URL('../../supabase/migrations/0002_liga.sql', import.meta.url), 'utf8');
const OSAM_LIGA = readFileSync(new URL('../../supabase/migrations/0003_osam_liga.sql', import.meta.url), 'utf8');
const PREIMENUJ = readFileSync(new URL('../../supabase/migrations/0005_preimenuj_ligu.sql', import.meta.url), 'utf8');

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
`;

let db: PGlite;
const revizije = new Map<string, number>();

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function korisnik(n: number, ime: string | null = `Osoba${n} Test`) {
  await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id(n), `o${n}@example.com`, JSON.stringify(ime ? { full_name: ime } : {})]);
  return id(n);
}

/** Runs a query as a signed-in user (or anonymous with null), then goes back to the owner. */
async function kao<T = Record<string, unknown>>(uid: string | null, sql: string, parametri: unknown[] = []): Promise<T[]> {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? '']);
  try {
    return (await db.query<T>(sql, parametri)).rows;
  } finally {
    await db.exec('reset role');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}
const jedan = async <T>(uid: string | null, sql: string, parametri: unknown[] = []) => (await kao<{ r: T }>(uid, sql, parametri))[0].r;

/** Sets "now" for the league, as a Zagreb wall-clock time. */
const sada = (zagreb: string) => db.query(`select set_config('musculus.sada', $1, false)`, [`${zagreb}+01`]);
/** The league's clock, made settable for the tests (in production it is plain now()). */
const POMICNI_SAT = `create or replace function liga.sada() returns timestamptz language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('musculus.sada', true), '')::timestamptz, now()) $$;`;

/** Saves a backup holding these XP entries, then tells the league, as the app does after every backup. */
async function treniraj(uid: string, xp: { datum: string; xp: unknown }[], javno: object | null = null) {
  const kopija = { aplikacija: 'rangiraj', verzija: 1, podaci: { profil: [{ id: 'ja' }], xp } };
  const r = await jedan<number>(uid, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, $3, $4) as r', [JSON.stringify(kopija), '{}', revizije.get(uid) ?? 0, 'test']);
  revizije.set(uid, Number(r));
  await kao(uid, 'select public.azuriraj_ligu($1::jsonb)', [javno && JSON.stringify(javno)]);
}

interface Clan { ime: string; rang: string | null; xp: number; mjesto: number; ja: boolean }
interface MojaLiga { tjedan: string; ime: string; vidljiv: boolean; liga: number; xp: number; ishod: Record<string, unknown> | null; grupa: Clan[] | null; gore: number | null; dolje: number | null }
const mojaLiga = (uid: string) => jedan<MojaLiga>(uid, 'select public.moja_liga() as r');

beforeEach(async () => {
  db = new PGlite();
  revizije.clear();
  await db.exec(SUPABASE);
  await db.exec(KOPIJE);
  await db.exec(LIGA);
  await db.exec(OSAM_LIGA);
  await db.exec(OSAM_LIGA);
  await db.exec(PREIMENUJ);
  await db.exec(PREIMENUJ);
  await db.exec(POMICNI_SAT);
  await sada('2026-12-16 12:00');
});

describe('league rules', () => {
  it('names people "First L." from Google, never from the email', async () => {
    const a = await korisnik(1, 'Nikola Platnjak');
    const b = await korisnik(2, '  Ana   Marija  Kovač ');
    const c = await korisnik(3, null);
    const d = await korisnik(4, 'Cher');
    expect([(await mojaLiga(a)).ime, (await mojaLiga(b)).ime, (await mojaLiga(c)).ime, (await mojaLiga(d)).ime]).toEqual(['Nikola P.', 'Ana K.', 'Lifter', 'Cher']);
    // Invisible and direction-changing characters don't make it into a name; a huge one is refused before any work.
    expect(await jedan(a, 'select public.postavi_igraca($1, true) as r', ['\u202eNiko\u200b\u200b'])).toBe('Niko');
    await expect(kao(a, 'select public.postavi_igraca($1, true)', ['\u200b'.repeat(24)])).rejects.toThrow(/1 to 24/);
    await expect(kao(a, 'select public.postavi_igraca($1, true)', ['x'.repeat(100000)])).rejects.toThrow(/1 to 24/);
  });

  it('counts this week\'s XP from the backup, in Zagreb weeks, skipping what makes no sense', async () => {
    const a = await korisnik(1);
    await treniraj(a, [
      { datum: '2026-12-13T22:30:00.000Z', xp: 100 }, // Sunday 23:30 in Zagreb: last week
      { datum: '2026-12-13T23:30:00.000Z', xp: 120 }, // Monday 00:30 in Zagreb: this week
      { datum: '2026-12-15T09:00:00.000Z', xp: 400 }, // a day counts at most 600
      { datum: '2026-12-15T10:00:00.000Z', xp: 300 },
      { datum: '2026-12-16T09:00:00.000Z', xp: 9999 },
      { datum: '2026-12-16T09:05:00.000Z', xp: -50 },
      { datum: '2026-12-16T09:06:00.000Z', xp: '300' },
      { datum: 'yesterday', xp: 80 },
      { datum: '2026-12-16T12:00:00.000Z', xp: 100 }, // an hour from now (it's 11:00 UTC): not yet
      { datum: '2026-12-21T00:00:00.000Z', xp: 70 } // next Monday in Zagreb is 2026-12-20T23:00Z
    ]);
    const m = await mojaLiga(a);
    expect([m.tjedan, m.xp]).toEqual(['2026-12-14', 120 + 600 + 600]);
    // A backup that isn't what the app writes doesn't break anything.
    const b = await korisnik(2);
    await jedan(b, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, 0, $3) as r', [JSON.stringify({ podaci: { xp: 'nope' } }), '{}', 'x']);
    await kao(b, 'select public.azuriraj_ligu()');
    expect((await mojaLiga(b)).xp).toBe(0);
  });

  it('puts people in groups of 20 with their first XP, and shows each only their own group', async () => {
    const ljudi = [];
    for (let n = 1; n <= 21; n++) {
      const u = await korisnik(n);
      await treniraj(u, [{ datum: '2026-12-15T10:00:00.000Z', xp: n * 10 }]);
      ljudi.push(u);
    }
    const nula = await korisnik(99);
    await treniraj(nula, []);
    const prvi = await mojaLiga(ljudi[0]);
    expect(prvi.grupa).toHaveLength(20);
    expect([prvi.gore, prvi.dolje]).toEqual([5, 5]);
    // Best first; you're marked; nobody from the other group.
    expect(prvi.grupa![0]).toMatchObject({ ime: 'Osoba20 T.', xp: 200, mjesto: 1, ja: false });
    expect(prvi.grupa!.find((c) => c.ja)).toMatchObject({ ime: 'Osoba1 T.', mjesto: 20 });
    expect(prvi.grupa!.some((c) => c.ime === 'Osoba21 T.')).toBe(false);
    const zadnji = await mojaLiga(ljudi[20]);
    expect(zadnji.grupa!.map((c) => c.ime)).toEqual(['Osoba21 T.']);
    // No XP this week, no group yet.
    expect((await mojaLiga(nula)).grupa).toBeNull();
  });

  it('when a week is over, the top move up and the bottom down, counted once', async () => {
    const ljudi = [];
    for (let n = 1; n <= 8; n++) ljudi.push(await korisnik(n));
    await db.query('insert into liga.igraci (user_id, ime, liga) select id, \'x\', 1 from auth.users');
    // Equal XP for the first two: whoever got there first ranks higher.
    for (const [i, u] of ljudi.entries()) await treniraj(u, [{ datum: '2026-12-15T10:00:00.000Z', xp: [300, 300, 250, 200, 150, 100, 50, 10][i] }]);
    await sada('2026-12-22 08:00');
    // Everyone but the 7th looks this week; the 7th only comes back the week after.
    const poslije = [];
    for (const u of ljudi.filter((_, i) => i !== 6)) poslije.push(await mojaLiga(u));
    // 8 people: 2 up, 2 down.
    expect(poslije.map((m) => m.liga)).toEqual([2, 2, 1, 1, 1, 1, 0]);
    expect(poslije[0].ishod).toMatchObject({ tjedan: '2026-12-14', mjesto: 1, od: 8, xp: 300, promjena: 1, liga: 2 });
    expect(poslije[6].ishod).toMatchObject({ mjesto: 8, promjena: -1, liga: 0 });
    // Asking again changes nothing.
    expect((await mojaLiga(ljudi[0])).liga).toBe(2);
    // The new week's group is in the new league.
    await treniraj(ljudi[0], [{ datum: '2026-12-22T06:00:00.000Z', xp: 100 }]);
    await treniraj(ljudi[1], [{ datum: '2026-12-22T06:00:00.000Z', xp: 50 }]);
    await treniraj(ljudi[2], [{ datum: '2026-12-22T06:00:00.000Z', xp: 50 }]);
    expect((await mojaLiga(ljudi[0])).grupa!.map((c) => c.ime)).toHaveLength(2);
    // A week later the result is old news and not shown...
    await sada('2026-12-30 08:00');
    expect((await mojaLiga(ljudi[5])).ishod).toBeNull();
    // ...but whoever missed a week sees how their last league week ended when they come back.
    const povratak = await mojaLiga(ljudi[6]);
    expect([povratak.liga, povratak.ishod]).toEqual([0, expect.objectContaining({ tjedan: '2026-12-14', mjesto: 7, promjena: -1 })]);
  });

  it('eight leagues: Gorilla goes up to Lion and Lion to Dragon, and Dragon is the top', async () => {
    const ljudi = [];
    for (let n = 1; n <= 4; n++) ljudi.push(await korisnik(n));
    await db.query('insert into liga.igraci (user_id, ime, liga) select id, \'x\', 5 from auth.users');
    await db.query('update liga.igraci set liga = 7 where user_id = $1', [ljudi[2]]);
    for (const [i, u] of ljudi.entries()) await treniraj(u, [{ datum: '2026-12-15T10:00:00.000Z', xp: [300, 200, 100, 50][i] }]);
    await sada('2026-12-22 08:00');
    // 4 people: 1 up, 1 down. Gorilla to Lion; Dragon stays Dragon in the middle.
    expect((await mojaLiga(ljudi[0])).liga).toBe(6);
    expect((await mojaLiga(ljudi[2])).liga).toBe(7);
    await expect(db.query('update liga.igraci set liga = 8 where user_id = $1', [ljudi[0]])).rejects.toThrow();
  });

  it('with nobody else, or no XP, nobody moves up', async () => {
    const a = await korisnik(1);
    const b = await korisnik(2);
    const c = await korisnik(3);
    await treniraj(a, [{ datum: '2026-12-15T10:00:00.000Z', xp: 100 }]);
    await sada('2026-12-23 08:00');
    expect((await mojaLiga(a)).liga).toBe(0);
    // Two people: the first moves up, the second stays (Mouse is the floor anyway).
    await treniraj(b, [{ datum: '2026-12-22T10:00:00.000Z', xp: 40 }]);
    await treniraj(c, [{ datum: '2026-12-22T10:00:00.000Z', xp: 90 }]);
    await sada('2026-12-29 08:00');
    expect([(await mojaLiga(b)).liga, (await mojaLiga(c)).liga]).toEqual([0, 1]);
  });

  it('lets you rename yourself and hide; hiding takes you off the DOTS ladder now and the weekly league next week', async () => {
    const a = await korisnik(1);
    const b = await korisnik(2);
    await treniraj(a, [{ datum: '2026-12-15T10:00:00.000Z', xp: 100 }], { rang: 'Gold II', dots: 312.46 });
    await treniraj(b, [{ datum: '2026-12-15T10:00:00.000Z', xp: 50 }], { rang: 'Silver I', dots: 250 });
    expect(await jedan(a, 'select public.postavi_igraca($1, true) as r', ['  Niko\n  the  Lifter '])).toBe('Niko the Lifter');
    await expect(kao(a, 'select public.postavi_igraca($1, true)', ['   '])).rejects.toThrow(/1 to 24/);
    await expect(kao(a, 'select public.postavi_igraca($1, true)', ['x'.repeat(25)])).rejects.toThrow(/1 to 24/);
    expect((await mojaLiga(b)).grupa!.map((c) => [c.ime, c.rang])).toEqual([['Niko the Lifter', 'Gold II'], ['Osoba2 T.', 'Silver I']]);
    await kao(a, 'select public.postavi_igraca($1, false)', ['Niko the Lifter']);
    // This week's group keeps them to the end, so hiding on Sunday can't dodge a drop.
    expect((await mojaLiga(b)).grupa!.map((c) => c.ime)).toEqual(['Niko the Lifter', 'Osoba2 T.']);
    const ljestvica = await jedan<{ lista: { ime: string }[]; mjesto: number | null; od: number }>(b, 'select public.dots_ljestvica() as r');
    expect([ljestvica.lista.map((l) => l.ime), ljestvica.mjesto, ljestvica.od]).toEqual([['Osoba2 T.'], 1, 1]);
    // Next week, more XP doesn't bring them into a group.
    await sada('2026-12-23 08:00');
    await treniraj(a, [{ datum: '2026-12-22T10:00:00.000Z', xp: 100 }]);
    await treniraj(b, [{ datum: '2026-12-22T10:00:00.000Z', xp: 100 }]);
    expect((await mojaLiga(a)).grupa).toBeNull();
    expect((await mojaLiga(b)).grupa!.map((c) => c.ime)).toEqual(['Osoba2 T.']);
  });

  it('ranks everyone on one DOTS ladder (it already adjusts for sex), and refuses nonsense from the phone', async () => {
    const [m1, m2, z1, x] = [await korisnik(1), await korisnik(2), await korisnik(3), await korisnik(4)];
    await treniraj(m1, [], { rang: 'Gold I', dots: 300.04, spol: 'm' });
    await treniraj(m2, [], { rang: 'Diamond I', dots: 420 });
    await treniraj(z1, [], { rang: 'Gold III', dots: 380 });
    await treniraj(x, [], { rang: 'Visit evil.example', dots: 5000 });
    const l = await jedan<{ lista: { ime: string; dots: string; mjesto: number; ja: boolean }[]; mjesto: number; od: number }>(m1, 'select public.dots_ljestvica() as r');
    expect(l.lista.map((r) => [r.ime, Number(r.dots), r.mjesto, r.ja])).toEqual([['Osoba2 T.', 420, 1, false], ['Osoba3 T.', 380, 2, false], ['Osoba1 T.', 300, 3, true]]);
    expect([l.mjesto, l.od]).toEqual([3, 3]);
    const [nesto] = (await db.query<{ rang: string | null; dots: string | null }>('select rang, dots from liga.igraci where user_id = $1', [x])).rows;
    expect(nesto).toEqual({ rang: null, dots: null });
    // Sex is never kept by the league.
    expect((await db.query(`select 1 from information_schema.columns where table_schema = 'liga' and column_name ilike '%spol%'`)).rows).toEqual([]);
  });

  it('friend leagues: a code to join, only members see inside, the owner removes, members leave', async () => {
    const [vl, prij, stranac] = [await korisnik(1, 'Nikola Platnjak'), await korisnik(2, 'Ivan Horvat'), await korisnik(3)];
    await treniraj(prij, [{ datum: '2026-12-15T10:00:00.000Z', xp: 200 }], { rang: 'Silver II', dots: 280, spol: 'm' });
    const nova = await jedan<{ id: string; kod: string }>(vl, 'select public.stvori_malu_ligu($1) as r', ['  Gym  bros ']);
    expect(nova.kod).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    // The invite: only for someone signed in, and the code works in any case.
    await expect(kao(null, 'select public.pozivnica($1)', [nova.kod])).rejects.toThrow(/permission denied/);
    expect(await jedan(prij, 'select public.pozivnica($1) as r', [nova.kod.toLowerCase()])).toEqual({ id: nova.id, ime: 'Gym bros', vlasnik: 'Nikola P.', clanova: 1, clan: false, izbacen: false });
    expect(await jedan(prij, 'select public.pozivnica($1) as r', ['ZZZZZZZZ'])).toBeNull();
    await expect(kao(prij, 'select public.pridruzi_se($1)', ['ZZZZZZZZ'])).rejects.toThrow(/doesn't work/);
    expect(await jedan(prij, 'select public.pridruzi_se($1) as r', [nova.kod])).toBe(nova.id);
    expect(await jedan(prij, 'select public.pridruzi_se($1) as r', [nova.kod])).toBe(nova.id);

    const unutra = await jedan<{ ime: string; kod: string; vlasnik: boolean; clanovi: { clan: number | null; ime: string; xp: number; dots: string | null; ja: boolean; vlasnik: boolean }[] }>(prij, 'select public.mala_liga($1) as r', [nova.id]);
    expect([unutra.ime, unutra.kod, unutra.vlasnik]).toEqual(['Gym bros', nova.kod, false]);
    expect(unutra.clanovi.map((c) => [c.ime, c.xp, c.ja, c.vlasnik, c.clan])).toEqual([['Ivan H.', 200, true, false, null], ['Nikola P.', 0, false, true, null]]);
    expect(await jedan(stranac, 'select public.mala_liga($1) as r', [nova.id])).toBeNull();
    expect(await jedan(stranac, 'select public.moje_male_lige() as r')).toEqual([]);
    expect(await jedan(vl, 'select public.moje_male_lige() as r')).toEqual([{ id: nova.id, ime: 'Gym bros', vlasnik: true, clanova: 2, mjesto: 2 }]);

    // Only the owner gets member numbers (never account ids), and only the owner can remove someone.
    const zaVlasnika = await jedan<{ clanovi: { clan: number; ime: string }[] }>(vl, 'select public.mala_liga($1) as r', [nova.id]);
    const ivan = zaVlasnika.clanovi.find((c) => c.ime === 'Ivan H.')!.clan;
    const nikola = zaVlasnika.clanovi.find((c) => c.ime === 'Nikola P.')!.clan;
    expect(typeof ivan).toBe('number');
    await kao(stranac, 'select public.izbaci_iz_male_lige($1, $2)', [nova.id, ivan]);
    await kao(prij, 'select public.izbaci_iz_male_lige($1, $2)', [nova.id, nikola]);
    await kao(vl, 'select public.izbaci_iz_male_lige($1, $2)', [nova.id, nikola]);
    expect((await jedan<{ clanovi: unknown[] }>(vl, 'select public.mala_liga($1) as r', [nova.id])).clanovi).toHaveLength(2);
    await kao(vl, 'select public.izbaci_iz_male_lige($1, $2)', [nova.id, ivan]);
    expect(await jedan(prij, 'select public.mala_liga($1) as r', [nova.id])).toBeNull();
    // Removed means removed: the link doesn't let them back in.
    expect(await jedan(prij, 'select public.pozivnica($1) as r', [nova.kod])).toMatchObject({ clan: false, izbacen: true });
    await expect(kao(prij, 'select public.pridruzi_se($1)', [nova.kod])).rejects.toThrow(/can't join/);

    // Members leave (and may come back); the owner deletes instead.
    await kao(stranac, 'select public.pridruzi_se($1)', [nova.kod]);
    await kao(stranac, 'select public.napusti_malu_ligu($1)', [nova.id]);
    expect(await jedan(stranac, 'select public.moje_male_lige() as r')).toEqual([]);
    expect(await jedan(stranac, 'select public.pridruzi_se($1) as r', [nova.kod])).toBe(nova.id);
    await expect(kao(vl, 'select public.napusti_malu_ligu($1)', [nova.id])).rejects.toThrow(/delete it instead/);
    await kao(stranac, 'select public.obrisi_malu_ligu($1)', [nova.id]);
    expect(await jedan(vl, 'select public.moje_male_lige() as r')).toHaveLength(1);
    await kao(vl, 'select public.obrisi_malu_ligu($1)', [nova.id]);
    expect(await jedan(vl, 'select public.moje_male_lige() as r')).toEqual([]);
  });

  it('limits: 10 leagues of your own, 1 to 40 characters for a name', async () => {
    const a = await korisnik(1);
    for (let i = 0; i < 10; i++) await kao(a, 'select public.stvori_malu_ligu($1)', [`L${i}`]);
    await expect(kao(a, 'select public.stvori_malu_ligu($1)', ['one more'])).rejects.toThrow(/up to 10/);
    const b = await korisnik(2);
    await expect(kao(b, 'select public.stvori_malu_ligu($1)', [' '])).rejects.toThrow(/1 to 40/);
    await expect(kao(b, 'select public.stvori_malu_ligu($1)', ['x'.repeat(41)])).rejects.toThrow(/1 to 40/);
  });

  it('only the owner renames a league, within the same 1 to 40 characters', async () => {
    const [vl, prij, stranac] = [await korisnik(1), await korisnik(2), await korisnik(3)];
    const l = await jedan<{ id: string; kod: string }>(vl, 'select public.stvori_malu_ligu($1) as r', ['Gym bros']);
    await kao(prij, 'select public.pridruzi_se($1)', [l.kod]);
    expect(await jedan(vl, 'select public.preimenuj_malu_ligu($1, $2) as r', [l.id, '  Morning   crew '])).toBe('Morning crew');
    expect((await jedan<{ ime: string }>(prij, 'select public.mala_liga($1) as r', [l.id])).ime).toBe('Morning crew');
    expect(await jedan(prij, 'select public.pozivnica($1) as r', [l.kod])).toMatchObject({ ime: 'Morning crew' });
    for (const tko of [prij, stranac]) {
      await expect(kao(tko, 'select public.preimenuj_malu_ligu($1, $2)', [l.id, 'Mine now'])).rejects.toThrow(/Only the person who made/);
    }
    await expect(kao(vl, 'select public.preimenuj_malu_ligu($1, $2)', [l.id, ' '])).rejects.toThrow(/1 to 40/);
    await expect(kao(vl, 'select public.preimenuj_malu_ligu($1, $2)', [l.id, 'x'.repeat(41)])).rejects.toThrow(/1 to 40/);
    await expect(kao(null, 'select public.preimenuj_malu_ligu($1, $2)', [l.id, 'x'])).rejects.toThrow(/permission denied/);
    expect((await jedan<{ ime: string }>(vl, 'select public.mala_liga($1) as r', [l.id])).ime).toBe('Morning crew');
  });

  it('anonymous visitors can call nothing, and nobody reaches the tables directly', async () => {
    const a = await korisnik(1);
    await treniraj(a, [{ datum: '2026-12-15T10:00:00.000Z', xp: 100 }]);
    for (const poziv of ['public.azuriraj_ligu()', 'public.moja_liga()', 'public.postavi_igraca(\'x\', true)', 'public.dots_ljestvica()',
      'public.stvori_malu_ligu(\'x\')', 'public.pozivnica(\'x\')', 'public.pridruzi_se(\'x\')', 'public.moje_male_lige()',
      `public.mala_liga('${id(1)}')`, `public.napusti_malu_ligu('${id(1)}')`, `public.obrisi_malu_ligu('${id(1)}')`,
      `public.izbaci_iz_male_lige('${id(1)}', 1)`]) {
      await expect(kao(null, `select ${poziv}`), poziv).rejects.toThrow(/permission denied/);
    }
    for (const t of ['igraci', 'tjedni_xp', 'grupe', 'clanstva', 'male_lige', 'clanovi_male', 'izbaceni']) {
      await expect(kao(a, `select * from liga.${t}`), t).rejects.toThrow(/permission denied/);
      await expect(kao(null, `select * from liga.${t}`), t).rejects.toThrow(/permission denied/);
    }
    for (const f of ['liga.sada()', 'liga.xp_iz_kopije(auth.uid(), current_date)', `liga.udi_u_grupu('${id(1)}', current_date)`]) {
      await expect(kao(a, `select ${f}`), f).rejects.toThrow(/permission denied/);
    }
    // An anonymous sign-in (if it's ever turned on in Supabase) doesn't count as signed in.
    await db.query(`select set_config('request.jwt.claims', '{"is_anonymous": true}', false)`);
    await expect(kao(a, 'select public.moja_liga()')).rejects.toThrow(/Not signed in/);
    await db.query(`select set_config('request.jwt.claims', '', false)`);
  });

  it('deleting the account takes the league data and the leagues you run with it', async () => {
    const [a, b] = [await korisnik(1), await korisnik(2)];
    await treniraj(a, [{ datum: '2026-12-15T10:00:00.000Z', xp: 100 }], { rang: 'Gold I', dots: 300, spol: 'm' });
    const l = await jedan<{ id: string; kod: string }>(a, 'select public.stvori_malu_ligu($1) as r', ['Mine']);
    await kao(b, 'select public.pridruzi_se($1)', [l.kod]);
    await kao(a, 'select public.obrisi_racun()');
    const ostalo = await db.query<{ n: number }>(`select (select count(*) from liga.igraci where user_id = $1) + (select count(*) from liga.tjedni_xp where user_id = $1)
      + (select count(*) from liga.clanstva where user_id = $1) + (select count(*) from liga.male_lige) as n`, [a]);
    expect(Number(ostalo.rows[0].n)).toBe(0);
    expect(await jedan(b, 'select public.moje_male_lige() as r')).toEqual([]);
  });

  it('can be run again over itself', async () => {
    const a = await korisnik(1);
    await treniraj(a, [{ datum: '2026-12-15T10:00:00.000Z', xp: 100 }]);
    await db.exec(LIGA);
    await db.exec(POMICNI_SAT);
    expect((await mojaLiga(a)).xp).toBe(100);
  });
});
