import { describe, expect, it } from 'vitest';
import { RAZGIBAVANJE_CRTEZI } from '../data/pokreti/razgibavanje';
import { VJEZBE } from '../data/vjezbe';
import { ISTEZANJA, zastoIstezanje } from './istezanje';
import { slikaPokreta } from './pokret/prikaz';
import { RAZGIBAVANJA, razgibavanjeZa, zaVjezbe } from './razgibavanje';

const v = (...ids: string[]) => ids.map((id) => VJEZBE.find((x) => x.id === id)!);
const PUSH = v('smith_kosi', 'vojnicki', 'lateralno', 'cekic', 'letenje_sprava', 'plank');
const NOGE = v('hack_cucanj', 'ekstenzija_nogu', 'pregib_nogu', 'adukcija', 'podizanje_nogu', 'rotacija_kabel');
const ids = (vjezbe: ReturnType<typeof v>, ...x: [Parameters<typeof razgibavanjeZa>[1]?, Parameters<typeof razgibavanjeZa>[2]?]) => razgibavanjeZa(vjezbe, ...x).map((r) => r.id);

describe('the warm-up readies what is trained today', () => {
  it('a push day: shoulders, chest and elbows, nothing for the legs', () => {
    const r = ids(PUSH);
    for (const id of ['krug_rukama', 'zamah_rukama', 'zapesca_laktovi', 'sklek_zid']) expect(r).toContain(id);
    for (const id of ['krug_koljena', 'gleznjevi_zid', 'zamah_strana', 'spori_cucanj']) expect(r).not.toContain(id);
  });
  it('a leg day: knees first, the squat last, the groin and the hamstrings between', () => {
    const r = ids(NOGE);
    expect(r[0]).toBe('krug_koljena');
    expect(r.at(-1)).toBe('spori_cucanj');
    for (const id of ['zamah_naprijed', 'zamah_strana']) expect(r).toContain(id);
    expect(r).not.toContain('krug_rukama');
  });
  it('sore knees get no deep bend, and away from the gym nobody is sent to a bar', () => {
    expect(ids(NOGE, ['koljeno_l'])).not.toContain('peta_gluteus');
    const pull = v('zgibovi', 'lat_pull', 'veslanje_kabel');
    expect(ids(pull)).toContain('lagani_vis');
    expect(ids(pull, [], 'doma')).not.toContain('lagani_vis');
  });
  it('every exercise of the library that lifts something is readied by at least one move, and never by more than six', () => {
    for (const x of VJEZBE.filter((q) => !q.istezanje && !q.ukinuta)) {
      const n = razgibavanjeZa([x], ['koljeno_l'], 'bez').length;
      expect(n, x.naziv).toBeGreaterThan(0);
      expect(n, x.naziv).toBeLessThanOrEqual(6);
    }
    expect(ids(VJEZBE.filter((q) => !q.istezanje).slice(0, 12)).length).toBeLessThanOrEqual(6);
  });
  it('says what for, in the exercises\' own names', () => {
    expect(razgibavanjeZa(PUSH).find((r) => r.id === 'zapesca_laktovi')?.zasto).toBe('Elbows, for Hammer Curl');
    expect(zaVjezbe(v('bench', 'bucice_kosa', 'lateralno'))).toBe('Bench Press and Incline Bench Press');
    expect(zastoIstezanje(ISTEZANJA.find((i) => i.id === 'prsa_vrata')!, PUSH)).toBe('Chest, after Incline Press and Pec Deck Fly');
  });
  it('without exercises yet it is a general one', () => expect(razgibavanjeZa([]).length).toBeGreaterThanOrEqual(4));
});

it('every move is drawn, on the floor and not under it', () => {
  expect(Object.keys(RAZGIBAVANJE_CRTEZI).sort()).toEqual(RAZGIBAVANJA.map((r) => r.id).sort());
  for (const { id } of RAZGIBAVANJA) {
    const slika = slikaPokreta(id);
    expect(slika, id).not.toBeNull();
    expect(slika!.okvir.y0, id).toBeGreaterThan(-0.09);
  }
});
