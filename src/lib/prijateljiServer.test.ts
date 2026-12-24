import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { RANG_NAZIVI, RANGOVI } from './rang';

/**
 * Duels, news and fist bumps on the server (0007_prijatelji.sql, 0009_popravci.sql) on a real Postgres (PGlite), through the same roles the
 * API uses: how a week is counted, who wins, what friends get to see, and what is sent to phones.
 */
const datoteka = (ime: string) => readFileSync(new URL(`../../supabase/migrations/${ime}`, import.meta.url), 'utf8');

const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
  grant usage on schema auth, public to anon, authenticated;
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
const sada = (zagreb: string) => db.query(`select set_config('musculus.sada', $1, false)`, [`${zagreb}+01`]);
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

/** A backup with this many finished workouts from a Monday on (one a day), then the weeks as the app sends them. */
async function trenira(uid: string, ponedjeljak: string, plan: number, treninga: number, jos: { gotovo?: number; odmor?: boolean; rang?: string; liga?: number } = {}) {
  const dan = (k: number) => new Date(Date.parse(`${ponedjeljak}T12:00:00Z`) + k * 864e5).toISOString();
  const kopija = {
    aplikacija: 'rangiraj', verzija: 1,
    podaci: {
      profil: [{ id: 'ja' }],
      treninzi: [
        ...Array.from({ length: treninga }, (_, k) => ({ datum: dan(k), zavrseno: dan(k), danNaziv: 'A' })),
        // None of these is a workout for the week: still running, a walk on a rest day, and one from the week before.
        { datum: dan(0), danNaziv: 'B' }, { datum: dan(0), zavrseno: dan(0), vrsta: 'oporavak' }, { datum: dan(-3), zavrseno: dan(-3) }
      ],
      xp: Array.from({ length: 28 }, (_, k) => ({ datum: dan(k - 28), xp: 400 }))
    }
  };
  const r = await jedan<number>(uid, 'select public.spremi_kopiju($1::jsonb, $2::jsonb, $3, $4) as r', [JSON.stringify(kopija), '{}', revizije.get(uid) ?? 0, 'test']);
  revizije.set(uid, Number(r));
  if (jos.rang !== undefined || jos.liga !== undefined) {
    await kao(uid, 'select public.objavi_rang($1::jsonb, $2::jsonb)', [JSON.stringify({ sezona: 1, liga: jos.liga ?? 0, divizija: 0, xp: 10, najbolji_bodovi: 0 }), JSON.stringify({ rang: jos.rang ?? null, dots: null })]);
  }
  await kao(uid, 'select public.objavi_tjedne($1::jsonb)', [JSON.stringify([{ t: ponedjeljak, plan, gotovo: jos.gotovo ?? treninga, odmor: jos.odmor ?? false }])]);
}

interface Covjek { ime: string; ja: boolean; plan: number | null; gotovo: number; odmor: boolean; postotak: number; pobjeda: number | boolean }
interface Vijest { id: number; ime: string; ja: boolean; vrsta: string; sto: string; saka: number; moja: boolean }
interface Odg { tjedan: string; dijeli: boolean; ceka: boolean; dvoboji: { liga: string; ljudi: Covjek[] }[]; prosli: { liga: string; pobjeda: boolean; ljudi: Covjek[] }[]; vijesti: Vijest[] }
const pogled = (uid: string) => jedan<Odg>(uid, 'select public.prijatelji() as r');
const poslano = async () => {
  await db.exec('select podsjetnici.posalji()');
  const r = (await db.query<{ body: { red: { naslov: string; tekst: string; vrsta?: string; pretplata: { endpoint: string } }[] } }>('delete from net.poslano returning body')).rows;
  return r.flatMap((x) => x.body.red.map((m) => [m.pretplata.endpoint.split('/').at(-1), m.naslov, m.tekst, m.vrsta]));
};

/** A friend league of these people, the first one owning it. */
async function druzina(...ljudi: string[]) {
  const l = await jedan<{ id: string; kod: string }>(ljudi[0], 'select public.stvori_malu_ligu($1) as r', ['Gym crew']);
  for (const u of ljudi.slice(1)) await kao(u, 'select public.pridruzi_se($1)', [l.kod]);
  return l;
}

