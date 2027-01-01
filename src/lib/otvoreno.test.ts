import { describe, expect, it } from 'vitest';
import type { Serija, Trening } from '../types';
import { stoJeOtvoreno } from './otvoreno';
import { kodPozivnice } from './pozivnica';

const trening = (id: number, x: Partial<Trening> = {}) =>
  ({ id, datum: `2026-12-${10 + id}T17:00:00Z`, zavrseno: `2026-12-${10 + id}T18:00:00Z`, danNaziv: 'Push', izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true, ...x }) as Trening;
const serija = (treningId: number, zagrijavanje = false) => ({ id: treningId, treningId, vjezbaId: 'bench', redni: 1, kg: 60, ponavljanja: 8, zagrijavanje, datum: '2026-12-20T17:10:00Z' }) as Serija;
const nakon = (n: number, ligaPrije = false) => {
  const id = Array.from({ length: n }, (_, i) => i + 1);
  return stoJeOtvoreno({ treninzi: id.map((i) => trening(i)), serije: id.map((i) => serija(i)) }, ligaPrije);
};

describe('what opens with training', () => {
  it('the rank after the first workout, the league after the third', () => {
    expect([0, 1, 2, 3, 40].map((n) => nakon(n))).toEqual([
      { treninga: 0, rang: false, liga: false }, { treninga: 1, rang: true, liga: false }, { treninga: 2, rang: true, liga: false },
      { treninga: 3, rang: true, liga: true }, { treninga: 40, rang: true, liga: true }
    ]);
  });
  it('a league seen before, or an invite, keeps it open however few workouts there are', () => {
    expect(nakon(0, true)).toMatchObject({ rang: false, liga: true });
    expect(nakon(2, true).liga).toBe(true);
  });
  it('counts a workout that was done: also a short one, not a warm-up alone, a rest day or core at home', () => {
    const kratak = trening(1, { zavrseno: '2026-12-11T17:04:00Z' });
    expect(stoJeOtvoreno({ treninzi: [kratak], serije: [serija(1)] }, false).treninga).toBe(1);
    expect(stoJeOtvoreno({ treninzi: [trening(1)], serije: [serija(1, true)] }, false).treninga).toBe(0);
    expect(stoJeOtvoreno({ treninzi: [trening(1, { vrsta: 'oporavak' }), trening(2, { vrsta: 'trup' })], serije: [serija(1), serija(2)] }, false).treninga).toBe(0);
  });
});

describe('an invite typed in', () => {
  it('takes the whole message, the link or the code', () => {
    for (const t of ['Join my league "Gym bros" on Musculus https://musculus-psi.vercel.app/pridruzi/FRND2345', 'musculus-psi.vercel.app/pridruzi/frnd2345/', ' frnd2345 ']) expect(kodPozivnice(t)).toBe('FRND2345');
  });
  it('refuses anything else', () => {
    for (const t of ['', 'hello', 'https://musculus-psi.vercel.app/pridruzi/FRND23', 'https://musculus-psi.vercel.app/pridruzi/FRND23456', 'FRND 2345']) expect(kodPozivnice(t)).toBeNull();
  });
});
