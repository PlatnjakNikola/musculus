import type { PlanDan, Problem, Profil } from '../types';
import { dodajDane } from './vrijeme';
import { lokala, prevedi } from './jezik';

/** Monday is 0, Sunday 6. */
export const danUTjednu = (d: Date): number => (d.getDay() + 6) % 7;

/** Fixed training days are set (an empty list means "any day"). */
export const imaRaspored = (profil: Pick<Profil, 'daniTreninga'>): boolean => !!profil.daniTreninga?.length;

/** Without fixed days every day can be a training day. */
export function jeDanTreninga(profil: Pick<Profil, 'daniTreninga'>, d: Date): boolean {
  return !imaRaspored(profil) || profil.daniTreninga!.includes(danUTjednu(d));
}

/** The next training day after this one, within a week. */
export function sljedeciDanTreninga(profil: Pick<Profil, 'daniTreninga'>, od: Date): Date | null {
  if (!imaRaspored(profil)) return null;
  for (let i = 1; i <= 7; i++) {
    const d = dodajDane(od, i);
    if (jeDanTreninga(profil, d)) return d;
  }
  return null;
}

/**
 * With as many training days as the plan has workouts, each weekday keeps its own workout: the first training day of
 * the week does the plan's first day, and so on. Otherwise (or on a rest day) there is none, and the plan rotates.
 */
export function danPlanaZa(profil: Pick<Profil, 'daniTreninga'>, brojDana: number, d: Date): number | null {
  const dani = profil.daniTreninga;
  if (!dani?.length || dani.length !== brojDana) return null;
  const i = dani.indexOf(danUTjednu(d));
  return i >= 0 ? i : null;
}

/** "tomorrow", "on Thursday" or "next Monday", for the next workout. */
export function kadaJe(d: Date, sada = new Date()): string {
  const razlika = Math.round((new Date(d).setHours(12, 0, 0, 0) - new Date(sada).setHours(12, 0, 0, 0)) / 864e5);
  if (razlika <= 0) return prevedi('today');
  if (razlika === 1) return prevedi('tomorrow');
  // "u srijedu", not "u srijeda".
  const ime = d.toLocaleDateString(lokala, { weekday: 'long' }).replace(/a$/, 'u');
  return razlika >= 7 ? prevedi('next {0}', ime) : prevedi('on {0}', ime);
}

/** Days spread through the week with rest between them where there's room: 3 days is Mon, Wed, Fri. */
export function predlozeniDani(n: number): number[] {
  const POREDAK: Record<number, number[]> = {
    1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6]
  };
  return POREDAK[Math.max(1, Math.min(7, n))];
}

/** Fewer training days than before: of the ones set, those trained on most often, then those spread best over the week. */
export function manjeDana(dani: number[], n: number, treninzi: Date[]): number[] {
  if (dani.length <= n) return dani;
  const skupine = dani.reduce<number[][]>((r, d) => [...r, ...r.map((x) => [...x, d])], [[]]).filter((x) => x.length === n);
  const odradeno = (x: number[]) => treninzi.filter((d) => x.includes(danUTjednu(d))).length;
  /** The shortest gap between two training days, around the end of the week too. */
  const razmak = (x: number[]) => Math.min(...x.map((d, i) => (x[(i + 1) % n] - d + 7) % 7 || 7));
  return skupine.reduce((a, x) => (odradeno(x) - odradeno(a) || razmak(x) - razmak(a)) > 0 ? x : a);
}

/**
 * Rest-day mobility, about 12 minutes on the floor: spine, hips, hip flexors, ankles and hamstrings, the places that
 * stiffen from sitting and lifting. Ankle and hip mobility take load off the knees; nothing here loads them.
 */
export const MOBILNOST: PlanDan = {
  naziv: prevedi('Mobility'),
  vjezbe: [
    { vjezbaId: 'cat_cow', serije: 1, repMin: 45, repMax: 60 },
    { vjezbaId: 'quadruped_thoracic_rotation', serije: 2, repMin: 30, repMax: 30 },
    { vjezbaId: 'hip_90_90_stretch', serije: 2, repMin: 30, repMax: 40 },
    { vjezbaId: 'kneeling_hip_flexor_stretch', serije: 2, repMin: 30, repMax: 40 },
    { vjezbaId: 'knee_to_wall_ankle_stretch', serije: 2, repMin: 30, repMax: 30 },
    { vjezbaId: 'lying_hamstring_stretch', serije: 2, repMin: 30, repMax: 40 },
    { vjezbaId: 'childs_pose', serije: 1, repMin: 45, repMax: 60 }
  ]
};

/** An easy walk: blood flow and a little fat burning without tiring the legs for tomorrow. */
export const SETNJA: PlanDan = {
  naziv: prevedi('Easy walk'),
  vjezbe: [{ vjezbaId: 'walking', serije: 1, repMin: 20 * 60, repMax: 40 * 60 }]
};

export type Oporavak = 'mobilnost' | 'setnja';

/** The rest-day session; with a sore knee the two stretches that bend it deeply are swapped for ones that don't. */
export function oporavakZa(vrsta: Oporavak, problemi: Problem[]): PlanDan {
  if (vrsta === 'setnja') return SETNJA;
  if (!problemi.some((p) => p.startsWith('koljeno'))) return MOBILNOST;
  const zamjena: Record<string, string> = { hip_90_90_stretch: 'lying_figure_four_stretch', childs_pose: 'cobra_stretch' };
  return { ...MOBILNOST, vjezbe: MOBILNOST.vjezbe.map((v) => ({ ...v, vjezbaId: zamjena[v.vjezbaId] ?? v.vjezbaId })) };
}
