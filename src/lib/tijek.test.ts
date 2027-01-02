import { beforeEach, describe, expect, it, vi } from 'vitest';
import { krajTreninga, najkasnijiPocetak, pocetakTreninga, procitajTijek, usredTreninga, zapisiTijek } from './tijek';

const spremiste = new Map<string, string>();
beforeEach(() => {
  spremiste.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => spremiste.get(k) ?? null, setItem: (k: string, v: string) => void spremiste.set(k, v) });
});

const v = (n: number) => Array.from({ length: n }, (_, i) => ({ vjezbaId: `v${i}`, serije: 3, repMin: 8, repMax: 12 }));
const t = { id: 7, datum: '2026-12-22T18:00:00.000Z', vjezbe: v(5) };
const sada = Date.parse('2026-12-22T18:30:00.000Z');
const tijek = { idx: 3, odmorDo: sada + 40_000, odmorUkupno: 150, stoperica: null, preskocene: ['v1'], ostaju: ['v2'], zag: { v3: [], v2: [{ kg: 20, ponavljanja: 10 }] }, nacrti: { v3: { zag: [], radna: [{ kg: '42.5', rep: '8', napor: { rir: 2 } }], drop: [] } } };

describe('where an open workout stands', () => {
  it('comes back as it was left', () => {
    zapisiTijek(t, tijek);
    expect(procitajTijek(t, sada)).toEqual(tijek);
  });
  it('a rest that ran out meanwhile is over, a stopwatch keeps running', () => {
    const stoperica = { vjezbaId: 'v3', kljuc: 'radna-0', od: sada - 60_000 };
    zapisiTijek(t, { ...tijek, stoperica });
    expect(procitajTijek(t, sada + 41_000)).toMatchObject({ idx: 3, odmorDo: null, stoperica });
  });
  it('an app updated in the middle of a workout keeps what the older one wrote', () => {
    spremiste.set('musculus-tijek', JSON.stringify({ trening: `7|${t.datum}`, idx: 2, odmorDo: null, odmorUkupno: 90, stoperica: sada - 5000, bezRampe: ['v0'], preskocene: ['v1'] }));
    expect(procitajTijek(t, sada)).toEqual({ idx: 2, odmorDo: null, odmorUkupno: 90, stoperica: { vjezbaId: 'v2', kljuc: 'radna-0', od: sada - 5000 }, zag: { v0: [] }, nacrti: {}, preskocene: ['v1'], ostaju: [] });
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
  it('never before its last set, when the phone\'s clock was set back', () => {
    expect(krajTreninga(serije, new Date('2026-12-22T18:05:00.000Z')).toISOString()).toBe('2026-12-22T19:00:00.000Z');
  });
});

describe('when a workout began', () => {
  // Local times: what counts is the day on this phone.
  const iso = (d: string) => new Date(d).toISOString();
  const od = (otvoren: string, ...serije: [string, number?][]) => {
    const d = pocetakTreninga(iso(otvoren), serije.map(([datum, sekunde]) => ({ vjezbaId: 'running', datum: iso(datum), sekunde })), new Date('2026-12-09T18:00:00'));
    return `${d.getDate()}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  it('when it was opened, with a warm-up or a slow start before the first set', () => {
    expect(od('2026-12-09T17:00:00', ['2026-12-09T17:20:00'])).toBe('9. 17:00');
    expect(od('2026-12-09T17:00:00', ['2026-12-09T18:50:00'])).toBe('9. 17:00');
    expect(od('2026-12-09T17:50:00')).toBe('9. 17:50');
  });
  it('shortly before the first set, when it was opened and left', () => {
    expect(od('2026-12-06T20:00:00', ['2026-12-09T18:10:00'], ['2026-12-09T18:40:00'])).toBe('9. 17:55');
    expect(od('2026-12-09T08:00:00', ['2026-12-09T18:10:00'])).toBe('9. 17:55');
    // Not begun yet: from now.
    expect(od('2026-12-06T20:00:00')).toBe('9. 18:00');
  });
  it('a long run or ride written down once, at its end, began when it began', () => {
    expect(od('2026-12-09T14:00:00', ['2026-12-09T17:05:00', 3 * 3600])).toBe('9. 14:00');
    expect(od('2026-12-08T21:00:00', ['2026-12-09T08:00:00', 3600])).toBe('9. 06:45');
  });
  it('timed on a watch and typed in afterwards, it counts for as long as it took', () => {
    expect(od('2026-12-09T17:50:00', ['2026-12-09T17:52:00', 3600])).toBe('9. 16:52');
    // Two in a row add up; what was done in the app before them is inside the same time already.
    expect(od('2026-12-09T17:50:00', ['2026-12-09T17:51:00', 1800], ['2026-12-09T17:52:00', 1800])).toBe('9. 16:52');
    expect(od('2026-12-09T17:00:00', ['2026-12-09T17:10:00'], ['2026-12-09T17:52:00', 1800])).toBe('9. 17:00');
    // By its distance alone, at an easy pace: 1000 m in the water are about 24 minutes.
    expect(new Date(najkasnijiPocetak([{ vjezbaId: 'swimming', datum: iso('2026-12-09T17:52:00'), sekunde: undefined, metara: 1000 }])).getMinutes()).toBe(28);
  });
  it('around midnight the day is the one it was trained on', () => {
    expect(od('2026-12-08T23:40:00', ['2026-12-09T00:20:00'])).toBe('8. 23:40');
    expect(od('2026-12-08T22:50:00', ['2026-12-09T00:05:00'])).toBe('9. 00:00');
    expect(od('2026-12-08T20:00:00', ['2026-12-09T00:40:00'])).toBe('9. 00:25');
  });
  it('before its sets, when the phone\'s clock was set back', () => {
    expect(od('2026-12-09T17:30:00', ['2026-12-09T16:45:00'])).toBe('9. 16:30');
  });
});

describe('a workout going on', () => {
  it('one forgotten this morning is not', () => {
    expect([undefined, t, { datum: '2026-12-22T08:00:00.000Z' }].map((x) => usredTreninga(x, sada))).toEqual([false, true, false]);
  });
});
