import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Trening } from '../types';
import { zapisiTijek } from './tijek';

/** The end of a rest behind every screen: it rings once, is announced once, and a rest that is gone does neither. */
const spremiste = new Map<string, string>();
let vidljivo = 'visible';
const zvoni = vi.fn();
const zahtjevi: { za: number; kraj: number }[] = [];
const t = { id: 7, datum: '2026-12-22T18:00:00.000Z', vjezbe: [{ vjezbaId: 'bench', serije: 3, repMin: 8, repMax: 12 }] } as Trening;
const tijek = (odmorDo: number | null) => zapisiTijek(t, { idx: 0, odmorDo, odmorUkupno: 150, stoperica: null, nacrti: {}, zag: {}, preskocene: [], ostaju: [] });
const zakljucaj = (o: typeof import('./obavijesti')) => { vidljivo = 'hidden'; o.najaviNaOdlasku(); vidljivo = 'visible'; };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-22T18:30:00.000Z'));
  spremiste.clear();
  zvoni.mockClear();
  zahtjevi.length = 0;
  const localStorage = { getItem: (k: string) => spremiste.get(k) ?? null, setItem: (k: string, v: string) => void spremiste.set(k, v) };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('document', { get visibilityState() { return vidljivo; } });
  vi.stubGlobal('navigator', { vibrate: zvoni });
  vi.stubGlobal('window', { setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (x: number) => clearTimeout(x) });
  vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { zahtjevi.push(JSON.parse(o.body)); return new Response(null, { status: 202 }); });
  spremiste.set('musculus-obavijesti', JSON.stringify({ odmor: true, pretplata: { endpoint: 'https://x/y' } }));
});

describe('the end of a rest', () => {
  it('rings once, on whatever screen, and is announced once however often the phone is locked', async () => {
    const o = await import('./obavijesti');
    const kraj = Date.now() + 90_000;
    tijek(kraj);
    o.zapamtiOdmor(kraj);
    zakljucaj(o);
    // Another screen, back to the workout, and the app opened again: still the same rest.
    o.pratiOdmor(t, true);
    o.zapamtiOdmor(kraj);
    zakljucaj(o);
    vi.resetModules();
    const poslije = await import('./obavijesti');
    poslije.pratiOdmor(t, true);
    zakljucaj(poslije);
    expect(zahtjevi).toMatchObject([{ kraj, za: 90 }]);
    expect(zvoni).not.toHaveBeenCalled();
    poslije.zapamtiOdmor(kraj + 60_000);
    zakljucaj(poslije);
    expect(zahtjevi.map((x) => x.kraj)).toEqual([kraj, kraj + 60_000]);
  });

  it('is picked up on Today after the phone closed the app, and rings there', async () => {
    const o = await import('./obavijesti');
    tijek(Date.now() + 60_000);
    o.pratiOdmor(t, true);
    vi.advanceTimersByTime(59_000);
    expect(zvoni).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_000);
    o.pratiOdmor(t, true);
    vi.advanceTimersByTime(600_000);
    expect(zvoni).toHaveBeenCalledTimes(1);
  });

  it('skipped, or the workout finished or deleted from anywhere: silent', async () => {
    const o = await import('./obavijesti');
    for (const prekini of [() => { tijek(null); o.zapamtiOdmor(null); }, () => o.pratiOdmor(undefined, true)]) {
      tijek(Date.now() + 60_000);
      o.zapamtiOdmor(Date.now() + 60_000);
      prekini();
      zakljucaj(o);
      vi.advanceTimersByTime(120_000);
    }
    expect(zvoni).not.toHaveBeenCalled();
    expect(zahtjevi).toEqual([]);
  });

  it('only buzzes when the sound is turned off', async () => {
    const o = await import('./obavijesti');
    o.pratiOdmor(t, false);
    o.zapamtiOdmor(Date.now() + 60_000);
    vi.advanceTimersByTime(120_000);
    expect(zvoni).toHaveBeenCalledExactlyOnceWith([200, 100, 200]);
  });
});
