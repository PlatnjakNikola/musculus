import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { Serija, Trening } from '../types';
import { najboljePoVjezbi, rangoviKategorija, rekordiUTreningu, rekordneSerije, treninziSRekordom } from './analiza';
import { rangoviMisica } from './misicniRang';
import { ocijeniTrening } from './ocjenaTreninga';
import { prijedlogIzProslih, prosliTreninziVjezbe } from './progresija';
import { radTreninga } from './rad';
import { rekordiPoPonavljanjima } from './rekordi';
import { sumnjivaSerija } from './sumnja';

// Lat pulldown at 50 kg on the usual machine; on another one the same pull reads 80 kg.
const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
const lat = vjezbe.get('lat_pull')!;
const SADA = new Date('2026-12-30T18:00:00');
let id = 0;
const serija = (treningId: number, prijeDana: number, kg: number, ponavljanja: number, drugaSprava?: boolean): Serija =>
  ({ id: ++id, treningId, vjezbaId: 'lat_pull', redni: id, kg, ponavljanja, ocjena: 'taman', zagrijavanje: false, datum: new Date(SADA.getTime() - prijeDana * 864e5 + id * 1000).toISOString(), ...(drugaSprava ? { drugaSprava } : {}) });
const trening = (tid: number, prijeDana: number): Trening =>
  ({ id: tid, datum: new Date(SADA.getTime() - prijeDana * 864e5).toISOString(), danNaziv: 'Pull', izPlana: true, vjezbe: [{ vjezbaId: 'lat_pull', serije: 3, repMin: 8, repMax: 12 }], zagrijavanje: true, zglobovi: true, istezanje: true });
const ista = [50, 50, 50].map((kg) => serija(1, 9, kg, 10));
const druga = [80, 80, 80].map((kg) => serija(2, 5, kg, 10, true));
const sve = [...ista, ...druga];
const treninzi = [trening(1, 9), trening(2, 5)];
const ja = { spol: 'm' as const, godinaRodjenja: 1995 };
const pv = { vjezbaId: 'lat_pull', serije: 3, repMin: 8, repMax: 12 };

describe('a workout on another machine', () => {
  it('is no record, and the best stays the usual machine\'s', () => {
    expect(rekordiUTreningu(2, sve, vjezbe, 80)).toEqual([]);
    expect(rekordneSerije(2, sve, vjezbe, 80).size).toBe(0);
    expect(treninziSRekordom(sve, vjezbe, 80).size).toBe(0);
    expect(najboljePoVjezbi(sve, vjezbe, undefined, undefined, 80).get('lat_pull')!.serija.kg).toBe(50);
    expect(rekordiPoPonavljanjima(sve).every((r) => r.kg === 50)).toBe(true);
    // The same sets without the mark would have been one.
    expect(rekordiUTreningu(2, sve.map((s) => ({ ...s, drugaSprava: undefined })), vjezbe, 80)).toHaveLength(1);
  });
  it('moves no rank', () => {
    expect(rangoviKategorija(sve, vjezbe, ja, 80, SADA)).toEqual(rangoviKategorija(ista, vjezbe, ja, 80, SADA));
    expect(rangoviMisica(sve, vjezbe, ja, 80, SADA)).toEqual(rangoviMisica(ista, vjezbe, ja, 80, SADA));
  });
  it('the next weight goes on from the usual machine, and the other one from its own last time', () => {
    const sljedece = (naDrugoj: boolean) => prijedlogIzProslih(lat, pv, prosliTreninziVjezbe(treninzi, sve, 'lat_pull', undefined, naDrugoj), SADA.getTime());
    expect(sljedece(false)).toMatchObject({ kg: 50, ponavljanja: 11 });
    expect(sljedece(true)).toMatchObject({ kg: 80, ponavljanja: 11 });
    // The first time there, nothing is suggested.
    expect(prijedlogIzProslih(lat, pv, prosliTreninziVjezbe(treninzi.slice(0, 1), ista, 'lat_pull', undefined, true)).kg).toBeUndefined();
  });
  it('the work still counts in full, and makes the usual machine\'s sets worth no less after it', () => {
    const lagana = [20, 20, 20].map((kg) => serija(3, 2, kg, 10, true));
    expect(radTreninga(lagana, ista, vjezbe).efektivne).toBe(radTreninga(ista, [], vjezbe).efektivne);
    const poslije = [50, 50, 50].map((kg) => serija(4, 1, kg, 10));
    expect(radTreninga(poslije, sve, vjezbe).efektivne).toBe(radTreninga(poslije, ista, vjezbe).efektivne);
  });
  it('nobody is asked about a weight that is only strange for the usual machine', () => {
    expect(sumnjivaSerija(lat, { kg: 80, ponavljanja: 10 }, ista, ja, 80)).not.toBeNull();
    expect(sumnjivaSerija(lat, { kg: 80, ponavljanja: 10 }, ista, ja, 80, true)).toBeNull();
    // Against itself it still is.
    expect(sumnjivaSerija(lat, { kg: 800, ponavljanja: 10 }, sve, ja, 80, true)).not.toBeNull();
    expect(sumnjivaSerija(lat, { kg: 80, ponavljanja: 10 }, sve, ja, 80)).not.toBeNull();
  });
  it('the workout\'s score is not held against the last time', () => {
    const slabija = [30, 30, 30].map((kg) => serija(5, 1, kg, 10, true));
    const o = ocijeniTrening(trening(5, 1), [...ista, ...slabija], vjezbe, 80);
    expect([o.serije, o.bolje, o.rekordi]).toEqual([3, 0, 0]);
    expect(o.bodovi).toBe(ocijeniTrening(trening(6, 1), slabija.map((s) => ({ ...s, treningId: 6, drugaSprava: undefined })), vjezbe, 80).bodovi);
  });
});
