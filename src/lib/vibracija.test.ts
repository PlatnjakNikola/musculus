import { describe, expect, it } from 'vitest';
import { uzorakDrzanja } from './vibracija';

describe('the rumble while holding', () => {
  it('builds up: pulses get longer and closer together, and it ends before the hold does', () => {
    const u = uzorakDrzanja(1000);
    const pulsevi = u.filter((_, i) => i % 2 === 0);
    const razmaci = u.filter((_, i) => i % 2 === 1);
    expect(pulsevi.length).toBeGreaterThan(6);
    expect(u.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(960);
    for (let i = 1; i < razmaci.length; i++) expect(razmaci[i]).toBeLessThanOrEqual(razmaci[i - 1]);
    for (let i = 1; i < pulsevi.length; i++) expect(pulsevi[i]).toBeGreaterThanOrEqual(pulsevi[i - 1]);
    expect(u.every((x) => Number.isInteger(x) && x > 0)).toBe(true);
  });
});
