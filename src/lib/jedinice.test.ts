import { afterEach, describe, expect, it } from 'vitest';
import { mapaVjezbi } from '../stanje';
import type { PlanVjezba, Serija } from '../types';
import { kilazaIzPostotka } from './faze';
import { opisSerije, serijeUkratko } from './format';
import { broj, izKg, jedinicaZa, postaviJedinice, procitajTezinu, tezina, tonaza, uKg } from './jedinice';
import { obicnaSipka, PLOCE, ploceZaKilazu, sipkaZa } from './ploce';
import { korak, prijedlog } from './progresija';
import { sumnjivaSerija } from './sumnja';
import { kilazaDropa } from './tok';
import { zagrijavajuce } from './zagrijavanje';

const v = mapaVjezbi([]);
const bench = v.get('bench')!;
const bucice = [...v.values()].find((x) => x.poRuci && x.tip === 'kg' && !x.donjiDio)!;
const pv = { vjezbaId: 'bench', serije: 2, repMin: 6, repMax: 8 } as PlanVjezba;
const lbs = (n: number) => uKg(n, 'lbs');

describe('pounds', () => {
  afterEach(() => postaviJedinice({}));

  it('every weight anyone types comes back as the same number', () => {
    for (let n = 1; n <= 2200; n += 0.5) expect(izKg(lbs(n), 'lbs')).toBe(n);
    for (let n = 0.25; n <= 1000; n += 0.25) expect(izKg(uKg(n, 'kg'), 'kg')).toBe(n);
  });

  it('an old set opened in pounds and saved untouched keeps its kilos', () => {
    expect(broj(62.5, 'lbs')).toBe('137.8');
    expect(procitajTezinu(137.8, 'lbs', 62.5)).toBe(62.5);
    expect(procitajTezinu(140, 'lbs', 62.5)).toBe(lbs(140));
  });

  it('the same weight lifted again after a change of unit is the same weight, not a PR', () => {
    for (const [kg, j] of [[60, 'lbs'], [80, 'lbs'], [100, 'lbs'], [lbs(135), 'kg']] as const) {
      const opet = procitajTezinu(Number(broj(kg, j)), j, undefined, [undefined, 20, kg])!;
      expect(opet).toBe(kg);
    }
    // Two old weights that read the same: the heavier one, so nothing is beaten by a rounding.
    expect(procitajTezinu(132.3, 'lbs', undefined, [60, lbs(132.3), 60])).toBe(lbs(132.3));
    // The set being corrected keeps its own.
    expect(procitajTezinu(132.3, 'lbs', 60, [lbs(132.3)])).toBe(60);
    expect(procitajTezinu(135, 'lbs', undefined, [60])).toBe(lbs(135));
  });

  it('is chosen for the app, and apart from it for one exercise', () => {
    postaviJedinice({ jedinica: 'lbs', jedinicaVjezbi: { [bucice.id]: 'kg' } });
    expect([jedinicaZa(), jedinicaZa(bench), jedinicaZa(bucice)]).toEqual(['lbs', 'lbs', 'kg']);
    expect(opisSerije({ kg: lbs(135), ponavljanja: 8 }, bench)).toBe('135 lbs × 8');
    expect(opisSerije({ kg: 20, ponavljanja: 8 }, bucice)).toBe('20 kg × 8');
    expect(serijeUkratko([{ kg: 20, ponavljanja: 8 }, { kg: 20, ponavljanja: 7 }, { kg: 18, ponavljanja: 9 }] as Serija[], bucice)).toBe('20 kg × 8, 7 · 18 kg × 9');
    expect(tonaza(10_000)).toBe('22,046 lbs');
    postaviJedinice({});
    expect(tezina(62.5, bench)).toBe('62.5 kg');
    expect(tezina(119.97, bench, 1)).toBe('120 kg');
  });

  it('progression, percentages, warm-up and drop sets land on weights a pound gym has', () => {
    postaviJedinice({ jedinica: 'lbs' });
    const s = (kg: number, ponavljanja: number) => ({ kg, ponavljanja, rir: 1 });
    const gore = prijedlog(bench, pv, [s(lbs(185), 8), s(lbs(185), 8)]);
    expect(izKg(gore.kg!, 'lbs')).toBe(190);
    expect(gore.kg).toBe(lbs(190));
    expect(gore.poruka).toContain('+5 lbs');
    expect(izKg(prijedlog(bench, pv, [s(lbs(185), 8)], { danaOdZadnjeg: 60 }).kg!, 'lbs') % 5).toBe(0);
    expect(izKg(kilazaIzPostotka(80, lbs(225), korak(bench))!, 'lbs')).toBe(180);
    expect(zagrijavajuce(lbs(225), korak(bench), obicnaSipka('lbs')).map((x) => izKg(x.kg, 'lbs'))).toEqual([90, 135, 180]);
    expect(izKg(kilazaDropa(lbs(50), korak(bucice)), 'lbs')).toBe(40);
  });

  it('counts plates in pounds on a 45 lbs bar', () => {
    postaviJedinice({ jedinica: 'lbs' });
    expect(izKg(sipkaZa(bench, {})!, 'lbs')).toBe(45);
    expect(ploceZaKilazu(225, 45, PLOCE.lbs)).toEqual({ poStrani: [45, 45], ukupno: 225 });
    expect(ploceZaKilazu(185, 45, PLOCE.lbs).poStrani).toEqual([45, 25]);
    expect(sipkaZa(bench, { sipka: 15 })).toBe(15);
  });

  it('asks about a typo in the same unit', () => {
    postaviJedinice({ jedinica: 'lbs' });
    const prije = [{ id: 1, treningId: 1, vjezbaId: 'bench', redni: 1, kg: lbs(135), ponavljanja: 8, zagrijavanje: false, datum: '2026-12-01T10:00:00Z' }] as Serija[];
    const x = sumnjivaSerija(bench, { kg: lbs(1350), ponavljanja: 8 }, prije, { spol: 'm', godinaRodjenja: 1997 }, 85)!;
    expect([x.broj, x.razlog, izKg(x.prijedlog!.kg!, 'lbs')]).toEqual(['1350 lbs', 'Your heaviest so far is 135 lbs.', 135]);
  });
});
