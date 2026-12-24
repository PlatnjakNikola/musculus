import { describe, expect, it } from 'vitest';
import { pocetna } from '../components/LigaPrikaz';
import { bezDuplih, danaDoKraja, presuda, prijeKoliko, tjedniPlana } from './dvoboj';
import type { Suparnik } from './liga';
import { BEZ_ODMORA } from './odmor';

const c = (ime: string, plan: number, gotovo: number, jos: Partial<Suparnik> = {}): Suparnik =>
  ({ ime, ja: ime === 'Ja', plan, gotovo, odmor: false, postotak: Math.min(100, Math.round((100 * gotovo) / plan)), pobjeda: 0, ...jos });
const dan = (d: string) => ({ datum: new Date(`${d}T17:00:00`).toISOString() });

describe('the week sent for duels', () => {
  const srijeda = new Date('2027-01-13T12:00:00');
  it('counts this week and the last one', () => {
    const t = [dan('2027-01-03'), dan('2027-01-04'), dan('2027-01-10'), dan('2027-01-11'), dan('2027-01-12'), dan('2027-01-13')];
    expect(tjedniPlana(t, { daniTjedno: 4 }, BEZ_ODMORA, srijeda)).toEqual([
      { t: '2027-01-11', plan: 4, gotovo: 3, odmor: false }, { t: '2027-01-04', plan: 4, gotovo: 2, odmor: false }
    ]);
  });
  it('a plan changed on Monday leaves last week as it was, and a rest week is marked', () => {
    const rasporedi = [{ od: '', dani: null, tjedno: 3 }, { od: '2027-01-11', dani: null, tjedno: 5 }];
    const r = tjedniPlana([], { daniTjedno: 5, rasporedi }, { ...BEZ_ODMORA, tjedniOdmora: ['2027-01-04'] }, srijeda);
    expect(r.map((x) => [x.plan, x.odmor])).toEqual([[5, false], [3, true]]);
  });
  it('days left count today', () => {
    expect([danaDoKraja(new Date('2027-01-11T10:00:00')), danaDoKraja(srijeda), danaDoKraja(new Date('2027-01-17T23:00:00'))]).toEqual([7, 5, 1]);
  });
});

describe('what the duel card says', () => {
  it.each([
    [[c('Ja', 4, 0), c('Ana', 3, 0)], /Nobody has started/],
    [[c('Ja', 4, 1), c('Ana', 3, 2)], /^Ana is ahead\. 2 more workouts and you're in front/],
    [[c('Ja', 4, 2), c('Ana', 4, 2)], /^Dead level\. One more workout/],
    [[c('Ja', 4, 3), c('Ana', 3, 2)], /^You're ahead/],
    [[c('Ja', 4, 2), c('Ana', 3, 3)], /^Ana is done\. 2 more workouts and you win too/],
    [[c('Ja', 4, 4), c('Ana', 3, 1)], /^Your week is done, so the win is yours\. Ana can still/],
    [[c('Ja', 4, 5), c('Ana', 3, 3)], /both finished/],
    [[c('Ja', 4, 1), c('Ana', 3, 0, { odmor: true })], /^Ana is on a rest week/],
    [[c('Ja', 4, 1, { odmor: true }), c('Ana', 3, 0)], /^Your rest week/],
    [[c('Ja', 4, 1)], /opponent left/],
    // Three: the best of the others is the one to beat.
    [[c('Ja', 5, 2), c('Ana', 3, 1), c('Ivan', 4, 3)], /^Ivan is ahead\. 2 more workouts/]
  ])('%#', (ljudi, sto) => expect(presuda(ljudi)).toMatch(sto));

  it('the same people in two leagues play one duel', () => {
    const a = { ljudi: [c('Ja', 1, 0), c('Ana', 1, 0)] };
    expect(bezDuplih([a, { ljudi: [...a.ljudi].reverse() }, { ljudi: [c('Ja', 1, 0), c('Ivan', 1, 0)] }])).toHaveLength(2);
    // With the server's mark (0009) two people of the same name are two duels.
    expect(bezDuplih([{ ...a, par: 'x' }, { ...a, par: 'y' }, { ...a, par: 'x' }])).toHaveLength(2);
  });

  it('a face shows whole characters, an emoji too', () => {
    expect(['Ana K.', '🔥 Ana', '👨‍👩‍👧', 'šime', ''].map(pocetna)).toEqual(['AK', '🔥A', '👨', 'Š', '?']);
  });

  it('says when it happened', () => {
    const s = new Date('2027-01-13T12:00:00');
    expect(['2027-01-13T11:58:00', '2027-01-13T11:20:00', '2027-01-13T02:00:00', '2027-01-12T23:30:00', '2027-01-08T10:00:00'].map((t) => prijeKoliko(new Date(t).toISOString(), s)))
      .toEqual(['just now', '40 min ago', '10 h ago', 'yesterday', '5 days ago']);
    expect(prijeKoliko(new Date('2027-01-12T22:30:00').toISOString(), new Date('2027-01-13T00:30:00'))).toBe('2 h ago');
  });
});
