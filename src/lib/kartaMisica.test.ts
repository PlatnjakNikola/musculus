import { describe, expect, it } from 'vitest';
import { misicVjezbe, SKUPINE_MISICA, VJEZBE } from '../data/vjezbe';
import type { Serija } from '../types';
import { NA_KARTI } from './kartaMisica';
import { serijePoMisicu, sporedniMisici } from './volumen';

const mapa = new Map(VJEZBE.map((v) => [v.id, v]));
const serija = (vjezbaId: string): Serija =>
  ({ treningId: 1, vjezbaId, redni: 1, kg: 20, ponavljanja: 10, sekunde: 40, zagrijavanje: false, datum: '2026-12-02T10:00:00' });

describe('every exercise on the body', () => {
  it('every muscle the app ranks and counts has a place on the body map', () => {
    for (const [m] of SKUPINE_MISICA.flatMap((g) => g.misici)) expect(NA_KARTI.has(m), m).toBe(true);
  });

  it("every exercise's own map shows its main and helping muscles; cardio shows what it works", () => {
    const bez: string[] = [];
    for (const v of VJEZBE) {
      const glavni = misicVjezbe(v);
      const pomocni = sporedniMisici(v).filter((m) => m !== 'kardio');
      if (glavni !== 'kardio' && !NA_KARTI.has(glavni)) bez.push(`${v.id}: ${glavni}`);
      for (const m of pomocni) if (!NA_KARTI.has(m)) bez.push(`${v.id}: ${m}`);
      if (glavni === 'kardio' && pomocni.length === 0 && v.sporedni?.length) bez.push(`${v.id}: nothing to show`);
    }
    expect(bez).toEqual([]);
  });

  it('every exercise that works a muscle adds sets to it on the whole-body map (not stretches)', () => {
    const od = new Date('2026-12-01T00:00:00');
    const bez: string[] = [];
    for (const v of VJEZBE) {
      if (v.istezanje) continue;
      const r = serijePoMisicu([serija(v.id)], mapa, od);
      const glavni = misicVjezbe(v);
      if (glavni !== 'kardio' && !(r[glavni]! > 0)) bez.push(`${v.id}: ${glavni}`);
      if (glavni === 'kardio') for (const m of (v.sporedni ?? []).filter((x) => x !== 'kardio')) if (!(r[m]! > 0)) bez.push(`${v.id}: ${m}`);
    }
    expect(bez).toEqual([]);
  });

  it('variations count the helping muscles their main version counts: a curl is a curl, with one arm or on a cable', () => {
    const uvijekPomazu = ['biceps', 'bocno_rame', 'prednje_rame', 'straznje_rame', 'loza', 'trbuh'];
    // Turning the arm out is the one that really works alone.
    expect(VJEZBE.filter((v) => !v.istezanje && !v.id.startsWith('external_rotation') && uvijekPomazu.includes(misicVjezbe(v)) && !v.sporedni?.length).map((v) => v.id)).toEqual([]);
  });

  it('stretches are only for stretching: no arm balance or strength hold is marked as one', () => {
    const drzanja = ['bound_headstand', 'eight_angle_pose', 'firefly_pose', 'flying_lizard_pose', 'four_limbed_staff_pose', 'half_boat_pose', 'side_crow_pose'];
    for (const id of drzanja) expect(mapa.get(id)?.istezanje, id).toBeFalsy();
    // Backbends stretch the front of the body, not the lower back.
    for (const id of ['cobra_stretch', 'sphinx_pose']) expect(misicVjezbe(mapa.get(id)!), id).toBe('trbuh');
  });
});
