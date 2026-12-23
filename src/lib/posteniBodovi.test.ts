import { describe, expect, it } from 'vitest';
import { misicVjezbe, VJEZBE } from '../data/vjezbe';
import type { Misic, Serija } from '../types';
import { posteniBodovi, radTreninga, radZa } from './rad';
import { RAD, XP, xpOporavkaPoRadu, xpPoRadu, xpTrupaPoRadu, xpZaTrening } from './xp';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
const zaMisic = (m: Misic, i = 0) => VJEZBE.filter((v) => v.tip === 'kg' && misicVjezbe(v) === m)[i].id;

/** A week of training: for each day, exercises with their sets, all a rep from failure. Gives the week's XP by both rules. */
function tjedan(dani: [Misic, number, number][][], rir = 1) {
  const serije: Serija[] = [];
  const treninzi = dani.map((d, i) => {
    const datum = new Date(2026, 11, 28 + i, 18);
    let n = 0;
    for (const [m, koja, komada] of d) for (let r = 1; r <= komada; r++) {
      serije.push({ id: serije.length + 1, treningId: i + 1, vjezbaId: zaMisic(m, koja), redni: r, kg: 50, ponavljanja: 8, rir, zagrijavanje: false, datum: new Date(datum.getTime() + ++n * 180_000).toISOString() });
    }
    return { id: i + 1, datum: datum.toISOString() };
  });
  let novo = 0;
  let staro = 0;
  for (const t of treninzi) {
    const nase = serije.filter((s) => s.treningId === t.id);
    novo += xpPoRadu({ efektivne: radZa(t, serije, vjezbe).efektivne, kardio: 0, trajanjeMin: 60, zagrijan: true, brojRekorda: 0, rekordaUTjednu: 0, vecDanas: 0, ispunjavaTjedniCilj: false }).reduce((a, s) => a + s.xp, 0);
    staro += xpZaTrening({ izPlana: true, efektivneSerije: radTreninga(nase, serije.filter((s) => s.datum < t.datum), vjezbe).efektivne, trajanjeMin: 60, zagrijavanjeIZglobovi: true, imaTrup: false, brojRekorda: 0, vecDanas: 0, ispunjavaTjedniCilj: false }).reduce((a, s) => a + s.xp, 0);
  }
  return { novo, staro };
}

describe('the fair league: the work counts, not the visits', () => {
  it('more work earns more: 15 sets of triceps over five days beat 9 over three', () => {
    const pet = tjedan(Array.from({ length: 5 }, (_, i) => [['triceps', i % 4, 3]] as [Misic, number, number][]));
    const tri = tjedan([[['triceps', 0, 3]], [['triceps', 1, 3]], [['triceps', 2, 3]]]);
    expect(pet.novo).toBeGreaterThan(tri.novo);
    expect(pet.novo / tri.novo).toBeCloseTo(15 / 9, 1);
  });

  it('five visits with little in them lose to two with more: 6 sets against 9', () => {
    const pet = tjedan([[['triceps', 0, 2]], [['triceps', 0, 1]], [['triceps', 1, 1]], [['triceps', 1, 1]], [['triceps', 1, 1]]]);
    const dva = tjedan([[['triceps', 0, 3], ['triceps', 1, 2]], [['triceps', 2, 4]]]);
    expect(dva.novo).toBeGreaterThan(pet.novo);
    // By the old rules it was the other way round: five visits paid five times.
    expect(dva.staro).toBeLessThan(pet.staro);
  });

  it('the same sets earn the same in two, three or five days', () => {
    const misici: Misic[] = ['prsa', 'lats', 'triceps', 'biceps', 'kvadriceps'];
    const svaki = (dana: number, po: number) => tjedan(Array.from({ length: dana }, () => misici.map((m) => [m, 0, po] as [Misic, number, number])));
    const [dva, tri, sest] = [svaki(2, 6), svaki(3, 4), svaki(6, 2)];
    expect(Math.max(dva.novo, tri.novo, sest.novo) - Math.min(dva.novo, tri.novo, sest.novo)).toBeLessThanOrEqual(4); // rounding only
    expect(sest.staro - dva.staro).toBeGreaterThan(150);
  });

  it('quality counts: the same sets closer to failure earn more', () => {
    expect(tjedan([[['prsa', 0, 8]]], 1).novo).toBeGreaterThan(tjedan([[['prsa', 0, 8]]], 4).novo * 1.5);
  });

  it('endless sets for one muscle are no way up: past 20 a week half, past 30 next to nothing', () => {
    const [dvadeset, trideset, cetrdeset] = [20, 30, 40].map((n) => tjedan(Array.from({ length: 5 }, () => [['biceps', 0, n / 5]] as [Misic, number, number][])).novo);
    expect((trideset - dvadeset) / dvadeset).toBeCloseTo(0.25, 1);
    expect(cetrdeset - trideset).toBeLessThan(dvadeset * 0.1);
  });
});