let n: string, s: string, a: string;
const TJ = '2027-01-04', IDUCI = '2027-01-11';
beforeEach(async () => {
  db = new PGlite();
  revizije.clear();
  await db.exec(SUPABASE);
  for (const f of ['0001_kopije.sql', '0002_liga.sql', '0004_rang_liga.sql']) await db.exec(datoteka(f));
  await db.exec(datoteka('0006_podsjetnici.sql').replace(/create extension if not exists \w+;/g, ''));
  // Twice: running it again must be harmless.
  await db.exec(datoteka('0007_prijatelji.sql'));
  await db.exec(datoteka('0007_prijatelji.sql'));
  await db.exec(datoteka('0008_pocetak_sezone.sql'));
  await db.exec(datoteka('0009_popravci.sql'));
  await db.exec(POMICNI_SAT);
  await sada('2027-01-10 12:00');
  n = await osoba(1, 'Nikola Platnjak'); s = await osoba(2, 'Sogi Horvat'); a = await osoba(3, 'Ana Kovac');
});

describe('duels between friends', () => {
  it('goes by the share of your own plan, never more than the workouts in the backup', async () => {
    await druzina(n, s);
    await trenira(n, TJ, 5, 3);
    await trenira(s, TJ, 3, 2, { gotovo: 3 }); // Claims three, the backup has two.
    const p = await pogled(n);
    expect(p.dvoboji).toHaveLength(1);
    expect(p.dvoboji[0].ljudi.map((c) => [c.ime, c.ja, c.gotovo, c.plan, c.postotak])).toEqual([['Nikola P.', true, 3, 5, 60], ['Sogi H.', false, 2, 3, 67]]);
    expect(p.prosli).toEqual([]);
    // Lowering the plan on Sunday doesn't help.
    await trenira(n, TJ, 3, 3);
    expect((await pogled(n)).dvoboji[0].ljudi[0]).toMatchObject({ plan: 5, postotak: 60 });
  });

  it('is counted once on Monday at eight, and the winner and the wins stay', async () => {
    await druzina(n, s);
    for (const [u, t] of [[n, 1], [s, 2]] as const) await kao(u, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(t))]);
    await trenira(n, TJ, 4, 4);
    await trenira(s, TJ, 4, 3);
    await pogled(s);
    await poslano();
    // Seven in the morning: a workout from Sunday that only came now still counts.
    await sada('2027-01-11 07:00');
    expect((await pogled(n)).prosli).toEqual([]);
    expect(await poslano()).toEqual([]);
    await trenira(s, TJ, 4, 3);
    await sada('2027-01-11 08:05');
    expect(await poslano()).toEqual([
      ['1', 'You won last week\'s duel', 'You 100%, Sogi H. 75%. A new one starts today.', 'prijatelji'],
      ['2', 'You lost last week\'s duel', 'You 75%, Nikola P. 100%. A new one starts today.', 'prijatelji']
    ]);
    expect(await poslano()).toEqual([]);
    // Too late now, the week stays as it was counted.
    await trenira(s, TJ, 4, 4);
    const p = await pogled(s);
    expect(p.prosli[0].pobjeda).toBe(false);
    expect(p.prosli[0].ljudi.map((c) => [c.ime, c.postotak, c.pobjeda])).toEqual([['Sogi H.', 75, false], ['Nikola P.', 100, true]]);
    // A new duel is on, and Nikola has a win.
    expect(p.tjedan).toBe(IDUCI);
    expect(p.dvoboji[0].ljudi.map((c) => [c.ime, c.postotak, Number(c.pobjeda)])).toEqual([['Sogi H.', 0, 0], ['Nikola P.', 0, 1]]);
  });

  it.each([
    ['both finish: both win', [4, 4], [3, 3], [true, true]],
    ['the same, but not done: a draw', [4, 2], [2, 1], [false, false]],
    ['nobody trained: nobody wins', [4, 0], [3, 0], [false, false]],
    ['a small plan done beats a big one almost done', [6, 5], [2, 2], [false, true]]
  ])('%s', async (_, [pn, gn], [ps, gs], ishod) => {
    await druzina(n, s);
    await trenira(n, TJ, pn, gn);
    await trenira(s, TJ, ps, gs);
    await pogled(n);
    await sada('2027-01-11 09:00');
    expect((await pogled(n)).prosli[0].ljudi.map((c) => c.pobjeda)).toEqual(ishod);
  });

  it('a rest week is no duel', async () => {
    await druzina(n, s);
    await trenira(n, TJ, 4, 4);
    await trenira(s, TJ, 4, 0, { odmor: true });
    expect((await pogled(n)).dvoboji[0].ljudi[1].odmor).toBe(true);
    await sada('2027-01-11 09:00');
    expect((await pogled(n)).prosli).toEqual([]);
    expect(Number((await pogled(n)).dvoboji[0]?.ljudi[0].pobjeda ?? 0)).toBe(0);
  });

  it('an odd number makes one group of three, latecomers wait, and people who stopped opening the app are left out', async () => {
    const ljudi = [n, s, a, await osoba(4, 'Dora Vuk'), await osoba(5, 'Ivan Horvat'), await osoba(6, 'Marko Maric')];
    const l = await druzina(...ljudi.slice(0, 5));
    for (const u of ljudi.slice(0, 5)) await trenira(u, TJ, 3, 1);
    const skupine = await Promise.all((await Promise.all([pogled(ljudi[0])])).map(() => db.query<{ par: number; k: number }>('select par, count(*)::int as k from liga.dvoboji group by par order by par')));
    expect(skupine[0].rows).toEqual([{ par: 1, k: 2 }, { par: 2, k: 3 }]);
    // Joined after the draw.
    await kao(ljudi[5], 'select public.pridruzi_se($1)', [l.kod]);
    await trenira(ljudi[5], TJ, 3, 1);
    expect(await pogled(ljudi[5])).toMatchObject({ dvoboji: [], ceka: true });
    // Three weeks later only two still open the app.
    await sada('2027-01-31 12:00');
    await trenira(n, '2027-01-25', 3, 1);
    await trenira(s, '2027-01-25', 3, 1);
    expect((await pogled(n)).dvoboji[0].ljudi.map((c) => c.ime)).toEqual(['Nikola P.', 'Sogi H.']);
    expect((await db.query<{ k: number }>(`select count(*)::int as k from liga.dvoboji where tjedan = '2027-01-25'`)).rows[0].k).toBe(2);
  });

  it('leaving the league or the app ends the open duel, without a winner unless the week was done', async () => {
    const l = await druzina(n, s);
    await trenira(n, TJ, 3, 2);
    await trenira(s, TJ, 3, 1);
    await pogled(n);
    await kao(s, 'select public.napusti_malu_ligu($1)', [l.id]);
    expect((await pogled(n)).dvoboji[0].ljudi.map((c) => c.ime)).toEqual(['Nikola P.']);
    await sada('2027-01-11 09:00');
    expect((await pogled(n)).prosli).toEqual([]);
    await db.query('delete from auth.users where id = $1', [n]);
    for (const t of ['liga.tjedni', 'liga.dvoboji', 'liga.vijesti']) {
      expect((await db.query(`select 1 from ${t} where user_id = $1`, [n])).rows, t).toEqual([]);
    }
  });
});

