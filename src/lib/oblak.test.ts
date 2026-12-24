import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { Kopija } from './kopija';
import { odlukaNakonPrijave, opisUredaja, porukaGreske, sazmi } from './oblak';

const meta = (revizija: number, treninga = 10) => ({ revizija, spremljeno: '2026-12-14T10:00:00Z', uredaj: 'iPhone app', sazetak: { treninga } });
const ovdje = { treninga: 3, serija: 40, zadnjiTrening: '2026-12-13T17:00:00Z' };

describe('after signing in', () => {
  it('sends this phone\'s data to an empty account, and brings the cloud copy to an empty phone', () => {
    expect(odlukaNakonPrijave(ovdje, null, 0, 'ne-zna-se')).toBe('posalji');
    expect(odlukaNakonPrijave(ovdje, null, 0, 'moji')).toBe('posalji');
    expect(odlukaNakonPrijave(null, meta(4), 0, 'ne-zna-se')).toBe('vrati');
    expect(odlukaNakonPrijave(null, null, 0, 'tudji')).toBe('nista');
  });

  it('puts both together when they are from the same account, and goes on top of its own copy', () => {
    expect(odlukaNakonPrijave(ovdje, meta(4), 0, 'moji')).toBe('spoji');
    expect(odlukaNakonPrijave(ovdje, meta(4), 3, 'moji')).toBe('spoji');
    expect(odlukaNakonPrijave(ovdje, meta(4), 4, 'moji')).toBe('posalji');
  });

  it('asks first when the workouts here may be someone else\'s; without any, the account\'s copy simply comes', () => {
    const prazno = { treninga: 0, serija: 0, zadnjiTrening: null };
    expect(odlukaNakonPrijave(ovdje, meta(4), 0, 'ne-zna-se')).toBe('pitaj');
    expect(odlukaNakonPrijave(ovdje, null, 0, 'tudji')).toBe('pitaj');
    expect(odlukaNakonPrijave(prazno, null, 0, 'tudji')).toBe('pitaj');
    expect(odlukaNakonPrijave(prazno, meta(4), 0, 'ne-zna-se')).toBe('vrati');
    expect(odlukaNakonPrijave(prazno, meta(4), 0, 'moji')).toBe('spoji');
    expect(odlukaNakonPrijave({ treninga: 0, serija: 5, zadnjiTrening: null }, meta(4), 0, 'ne-zna-se')).toBe('pitaj');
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
    // The account was deleted on another phone, or the sign-in couldn't be renewed: never the database's own words.
    expect(porukaGreske({ code: '23503', message: 'insert or update on table "kopije" violates foreign key constraint "kopije_user_id_fkey"' })).toBe('This account was deleted. Sign out, and sign in again if you want a new one.');
    expect(porukaGreske({ code: '42501', message: 'permission denied for function spremi_kopiju' })).toBe('Your sign-in couldn\'t be checked. Try again in a moment.');
    expect(porukaGreske({ code: '42501', message: 'Only the person who made this league can rename it' })).toMatch(/^Only the person/);
  });
});
