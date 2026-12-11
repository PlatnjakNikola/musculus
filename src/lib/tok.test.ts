import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import type { PlanVjezba } from '../types';
import { grupa, kilazaDropa, nakonSerije, sljedecaSerija } from './tok';

const v = (id: string) => VJEZBE.find((x) => x.id === id)!;
const pv = (vjezbaId: string, serije: number, extra: Partial<PlanVjezba> = {}): PlanVjezba => ({ vjezbaId, serije, repMin: 8, repMax: 12, ...extra });

/** Runs a whole workout by always following nakonSerije, and returns the order of sets and rests. */
function odradi(vjezbe: PlanVjezba[]): string[] {
  const radne = vjezbe.map(() => 0);
  const drop = vjezbe.map(() => 0);
  const sljedeca = (j: number) => sljedecaSerija(vjezbe[j], v(vjezbe[j].vjezbaId), { radne: radne[j], drop: drop[j] });
  const put: string[] = [];
  let i = 0;
  for (let k = 0; k < 50; k++) {
    if (sljedeca(i) === 'drop') drop[i]++;
    else radne[i]++;
    put.push(vjezbe[i].vjezbaId);
    const d = nakonSerije(vjezbe, i, sljedeca);
    if (d.odmor) put.push('odmor');
    if (d.idx === 'kraj') return [...put, 'kraj'];
    i = d.idx;
  }
  throw new Error('never finishes');
}

describe('workout flow', () => {
  it('superset: one set of each, then rest, and the group is found from either side', () => {
    const plan = [pv('bench', 1), pv('letenje_sprava', 2), pv('pregib_sprava', 2, { uz: true }), pv('cekic', 1)];
    expect(grupa(plan, 1)).toEqual([1, 2]);
    expect(grupa(plan, 2)).toEqual([1, 2]);
    expect(grupa(plan, 3)).toEqual([3]);
    expect(odradi(plan)).toEqual([
      'bench', 'odmor',
      'letenje_sprava', 'pregib_sprava', 'odmor',
      'letenje_sprava', 'pregib_sprava', 'odmor',
      'cekic', 'kraj'
    ]);
  });

  it('after the planned sets it moves on without a new row; the last one leads to the end', () => {
    const plan = [pv('bench', 3), pv('cekic', 2)];
    expect(odradi(plan)).toEqual(['bench', 'odmor', 'bench', 'odmor', 'bench', 'odmor', 'cekic', 'odmor', 'cekic', 'kraj']);
  });

  it('a drop set comes right after the last set, without rest, and only with a weight', () => {
    const plan = [pv('lateralno_sprava', 2, { dropset: true }), pv('cekic', 1)];
    expect(odradi(plan)).toEqual(['lateralno_sprava', 'odmor', 'lateralno_sprava', 'lateralno_sprava', 'odmor', 'cekic', 'kraj']);
    expect(sljedecaSerija(pv('plank', 1, { dropset: true }), v('plank'), { radne: 1, drop: 0 })).toBeNull();
  });

  it('an extra set extends the exercise, and a skipped exercise is not forgotten', () => {
    // An extra set is one more planned set of this workout's copy of the exercise.
    expect(sljedecaSerija(pv('bench', 4), v('bench'), { radne: 3, drop: 0 })).toBe('radna');
    expect(sljedecaSerija(pv('bench', 2), v('bench'), { radne: 2, drop: 0 })).toBeNull();
    // Skipped the first exercise: after the last one, the first is still waiting.
    const plan = [pv('bench', 1), pv('cekic', 1)];
    const gotovo = [0, 1];
    const d = nakonSerije(plan, 1, (j) => sljedecaSerija(plan[j], v(plan[j].vjezbaId), { radne: gotovo[j], drop: 0 }));
    expect(d).toEqual({ idx: 0, odmor: true });
  });

  it('the drop weight is about 20% lower, on a step that exists', () => {
    expect(kilazaDropa(50, 2.5)).toBe(40);
    expect(kilazaDropa(12, 2)).toBe(10);
    expect(kilazaDropa(5, 2.5)).toBe(2.5);
    expect(kilazaDropa(100, 5)).toBe(80);
  });
});