describe('news from friends', () => {
  it('a new league, a stronger rank and a finished week are news once, and only for friends', async () => {
    await druzina(n, s);
    await trenira(s, TJ, 3, 1, { liga: 0, rang: 'Rookie I' });
    await trenira(s, TJ, 3, 3, { liga: 2, rang: 'Athlete III' });
    await trenira(s, TJ, 3, 3, { liga: 2, rang: 'Athlete III' });
    // The rank fades and comes back: no news.
    await trenira(s, TJ, 3, 3, { liga: 2, rang: 'Rookie I' });
    await trenira(s, TJ, 3, 3, { liga: 2, rang: 'Athlete III' });
    const v = (await pogled(n)).vijesti;
    expect(v.map((x) => [x.ime, x.vrsta, x.sto, x.ja]).sort()).toEqual([['Sogi H.', 'liga', '2', false], ['Sogi H.', 'rang', 'Athlete III', false], ['Sogi H.', 'tjedan', '3', false]]);
    // No ids of people, no weights: these and nothing else.
    expect(Object.keys(v[0]).sort()).toEqual(['id', 'ime', 'ja', 'moja', 'nastalo', 'saka', 'sto', 'vrsta']);
    expect((await pogled(s)).vijesti.every((x) => x.ja)).toBe(true);
    expect((await pogled(a)).vijesti).toEqual([]);
    await sada('2027-01-25 12:00');
    expect((await pogled(n)).vijesti).toEqual([]);
  });

  it('a fist bump: one from each friend, none to yourself or to a stranger', async () => {
    await druzina(n, s);
    await kao(s, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(2))]);
    await trenira(s, TJ, 3, 3);
    const v = (await pogled(n)).vijesti[0];
    const saka = (u: string) => jedan<number | null>(u, 'select public.saka($1) as r', [v.id]);
    expect([await saka(n), await saka(n), await saka(s), await saka(a)]).toEqual([1, 1, null, null]);
    expect((await pogled(n)).vijesti[0]).toMatchObject({ saka: 1, moja: true });
    expect((await pogled(s)).vijesti[0]).toMatchObject({ saka: 1, moja: false, ja: true });
    expect(await poslano()).toEqual([['2', 'Nikola P. sent you a 👊', 'For finishing your week.', 'prijatelji']]);
  });

  it('phones hear about friends by day, four times a day at most, and only while they want to', async () => {
    await druzina(n, s);
    await kao(n, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify(tel(1))]);
    await trenira(s, TJ, 3, 1, { liga: 0, rang: 'Beginner III' });
    await sada('2027-01-10 23:30');
    await trenira(s, TJ, 3, 1, { liga: 1 });
    expect(await poslano()).toEqual([]);
    await sada('2027-01-11 08:30');
    expect(await poslano()).toEqual([['1', 'Sogi H. moved up to Snake', 'Send a 👊', 'prijatelji']]);
    for (const liga of [2, 3, 4, 5, 6]) await db.query('update liga.rang set liga = $1 where user_id = $2', [liga, s]);
    expect(await poslano()).toHaveLength(3);
    await kao(n, 'select public.javi_prijatelje($1::jsonb, false)', [JSON.stringify(tel(1))]);
    await sada('2027-01-13 12:00');
    await db.query('update liga.rang set liga = 7 where user_id = $1', [s]);
    expect(await poslano()).toEqual([]);
    await expect(kao(n, 'select public.javi_prijatelje($1::jsonb, true)', [JSON.stringify({ ...tel(1), endpoint: 'https://evil.example/x' })])).rejects.toThrow(/not a push address/);
  });

  it('turned off: out of the duel, no news either way, and the old news is gone', async () => {
    await druzina(n, s);
    await trenira(n, TJ, 3, 3);
    await trenira(s, TJ, 3, 3);
    expect((await pogled(n)).vijesti).toHaveLength(2);
    await kao(s, 'select public.postavi_dijeljenje(false)');
    const p = await pogled(n);
    expect(p.vijesti.map((v) => v.ja)).toEqual([true]);
    expect(p.dvoboji[0].ljudi.map((c) => c.ime)).toEqual(['Nikola P.']);
    expect(await pogled(s)).toMatchObject({ dijeli: false, dvoboji: [], vijesti: [] });
    await kao(s, 'select public.postavi_dijeljenje(true)');
    expect((await pogled(s)).dijeli).toBe(true);
  });
});

