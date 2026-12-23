import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { Kopija } from './kopija';
import { odlukaNakonPrijave, opisUredaja, porukaGreske, sazmi } from './oblak';

const meta = (revizija: number, treninga = 10) => ({ revizija, spremljeno: '2026-12-14T10:00:00Z', uredaj: 'iPhone app', sazetak: { treninga } });
const ovdje = { treninga: 3, serija: 40, zadnjiTrening: '2026-12-13T17:00:00Z' };

describe('after signing in', () => {
  it('sends this phone\'s data to an empty account, and brings the cloud copy to an empty phone', () => {
    expect(odlukaNakonPrijave(ovdje, null, 0, false)).toBe('posalji');
    expect(odlukaNakonPrijave(null, meta(4), 0, false)).toBe('vrati');
    expect(odlukaNakonPrijave(null, null, 0, false)).toBe('nista');
  });

  it('puts both together when they are from the same account, and goes on top of its own copy', () => {
    expect(odlukaNakonPrijave(ovdje, meta(4), 0, true)).toBe('spoji');
    expect(odlukaNakonPrijave(ovdje, meta(4), 3, true)).toBe('spoji');
    expect(odlukaNakonPrijave(ovdje, meta(4), 4, true)).toBe('posalji');
  });

  it('asks first when the workouts here may be someone else\'s, but not when there are none', () => {
    expect(odlukaNakonPrijave(ovdje, meta(4), 0, false)).toBe('pitaj');
    expect(odlukaNakonPrijave({ treninga: 0, serija: 0, zadnjiTrening: null }, meta(4), 0, false)).toBe('spoji');
    expect(odlukaNakonPrijave({ treninga: 0, serija: 5, zadnjiTrening: null }, meta(4), 0, false)).toBe('pitaj');
  });
});

describe('the cloud copy', () => {
  it('sums up finished workouts and sets, and the last workout', () => {
    const k = { podaci: { treninzi: [{ datum: '2026-12-01T17:00:00Z', zavrseno: 'x' }, { datum: '2026-12-10T17:00:00Z', zavrseno: 'y' }, { datum: '2026-12-14T17:00:00Z' }], serije: [1, 2, 3] } } as unknown as Kopija;
    expect(sazmi(k)).toEqual({ treninga: 2, serija: 3, zadnjiTrening: '2026-12-10T17:00:00Z' });
  });

  it('names the phone that saved it, and words errors for people', () => {
    expect(opisUredaja('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toMatch(/^iPhone/);
    expect(opisUredaja('Mozilla/5.0 (Linux; Android 15)')).toMatch(/^Android/);
    expect(porukaGreske(new Error('Backup too large'))).toMatch(/over 5 MB/);
    expect(porukaGreske(new TypeError('Failed to fetch'))).toMatch(/No connection/);
  });
});
