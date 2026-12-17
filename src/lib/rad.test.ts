import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija } from '../types';
import { radTreninga } from './rad';

const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
let id = 0;
const serija = (vjezbaId: string, kg: number | undefined, ponavljanja: number | undefined, rir?: number, dodatno: Partial<Serija> = {}): Serija =>
  ({ id: ++id, treningId: 1, vjezbaId, redni: id, kg, ponavljanja, rir, zagrijavanje: false, datum: `2026-12-17T18:${String(id % 60).padStart(2, '0')}:00.000Z`, ...dodatno });
const efektivne = (ove: Serija[], ranije: Serija[] = []) => radTreninga(ove, ranije, vjezbe).efektivne;

describe('effective sets: fair XP for the work done', () => {
  it('3 × 8 at 60 kg one rep from failure beats 4 × 8 at 50 kg with three in reserve', () => {
    // The same lifter, whose best so far is 60 kg × 8.
    const ranije = [serija('bench', 60, 8, 1)];
    const tesko = efektivne([1, 2, 3].map(() => serija('bench', 60, 8, 1)), ranije);
    const lako = efektivne([1, 2, 3, 4].map(() => serija('bench', 50, 8, 3)), ranije);
    expect(tesko).toBeGreaterThan(lako + 0.3);
    expect(tesko).toBeCloseTo(3, 0);
  });

  it('the same sets spread over more muscles earn more than piled on one', () => {
    const jedan = efektivne(Array.from({ length: 12 }, () => serija('bench', 60, 8, 1)));
    const vise = efektivne([...Array.from({ length: 6 }, () => serija('bench', 60, 8, 1)), ...Array.from({ length: 6 }, () => serija('lat_pull', 50, 10, 1))]);
    expect(vise).toBeGreaterThan(jedan);
    expect(vise).toBeCloseTo(12, 0);
  });

  it('a heavier load counts a little more, a first time is never marked down, warm-ups and stretches count nothing', () => {
    const ranije = [serija('cucanj', 100, 5, 1)];
    expect(efektivne([serija('cucanj', 100, 5, 1)], ranije)).toBeGreaterThan(efektivne([serija('cucanj', 50, 5, 1)], ranije));
    expect(efektivne([serija('cucanj', 40, 8, 1)])).toBeCloseTo(1, 1);
    expect(efektivne([serija('cucanj', 40, 8, 1, { zagrijavanje: true }), serija('childs_pose', undefined, undefined, undefined, { sekunde: 40 })])).toBe(0);
  });

  it('a walk counts per 5 minutes, at most six', () => {
    expect(efektivne([serija('walking', undefined, undefined, undefined, { sekunde: 20 * 60 })])).toBe(4);
    expect(efektivne([serija('walking', undefined, undefined, undefined, { sekunde: 90 * 60 })])).toBe(6);
  });
});
