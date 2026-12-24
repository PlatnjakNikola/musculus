import { expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { odgovara, rijeciUpita } from './trazenjeVjezbi';

it('search knows đ like the other Croatian letters, and words in another script match only themselves', () => {
  const moja = { ...VJEZBE[0], id: 'v_x', naziv: 'Istezanje leđa' };
  for (const upit of ['leđa', 'leda', 'LEĐA istezanje']) expect(odgovara(moja, rijeciUpita(upit), {}), upit).toBe(true);
  expect(VJEZBE.filter((v) => odgovara(v, rijeciUpita('leđa'), {}))).toEqual([]);
  expect(VJEZBE.filter((v) => odgovara(v, rijeciUpita('卧推'), {}))).toEqual([]);
  expect(odgovara({ ...moja, naziv: 'Жим лёжа' }, rijeciUpita('жим'), {})).toBe(true);
});
