import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { izracunajPregled, mapaVjezbi, type Podaci } from '../stanje';
import type { Profil, Serija, Trening } from '../types';
import { mojiRezultati } from './mojiRezultati';
import { rangoviMisica } from './misicniRang';
import { rekordiPoPonavljanjima } from './rekordi';
import { serijePoMisicu } from './volumen';

/** Worked out by the version that still asked what each bar weighs. Nothing here may change because it no longer does. */
const PRIJE = new URL('./ukupnaKilaza.testdata.json', import.meta.url);
const sada = new Date('2026-12-30T12:00:00');

/** Ten weeks with every kind of bar. Smith machine sets have the bar that was inside their weight written beside it. */
function povijest(): Podaci {
  const treninzi: Trening[] = [], serije: Serija[] = [];
  const vjezbe: [string, number, number, number, number?][] = [
    ['bench', 80, 1.25, 6], ['smith_kosi', 50, 2.5, 9, 10], ['bench_press_smith', 48, 2.5, 8, 8], ['skull_crusher_ez', 30, 1.25, 10], ['ez_bar_curl', 32.5, 1.25, 10],
    ['cucanj', 100, 2.5, 6], ['rumunjsko', 90, 2.5, 8], ['veslanje_sipka', 70, 1.25, 8], ['rdl_smith', 60, 2.5, 8, 10], ['bucice_ravna', 30, 1, 9]
  ];
  for (let tjedan = 0; tjedan < 10; tjedan++) {
    const d = new Date('2026-10-19T17:00:00');
    d.setDate(d.getDate() + tjedan * 7);
    const id = tjedan + 1, u = (min: number) => new Date(d.getTime() + min * 6e4).toISOString();
    treninzi.push({
      id, datum: u(0), zavrseno: u(70), danNaziv: 'Everything', izPlana: false, zagrijavanje: true, zglobovi: true, istezanje: false,
      ...(tjedan % 3 === 0 ? { smithSipka: 8, sipka: 15 } : {}), vjezbe: vjezbe.map(([vjezbaId]) => ({ vjezbaId, serije: 3, repMin: 6, repMax: 10 }))
    });
    vjezbe.forEach(([vjezbaId, kg, korak, ponavljanja, sipka], i) => {
      for (let n = 0; n < 4; n++) {
        serije.push({
          id: serije.length + 1, treningId: id, vjezbaId, redni: n + 1, kg: n ? kg + tjedan * korak : Math.round(kg / 2), ponavljanja: n ? ponavljanja - (n === 3 ? 1 : 0) : 10,
          ...(sipka ? { sipka } : {}), rir: 2, ocjena: 'taman', zagrijavanje: n === 0, datum: u(5 + i * 6 + n)
        });
      }
    });
  }
  const profil = { spol: 'm', godinaRodjenja: 1996, visina: 182, iskljuceneVjezbe: [], problemi: [], sipka: 20, smithSipka: 10, ezSipka: 8 } as unknown as Profil;
  return { profil, plan: undefined, vlastite: [], vjezbe: mapaVjezbi([]), treninzi, aktivni: undefined, serije, mjerenja: [{ id: 1, datum: '2026-12-20T08:00:00.000Z', kg: 84 }], testovi: [], xp: [], znacke: [] } as unknown as Podaci;
}

describe('the weight typed is the whole weight', () => {
  it('sums, records and ranks of an old history are the same to the last digit', () => {
    const p = povijest(), pr = izracunajPregled(p, sada);
    const radne = p.serije.filter((s) => !s.zagrijavanje);
    const bodovi = (x: object) => Object.fromEntries(Object.entries(x).map(([k, r]) => [k, r?.info?.bodovi ?? r?.bodovi ?? null]));
    const sad = {
      rang: pr.ukupno?.bodovi, kategorije: bodovi(pr.kategorije), najbolje: pr.kontekstZnacki.najbolje,
      misici: bodovi(rangoviMisica(radne, p.vjezbe, p.profil, pr.kilaza, sada)),
      podignuto: Object.fromEntries([...new Set(radne.map((s) => s.vjezbaId))].map((id) => [id, radne.filter((s) => s.vjezbaId === id).reduce((z, s) => z + s.kg! * s.ponavljanja!, 0)])),
      rekordi: Object.fromEntries(['smith_kosi', 'bench_press_smith', 'skull_crusher_ez', 'bench'].map((id) => [id, rekordiPoPonavljanjima(radne.filter((s) => s.vjezbaId === id)).map((r) => r.kg)])),
      moji: mojiRezultati(p, pr.kilaza).map(({ v, tekst }) => `${v.id}: ${tekst}`),
      serije: serijePoMisicu(p.serije, p.vjezbe, new Date('2026-10-01'))
    };
    expect(sad.rang).toBeGreaterThan(0);
    if (process.env.ZAPISI) writeFileSync(PRIJE, `${JSON.stringify(sad, null, 1)}\n`);
    expect(JSON.parse(JSON.stringify(sad))).toEqual(JSON.parse(readFileSync(PRIJE, 'utf8')));
  });
});
