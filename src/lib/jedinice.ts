import type { Jedinica, Profil } from '../types';
import { decimale, tisuce } from './jezik';

/**
 * Kilos or pounds, only for typing and showing: everything is saved in kilos, so ranks, history and backups never
 * depend on it. The choice is app-wide, like a language, with an exception per exercise (a machine marked in pounds
 * in a gym that is otherwise in kilos), so it's kept here once instead of being passed through every screen.
 */
export const LB = 0.45359237;

let postavke: Pick<Profil, 'jedinica' | 'jedinicaVjezbi'> = {};
/** Called with the profile before anything is worked out or drawn. */
export function postaviJedinice(p: Pick<Profil, 'jedinica' | 'jedinicaVjezbi'>) {
  postavke = { jedinica: p.jedinica, jedinicaVjezbi: p.jedinicaVjezbi };
}

/** The unit an exercise is logged in; without one, the unit of the whole app. */
export const jedinicaZa = (v?: { id: string } | null): Jedinica => (v ? postavke.jedinicaVjezbi?.[v.id] : undefined) ?? postavke.jedinica ?? 'kg';

/** Four decimals: 135 lbs always becomes the same number of kilos, so equal weights stay equal and nothing is a PR by a rounding error. */
export const cisto = (kg: number) => Math.round(kg * 1e4) / 1e4;
export const uKg = (n: number, j: Jedinica) => (j === 'lbs' ? cisto(n * LB) : n);
/** Kilos as the number to show: two decimals in kg (1.25 plates), one in lbs. */
export const izKg = (kg: number, j: Jedinica) => (j === 'lbs' ? Math.round((kg / LB) * 10) / 10 : Math.round(kg * 100) / 100);

/** Just the number, as text; empty when there is none. */
export const broj = (kg: number | undefined | null, j: Jedinica): string => (kg === undefined || kg === null || !Number.isFinite(kg) ? '' : decimale(String(izKg(kg, j))));

/** "62.5 kg" or "137.8 lbs", in the unit of the exercise (or of the app), with fewer decimals when asked. */
export function tezina(kg: number, v?: { id: string } | null, decimala?: number): string {
  const j = jedinicaZa(v);
  const n = izKg(kg, j);
  const f = 10 ** (decimala ?? 2);
  return `${decimale(String(Math.round((decimala === undefined ? n : j === 'lbs' ? kg / LB : kg) * f) / f))} ${j}`;
}

/** Everything lifted in a week, as a whole number: "12,480 kg". */
export function tonaza(kg: number): string {
  const j = jedinicaZa();
  return `${tisuce(Math.round(j === 'lbs' ? kg / LB : kg))} ${j}`;
}

/**
 * A typed number in kilos. When it reads the same as what was there before, the saved kilos stay exactly as they were:
 * opening an old set in pounds and saving it must not shift it. The same goes for the exercise's earlier weights
 * (`ranije`): 60 kg reads 132.3 lbs, and 132.3 lbs lifted again is the same weight, not a new record.
 */
export function procitajTezinu(n: number | undefined, j: Jedinica, prije?: number, ranije: (number | undefined)[] = []): number | undefined {
  if (n === undefined) return undefined;
  if (prije !== undefined && izKg(prije, j) === n) return prije;
  const iste = ranije.filter((kg): kg is number => kg !== undefined && izKg(kg, j) === n);
  return iste.length ? Math.max(...iste) : uKg(n, j);
}