describe('what the server keeps to itself', () => {
  it('nobody reads the tables or calls the helpers, and a stranger can\'t call anything', async () => {
    for (const t of ['liga.tjedni', 'liga.dvoboji', 'liga.vijesti', 'liga.sake', 'podsjetnici.prijatelji', 'podsjetnici.poruke']) {
      await expect(kao(n, `select * from ${t}`), t).rejects.toThrow(/permission denied/);
    }
    for (const f of [`liga.objavi_vijest('${id(1)}', 'liga', '7', 'x')`, `podsjetnici.javi('${id(1)}', 'a', 'b')`, 'podsjetnici.uzmi_poruke()', 'podsjetnici.posalji()', 'liga.zakljuci()']) {
      await expect(kao(n, `select ${f}`), f).rejects.toThrow(/permission denied/);
    }
    await db.exec('set role anon');
    await expect(db.query('select public.prijatelji()')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
    await expect(kao('', 'select public.prijatelji()')).rejects.toThrow();
  });

  it('junk weeks change nothing', async () => {
    for (const x of [null, {}, [1, 'a'], [{ t: '2020-01-06', plan: 3, gotovo: 3 }], [{ t: TJ, plan: 'x', gotovo: 1 }], [{ t: TJ }]]) {
      await kao(n, 'select public.objavi_tjedne($1::jsonb)', [JSON.stringify(x)]);
    }
    expect((await db.query('select 1 from liga.tjedni')).rows).toEqual([]);
  });

  it('knows today\'s rank names', async () => {
    const redom = RANGOVI.flatMap((r) => ['III', 'II', 'I'].map((k) => `${RANG_NAZIVI[r]} ${k}`));
    const b = (await db.query<{ b: number }>('select liga.rang_broj(x) as b from unnest($1::text[]) x', [redom])).rows.map((x) => Number(x.b));
    expect(b).toEqual(redom.map((_, i) => b[0] + i));
  });
});
