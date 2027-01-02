import type { Mjerenje, Spol } from '../types';
import { prevedi } from './jezik';

/** Average of weigh-ins in the 7 days up to the latest one; falls back to the latest. */
export function prosjekKilaze(mjerenja: Mjerenje[]): number | null {
  const sKilazom = mjerenja.filter((m) => m.kg && m.kg > 0).sort((a, b) => a.datum.localeCompare(b.datum));
  if (sKilazom.length === 0) return null;
  const zadnji = new Date(sKilazom[sKilazom.length - 1].datum);
  const od = zadnji.getTime() - 7 * 864e5;
  const tjedan = sKilazom.filter((m) => new Date(m.datum).getTime() > od);
  return tjedan.reduce((a, m) => a + m.kg!, 0) / tjedan.length;
}

export function zadnjaVrijednost(mjerenja: Mjerenje[], polje: 'struk' | 'vrat' | 'bokovi' | 'kg'): number | null {
  const s = mjerenja.filter((m) => (m[polje] ?? 0) > 0).sort((a, b) => b.datum.localeCompare(a.datum));
  return s.length ? s[0][polje]! : null;
}

export function prvaVrijednost(mjerenja: Mjerenje[], polje: 'struk' | 'kg'): number | null {
  const s = mjerenja.filter((m) => (m[polje] ?? 0) > 0).sort((a, b) => a.datum.localeCompare(b.datum));
  return s.length ? s[0][polje]! : null;
}

/** Waist-to-height ratio; NICE advises keeping it under 0.5. */
export function omjerStrukVisina(struk: number, visina: number): number {
  return struk / visina;
}

export function opisOmjera(omjer: number): string {
  if (omjer < 0.4) return prevedi('Under 0.40');
  if (omjer < 0.5) return prevedi('Under 0.50: healthy');
  if (omjer < 0.6) return prevedi('Increased risk');
  return prevedi('High risk');
}

/**
 * US Navy body-fat estimate from tape measurements (cm in, % out).
 * Rough but free; good enough to follow a trend.
 */
export function mastNavy(spol: Spol, visina: number, struk: number, vrat: number, bokovi?: number): number | null {
  const inc = (cm: number) => cm / 2.54;
  let r: number;
  if (spol === 'm') {
    if (struk <= vrat) return null;
    r = 86.01 * Math.log10(inc(struk - vrat)) - 70.041 * Math.log10(inc(visina)) + 36.76;
  } else {
    if (!bokovi || struk + bokovi <= vrat) return null;
    r = 163.205 * Math.log10(inc(struk + bokovi - vrat)) - 97.684 * Math.log10(inc(visina)) - 78.387;
  }
  // Outside this range the tape numbers are almost certainly a typo, so show nothing rather than nonsense.
  return r >= 3 && r <= 60 ? r : null;
}
