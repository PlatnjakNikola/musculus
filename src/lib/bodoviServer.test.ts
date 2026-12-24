import { PGlite } from '@electric-sql/pglite';
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { Misic, Profil } from '../types';

/**
 * The server checks a place on the ladder against the XP in the backup (0009_popravci.sql). Nobody who only trains may
 * ever lose a point to that check, wherever they live: here the app itself hands out the points, as many as a day can
 * hold, at the hours where a person's day and the server's fall apart, and the server has to come to the same place.
 */
// Before the app's stand-ins for a browser: PGlite would take them for a real one.
const migracije = ['0001_kopije', '0002_liga', '0004_rang_liga', '0006_podsjetnici', '0007_prijatelji', '0008_pocetak_sezone', '0009_popravci']
  .map((f) => readFileSync(new URL(`../../supabase/migrations/${f}.sql`, import.meta.url), 'utf8').replace(/create extension if not exists \w+;/g, ''));
const SUPABASE = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  create schema net; create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $$ select 1::bigint $$;
  create schema cron; create function cron.schedule(ime text, kada text, sto text) returns bigint language sql as $$ select 1::bigint $$;
  insert into auth.users (id) values ('00000000-0000-4000-8000-000000000001');`;
const POMICNI_SAT = `create or replace function liga.sada() returns timestamptz language sql stable set search_path = '' as $$ select current_setting('musculus.sada')::timestamptz $$;`;
const server = new PGlite();
await server.exec([SUPABASE, ...migracije, POMICNI_SAT].join('\n'));

vi.useFakeTimers({ toFake: ['Date'] });
vi.stubGlobal('sessionStorage', { clear: () => undefined });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
vi.stubGlobal('window', new EventTarget());
const zona = process.env.TZ;
afterAll(() => { vi.useRealTimers(); process.env.TZ = zona; });

const { dodajMjerenje, dodajTest, ispraviTrening, sadrzajKopije, spremiProfilIPlan, upisiProsliTrening, uvezi } = await import('../akcije');
const { misicVjezbe, VJEZBE } = await import('../data/vjezbe');
const { db } = await import('../db');
const { izracunajPregled, ucitajPodatke } = await import('../stanje');
const { uveziCsv } = await import('./csv');

const profil: Profil = {
  id: 'ja', ime: 'A', spol: 'm', godinaRodjenja: 1995, visina: 180, cilj: 'misici', daniTjedno: 1, trajanje: 60, oprema: 'teretana', problemi: [], iskljuceneVjezbe: [],
  stazPrijeMjeseci: 0, tema: 'auto', sakrijKilazu: false, kreirano: '2026-12-01T10:00:00.000Z'
};
/** Four hard sets for every muscle: more than the day's limit of points. */
const MISICI: Misic[] = ['prsa', 'lats', 'gornja_ledja', 'prednje_rame', 'bocno_rame', 'straznje_rame', 'biceps', 'triceps', 'kvadriceps', 'loza', 'gluteus', 'listovi', 'trbuh', 'kosi'];
const puno = (kg: number) => MISICI.flatMap((m) => {
  const v = VJEZBE.find((x) => misicVjezbe(x) === m && x.tip === 'kg')!;
  return Array.from({ length: 4 }, () => ({ vjezbaId: v.id, kg, ponavljanja: 8, rir: 1, zagrijavanje: false }));
});
const sad = (kada: Date) => vi.setSystemTime(kada);
const treniraj = async (pocetak: Date, kg: number) => {
  sad(new Date(pocetak.getTime() + 91 * 60_000));
  return (await upisiProsliTrening({ pocetak, minuta: 90, danNaziv: 'A', vjezbe: [], izPlana: false, zagrijan: true, serije: puno(kg) }))!;
};
const izmjeri = async (kada: Date) => {
  sad(kada);
  await dodajMjerenje({ datum: kada.toISOString(), kg: 80 });
  await dodajTest({ datum: kada.toISOString(), tip: 'sklekovi', vrijednost: 40 });
};

/** Saves the backup, sends the place as the app does, and compares it with what the server kept. */
async function usporedi(kada: Date) {
  sad(kada);
  const kopija = await sadrzajKopije();
  const r = izracunajPregled((await ucitajPodatke())!).rangLige;
  await server.query(`select set_config('musculus.sada', $1, false)`, [kada.toISOString()]);
  await server.exec('delete from public.kopije; delete from liga.rang');
  await server.query('select public.spremi_kopiju($1::jsonb, null, 0, null)', [JSON.stringify(kopija)]);
  await server.query('select public.objavi_rang($1::jsonb)', [JSON.stringify({ sezona: r.sezona.broj, liga: r.liga, divizija: r.divizija, xp: r.xp, najbolji_bodovi: 0 })]);
  const { rows: [mjesto] } = await server.query('select liga, divizija, xp from liga.rang');
  expect(mjesto).toEqual({ liga: r.liga, divizija: r.divizija, xp: r.xp });
  const { rows: [s] } = await server.query<{ xp: number }>(`select liga.xp_razdoblja('00000000-0000-4000-8000-000000000001', liga.sezona_od($1::smallint), liga.sada()) as xp`, [r.sezona.broj]);
  expect(s.xp, 'all the XP of the season').toBeGreaterThanOrEqual(r.xpSezone);
  return r;
}

describe('the check never takes a point from anyone who only trains', () => {
  it.each(['Europe/Zagreb', 'America/New_York', 'America/Los_Angeles', 'Pacific/Honolulu', 'Asia/Kolkata', 'Pacific/Auckland', 'Pacific/Kiritimati'])('%s', async (tz) => {
    process.env.TZ = tz;
    await db.delete();
    await db.open();
    sad(new Date(2026, 11, 14, 5));
    await spremiProfilIPlan({ ...profil, kreirano: new Date().toISOString() });
    // The first morning of the first season.
    await treniraj(new Date(2026, 11, 14, 5, 30), 40);
    await usporedi(new Date(2026, 11, 14, 8));

    // Sunday and Monday, each with all a day can bring: the limit, the week's bonus, a weigh-in and a test. At every hour
    // where Sunday evening and Monday can land on one date in UTC.
    let kg = 42;
    const dani: number[] = [];
    for (const [nedjelja, sati] of [[new Date(2027, 0, 3), [17, 13]], [new Date(2027, 0, 17), [21, 6]], [new Date(2027, 0, 31), [12, 21]]] as const) {
      for (const [i, sat] of sati.entries()) {
        const dan = new Date(nedjelja.getFullYear(), nedjelja.getMonth(), nedjelja.getDate() + i, sat);
        await izmjeri(new Date(dan.getTime() - 30 * 60_000));
        const id = await treniraj(dan, kg += 2);
        dani.push((await db.xp.where('treningId').equals(id).toArray()).reduce((a, x) => a + x.xp, 0));
        await usporedi(new Date(dan.getTime() + 2 * 36e5));
      }
    }
    // The points really were the most a day gives, or this test shows nothing.
    expect(dani).toEqual([600, 600, 600, 600, 600, 600]);

    // Past midnight: started on Sunday, finished on Monday, and Monday's own workout after it.
    await treniraj(new Date(2027, 1, 14, 23, 15), kg += 2);
    await treniraj(new Date(2027, 1, 15, 20), kg += 2);
    await usporedi(new Date(2027, 1, 15, 23));

    // A workout corrected later: its points are counted again, on the day it was done.
    const zadnji = (await db.treninzi.orderBy('datum').last())!;
    await ispraviTrening(zadnji.id!, puno(kg + 5));
    await usporedi(new Date(2027, 1, 16, 9));
    await ispraviTrening(zadnji.id!, puno(kg + 5).slice(0, 6));
    await usporedi(new Date(2027, 1, 16, 10));

    // History from another app brings no points and takes none.
    const prije = await usporedi(new Date(2027, 1, 16, 11));
    await uvezi(uveziCsv(readFileSync(new URL('../../e2e/hevy.csv', import.meta.url), 'utf8'), 'kg')!);
    const strong = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2027-02-15 21:05:12,"Evening",1h,"Bench Press (Barbell)",1,60,8,0,0,"","",\n`;
    await uvezi(uveziCsv(strong, 'kg')!);
    expect((await usporedi(new Date(2027, 1, 16, 12))).xpSezone).toBe(prije.xpSezone);

    // The first morning of the second season.
    await treniraj(new Date(2027, 6, 1, 0, 30), kg);
    expect((await usporedi(new Date(2027, 6, 2, 12))).sezona.broj).toBe(2);
  }, 60_000);
});
