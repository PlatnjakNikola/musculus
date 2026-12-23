import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija } from '../types';
import { sumnjivaSerija } from './sumnja';

const v = (id: string) => VJEZBE.find((x) => x.id === id)!;
const ja = { spol: 'm' as const, godinaRodjenja: 1990 };
const s = (vjezbaId: string, x: Partial<Serija>, dan = 1): Serija => ({ treningId: dan, vjezbaId, redni: 1, zagrijavanje: false, datum: `2026-12-${String(dan).padStart(2, '0')}T18:00:00`, ...x });
const pitaj = (id: string, x: Partial<Serija>, prije: Serija[] = [], kg: number | null = 85) => sumnjivaSerija(v(id), x, prije, ja, kg);

describe('a set that looks mistyped', () => {
  const klupa = [s('bench', { kg: 70, ponavljanja: 8 }, 1), s('bench', { kg: 73.5, ponavljanja: 8 }, 4)];

  it('asks about a weight far over the heaviest so far, and says what was probably meant', () => {
    expect(pitaj('bench', { kg: 450, ponavljanja: 8 }, klupa)).toMatchObject({ broj: '450 kg', razlog: 'Your heaviest so far is 73.5 kg.', prijedlog: undefined });
    expect(pitaj('bench', { kg: 735, ponavljanja: 8 }, klupa)?.prijedlog).toEqual({ kg: 73.5, ponavljanja: 8 });
    expect(pitaj('bench', { kg: 7.35, ponavljanja: 8 }, klupa)?.prijedlog).toEqual({ kg: 73.5, ponavljanja: 8 });
  });

  it('lets honest progress, lighter days and another gym through', () => {
    for (const kg of [75, 80, 100, 110, 50, 40, 20]) expect(pitaj('bench', { kg, ponavljanja: 8 }, klupa), `${kg} kg`).toBeNull();
    // Small weights: the next dumbbells can be double and still be right.
    expect(pitaj('lateralno', { kg: 7.5, ponavljanja: 12 }, [s('lateralno', { kg: 4, ponavljanja: 12 })])).toBeNull();
  });

  it('asks about reps and holds too, but not about the stopwatch\'s kind of numbers', () => {
    expect(pitaj('bench', { kg: 73.5, ponavljanja: 80 }, klupa)).toMatchObject({ broj: '80 reps', prijedlog: { kg: 73.5, ponavljanja: 8 } });
    expect(pitaj('zgibovi', { ponavljanja: 12 }, [s('zgibovi', { ponavljanja: 5 })])).toBeNull();
    expect(pitaj('plank', { sekunde: 600 }, [s('plank', { sekunde: 60 })])).toMatchObject({ broj: '10 min', prijedlog: { sekunde: 60 } });
    expect(pitaj('plank', { sekunde: 90 }, [s('plank', { sekunde: 60 })])).toBeNull();
    expect(pitaj('treadmill_running', { sekunde: 300 * 60 }, [s('treadmill_running', { sekunde: 30 * 60 })])?.prijedlog).toEqual({ sekunde: 30 * 60 });
    expect(pitaj('treadmill_running', { sekunde: 45 * 60 }, [s('treadmill_running', { sekunde: 20 * 60 })])).toBeNull();
  });

  it('the first time, only asks when the set would already be Titan', () => {
    expect(pitaj('bench', { kg: 80, ponavljanja: 5 })).toBeNull();
    expect(pitaj('bench', { kg: 120, ponavljanja: 5 })).toBeNull();
    expect(pitaj('bench', { kg: 450, ponavljanja: 5 })).toMatchObject({ broj: '450 kg × 5' });
    expect(pitaj('zgibovi', { ponavljanja: 80 })).toMatchObject({ broj: '80 reps' });
    // Warm-ups of the same exercise are no history to compare with.
    expect(pitaj('bench', { kg: 80, ponavljanja: 5 }, [s('bench', { kg: 20, ponavljanja: 10, zagrijavanje: true })])).toBeNull();
  });
});