describe('the pieces', () => {
  const u = { efektivne: 15, kardio: 0, trajanjeMin: 60, zagrijan: true, brojRekorda: 0, rekordaUTjednu: 0, vecDanas: 0, ispunjavaTjedniCilj: false };
  const zbroj = (s: { xp: number }[]) => s.reduce((a, x) => a + x.xp, 0);

  it('an ordinary workout earns about what it did before', () => {
    expect(xpPoRadu(u)).toEqual([{ tip: 'rad', xp: 150 }, { tip: 'zagrijavanje', xp: 15 }]);
    expect(zbroj(xpZaTrening({ izPlana: true, efektivneSerije: 15, trajanjeMin: 60, zagrijavanjeIZglobovi: true, imaTrup: true, brojRekorda: 0, vecDanas: 0, ispunjavaTjedniCilj: false }))).toBe(160);
  });
  it('records are paid the same number a week for everyone', () => {
    expect(xpPoRadu({ ...u, brojRekorda: 5 }).at(-1)).toEqual({ tip: 'rekord', xp: 3 * XP.rekord });
    expect(xpPoRadu({ ...u, brojRekorda: 5, rekordaUTjednu: 5 }).at(-1)).toEqual({ tip: 'rekord', xp: XP.rekord });
    expect(xpPoRadu({ ...u, brojRekorda: 5, rekordaUTjednu: 6 })).toHaveLength(2);
  });
  it('a day never passes its limit, and with the weekly bonus stays inside what the server counts (600)', () => {
    const s = xpPoRadu({ ...u, efektivne: 60, brojRekorda: 3, ispunjavaTjedniCilj: true });
    expect(zbroj(s)).toBe(RAD.dnevniMax + XP.tjedniCilj);
    expect(zbroj(s)).toBeLessThanOrEqual(600);
    expect(xpPoRadu({ ...u, vecDanas: RAD.dnevniMax })).toEqual([]);
  });
  it('under 15 minutes earns nothing', () => expect(xpPoRadu({ ...u, trajanjeMin: 14 })).toEqual([]));
  it('core at home is paid by its sets, at most one a minute; a rest day by its cardio, or a little for mobility', () => {
    expect(xpTrupaPoRadu({ efektivne: 6, trajanjeMin: 12, vecDanas: 0 })).toEqual([{ tip: 'trup', xp: 60 }]);
    expect(xpTrupaPoRadu({ efektivne: 6, trajanjeMin: 0.2, vecDanas: 0 })).toEqual([{ tip: 'trup', xp: 10 }]);
    expect(xpOporavkaPoRadu({ efektivne: 6, kardio: 6, vecDanas: 0, oporavakVecDanas: false })).toEqual([{ tip: 'rad', xp: 36 }]);
    expect(xpOporavkaPoRadu({ efektivne: 0, kardio: 0, vecDanas: 0, oporavakVecDanas: false })).toEqual([{ tip: 'oporavak', xp: 15 }]);
    expect(xpOporavkaPoRadu({ efektivne: 0, kardio: 0, vecDanas: 0, oporavakVecDanas: true })).toEqual([]);
  });
  it('starts on a Monday, and older workouts keep the old rules', () => {
    expect(new Date(2026, 11, 28).getDay()).toBe(1);
    expect([posteniBodovi(new Date(2026, 11, 27, 23, 59)), posteniBodovi(new Date(2026, 11, 28))]).toEqual([false, true]);
    const stare: Serija[] = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, treningId: 1, vjezbaId: zaMisic('prsa'), redni: i + 1, kg: 50, ponavljanja: 8, rir: 1, zagrijavanje: false, datum: new Date(2026, 11, 21, 18, i * 3).toISOString() }));
    expect(radZa({ id: 1, datum: new Date(2026, 11, 21, 18).toISOString() }, stare, vjezbe).efektivne).toBe(radTreninga(stare, [], vjezbe).efektivne);
  });
});
