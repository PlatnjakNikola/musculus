import { describe, expect, it } from 'vitest';
import { VJEZBE, misicVjezbe } from '../data/vjezbe';
import { rangoviMisica } from './misicniRang';
import { SL_80, SL_ODSTUPA } from './strengthLevel.testdata';
import type { Serija, Vjezba } from '../types';

const mapa = new Map<string, Vjezba>(VJEZBE.map((v) => [v.id, v]));
const sada = new Date('2026-12-08T12:00:00');
const ja = { spol: 'm' as const, godinaRodjenja: 2000 };

/** The 1RM (kg) at which an exercise first reaches a score for an 80 kg man: 6 is Athlete, 12 is Veteran. */
function prag(id: string, bodovi: number): number {
  const v = mapa.get(id)!;
  const b = (kg: number) => {
    const s: Serija = { treningId: 1, vjezbaId: id, redni: 1, kg, ponavljanja: 1, zagrijavanje: false, datum: '2026-12-02T10:00:00' };
    return rangoviMisica([s], mapa, ja, 80, sada)[misicVjezbe(v)]?.info.bodovi ?? 0;
  };
  let lo = 0, hi = 2000;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (b(m) >= bodovi) hi = m; else lo = m; }
  return hi;
}

describe('every exercise ranks like Strength Level says, next to the lift it is calibrated through', () => {
  // The main lifts keep their own thresholds (lower than Strength Level's at the start), so each exercise is compared
  // after the same scaling its reference lift gets. Within 15% at Athlete and Veteran, on average.
  for (const [id, { sl, preko }] of Object.entries(SL_80)) {
    if (SL_ODSTUPA[id]) continue;
    it(id, () => {
      expect(mapa.get(id), id).toBeDefined();
      const omjer = ([nivo, k]: [number, number]) => {
        const skala = preko ? prag(preko, nivo) / SL_80[preko].sl[k] : 1;
        return prag(id, nivo) / (sl[k] * skala);
      };
      const r = Math.sqrt(omjer([6, 1]) * omjer([12, 2]));
      expect(r, `${id}: the app asks ${r.toFixed(2)}× what Strength Level does`).toBeGreaterThan(1 / 1.15);
      expect(r).toBeLessThan(1.15);
    });
  }
});
