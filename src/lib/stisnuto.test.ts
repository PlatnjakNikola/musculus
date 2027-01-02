import { describe, expect, it } from 'vitest';
import { provjeriKopiju, type Kopija } from './kopija';
import { raspakiraj, stisni, type StisnutaKopija } from './stisnuto';

const kopija = (serija: number): Kopija => ({
  aplikacija: 'rangiraj', verzija: 1, napravljena: '2027-01-02T10:00:00.000Z', obrisano: { 'serije|a': 5 },
  podaci: {
    profil: [{ id: 'ja', ime: 'Šime 👊' }], plan: [], vlastiteVjezbe: [], treninzi: [{ id: 1 }], mjerenja: [], testovi: [], xp: [{ xp: 5 }], znacke: [],
    serije: Array.from({ length: serija }, (_, i) => ({ id: i + 1, treningId: 1 + Math.floor(i / 18), vjezbaId: ['bench', 'cucanj', 'lat_pull'][i % 3], redni: (i % 3) + 1, kg: 60 + (i % 9) * 2.5, ponavljanja: 8 + (i % 4), ocjena: 'taman', zagrijavanje: false, datum: new Date(1.7e12 + i * 2e5).toISOString(), uid: `${(i * 7919).toString(36)}x${i.toString(36)}`, izmjena: 1.7e12 + i * 2e5 }))
  }
});

describe('a smaller cloud copy', () => {
  it('comes back exactly as it was, whatever is in it', async () => {
    for (const n of [0, 1, 9000]) expect(await raspakiraj(JSON.parse(JSON.stringify(await stisni(kopija(n)))))).toEqual(kopija(n));
  });
  it('three years of sets take less than a fifth of the room, and the parts the server reads stay readable', async () => {
    const k = kopija(9000), s = await stisni(k) as StisnutaKopija;
    expect(JSON.stringify(s).length).toBeLessThan(JSON.stringify(k).length / 5);
    expect([s.podaci.treninzi, s.podaci.xp]).toEqual([k.podaci.treninzi, k.podaci.xp]);
  });
  it('a copy saved as before is read as before', async () => {
    const k = kopija(3);
    expect(await raspakiraj(k)).toBe(k);
    expect(await raspakiraj(null)).toBeNull();
  });
  it('an app that can\'t read it asks for a refresh, and a cut-off one is called damaged', async () => {
    const s = await stisni(kopija(50)) as StisnutaKopija;
    expect(() => provjeriKopiju(s as unknown as Kopija)).toThrow(/newer version/);
    await expect(raspakiraj({ ...s, podaci: { ...s.podaci, serije: s.podaci.serije.slice(0, 40) } })).rejects.toThrow(/damaged/);
  });
});
