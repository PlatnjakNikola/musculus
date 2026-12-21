import { describe, expect, it } from 'vitest';
import { uzorakDrzanja, VIBRACIJA_GOTOVO } from './vibracija';

describe('the buzz while holding', () => {
  it('stays on for the whole hold and stops a little before it is done', () => {
    expect(uzorakDrzanja(1000)).toBe(910);
    expect(uzorakDrzanja(50)).toBe(0);
  });

  it('says done with two short buzzes', () => {
    expect(VIBRACIJA_GOTOVO).toEqual([45, 70, 45]);
  });
});
