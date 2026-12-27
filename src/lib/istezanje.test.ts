import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { HLADJENJE } from '../data/pokreti/hladjenje';
import type { Serija } from '../types';
import { ISTEZANJA, istezanjaZa, minutaIstezanja } from './istezanje';
import { slikaIstezanja } from './pokret/prikaz';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
let id = 0;
const serije = (vjezbaId: string, n: number, zagrijavanje = false): Serija[] =>
  Array.from({ length: n }, () => ({ id: ++id, treningId: 1, vjezbaId, redni: id, kg: 50, ponavljanja: 8, zagrijavanje, datum: '2026-12-19T18:00:00.000Z' }));
const ids = (s: Serija[], problemi: Parameters<typeof istezanjaZa>[2] = []) => istezanjaZa(s, vjezbe, problemi).map((i) => i.id);

describe('stretching after the workout follows what was trained', () => {
  it('chest and triceps day: chest and triceps stretches, nothing for the legs', () => {
    const r = ids([...serije('bench', 4), ...serije('bench_kosi', 3), ...serije('triceps_kabel', 3)]);
    expect(r).toContain('prsa_vrata');
    expect(r).toContain('triceps_iznad');
    expect(r.some((x) => ['kvadriceps', 'loza', 'listovi', 'gluteus'].includes(x))).toBe(false);
    // Only chest, triceps and front delts worked, so two stretches cover it.
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.length).toBeLessThanOrEqual(6);
  });

  it('leg day: quads and hamstrings, standing ones before the floor', () => {
    const popis = istezanjaZa([...serije('cucanj', 4), ...serije('pregib_nogu', 3)], vjezbe);
    const r = popis.map((i) => i.id);
    expect(r).toContain('kvadriceps');
    expect(r).toContain('loza');
    expect(r).not.toContain('prsa_vrata');
    const prviNaPodu = popis.findIndex((i) => i.naPodu);
    if (prviNaPodu >= 0) expect(popis.slice(prviNaPodu).every((i) => i.naPodu)).toBe(true);
  });

  it('sore knees: no deep knee bend, the hip flexor stretch reaches the quads instead', () => {
    const r = ids([...serije('cucanj', 4)], ['koljeno_l']);
    expect(r).not.toContain('kvadriceps');
    expect(r).toContain('pregibaci');
  });

  it('warm-up sets alone ask for no stretching; the time adds up both sides', () => {
    expect(ids(serije('bench', 3, true))).toEqual([]);
    const popis = istezanjaZa(serije('bench', 4), vjezbe);
    expect(minutaIstezanja(popis)).toBeGreaterThanOrEqual(2);
  });
});

it('every stretch is drawn, on the floor and not under it', () => {
  expect(Object.keys(HLADJENJE).sort()).toEqual(ISTEZANJA.map((i) => i.id).sort());
  for (const { id } of ISTEZANJA) {
    const s = slikaIstezanja(id);
    expect(s, id).not.toBeNull();
    expect(s!.okvir.y0, id).toBeGreaterThan(-0.09);
    expect(s!.okvir.y1 - s!.okvir.y0, id).toBeLessThan(2.3);
  }
});
