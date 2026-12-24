import { beforeEach, describe, expect, it, vi } from 'vitest';
import { krajTreninga, procitajTijek, usredTreninga, zapisiTijek } from './tijek';

const spremiste = new Map<string, string>();
beforeEach(() => {
  spremiste.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => spremiste.get(k) ?? null, setItem: (k: string, v: string) => void spremiste.set(k, v) });
});

const v = (n: number) => Array.from({ length: n }, (_, i) => ({ vjezbaId: `v${i}`, serije: 3, repMin: 8, repMax: 12 }));
const t = { id: 7, datum: '2026-12-22T18:00:00.000Z', vjezbe: v(5) };
const sada = Date.parse('2026-12-22T18:30:00.000Z');
const tijek = { idx: 3, odmorDo: sada + 40_000, odmorUkupno: 150, stoperica: null, bezRampe: ['v3'], preskocene: ['v1'] };

describe('where an open workout stands', () => {
  it('comes back as it was left', () => {
    zapisiTijek(t, tijek);
    expect(procitajTijek(t, sada)).toEqual(tijek);
  });
  it('a rest that ran out meanwhile is over, a stopwatch keeps running', () => {
    zapisiTijek(t, { ...tijek, stoperica: sada - 60_000 });
    expect(procitajTijek(t, sada + 41_000)).toMatchObject({ idx: 3, odmorDo: null, stoperica: sada - 60_000 });
  });
  it('belongs to one workout only, and never points past its exercises', () => {
    zapisiTijek(t, tijek);
    expect(procitajTijek({ ...t, datum: '2026-12-23T18:00:00.000Z' }, sada)).toBeNull();
    expect(procitajTijek({ ...t, vjezbe: v(2) }, sada)?.idx).toBe(1);
    expect(procitajTijek({ ...t, vjezbe: [] }, sada)?.idx).toBe(0);
    spremiste.set('musculus-tijek', '{broken');
    expect(procitajTijek(t, sada)).toBeNull();
  });
});

describe('when a workout ended', () => {
  const serije = [{ datum: '2026-12-22T18:10:00.000Z' }, { datum: '2026-12-22T19:00:00.000Z' }];
  it('now, when Finish is pressed soon after the last set', () => {
    expect(krajTreninga(serije, new Date('2026-12-22T19:20:00.000Z')).toISOString()).toBe('2026-12-22T19:20:00.000Z');
  });
  it('five minutes after the last set, when it was left open overnight', () => {
    expect(krajTreninga(serije, new Date('2026-12-23T07:00:00.000Z')).toISOString()).toBe('2026-12-22T19:05:00.000Z');
  });
  it('now, without any sets', () => {
    expect(krajTreninga([], new Date(sada)).getTime()).toBe(sada);
  });
});

describe('a workout going on', () => {
  it('one forgotten this morning is not', () => {
    expect([undefined, t, { datum: '2026-12-22T08:00:00.000Z' }].map((x) => usredTreninga(x, sada))).toEqual([false, true, false]);
  });
});
