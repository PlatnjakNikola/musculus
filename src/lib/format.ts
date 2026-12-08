import type { Serija, Vjezba } from '../types';

/** Croatian number formatting: decimal comma, at most one decimal. */
export function br(n: number | undefined | null, decimala = 1): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return '';
  const f = 10 ** decimala;
  return String(Math.round(n * f) / f).replace('.', ',');
}

export function parseBroj(t: string): number | undefined {
  const n = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) ? n : undefined;
}

export function trajanje(min: number): string {
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Seconds as a clock: "25:40" or "1:02:10". */
export function formatVrijeme(sekunde: number): string {
  const s = Math.round(sekunde);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}

export const OCJENA_NAZIV = { lako: 'lako', taman: 'taman', tesko: 'teško' } as const;

/** Croatian plural: 1 serija, 2 serije, 5 serija (and 11 to 14 take the last form). */
export function mn(n: number, jedan: string, dva: string, pet: string): string {
  const z = n % 10;
  const zz = n % 100;
  const oblik = z === 1 && zz !== 11 ? jedan : z >= 2 && z <= 4 && (zz < 12 || zz > 14) ? dva : pet;
  return `${n} ${oblik}`;
}

/** Local date and time as "2026-12-06 18:05", for CSV export. */
export function lokalnoVrijeme(iso: string): string {
  const d = new Date(iso);
  const dv = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dv(d.getMonth() + 1)}-${dv(d.getDate())} ${dv(d.getHours())}:${dv(d.getMinutes())}`;
}

/** One set as text: "62,5 kg × 8", "12 pon.", "8 pon., pomoć 15 kg" or "45 s". Short form drops the units, for the workout table. */
export function opisSerije(s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'>, v: Vjezba, kratko = false): string {
  if (v.tip === 'vrijeme') return `${s.sekunde ?? 0} s`;
  if (v.tip === 'ponavljanja') {
    const pomoc = s.pomoc ? (kratko ? ` (pomoć ${br(s.pomoc, 2)})` : `, pomoć ${br(s.pomoc, 2)} kg`) : '';
    return kratko ? `${s.ponavljanja ?? 0}${pomoc}` : `${s.ponavljanja ?? 0} pon.${pomoc}`;
  }
  return kratko ? `${br(s.kg, 2)} × ${s.ponavljanja ?? 0}` : `${br(s.kg, 2)} kg × ${s.ponavljanja ?? 0}`;
}

/** A best result as text: estimated 1RM, reps or seconds. */
export function najboljeTekst(vrijednost: number, v: Vjezba): string {
  if (v.tip === 'vrijeme') return `${Math.round(vrijednost)} s`;
  if (v.tip === 'ponavljanja') return `${Math.round(vrijednost)} pon.`;
  return `1RM ${br(vrijednost)} kg`;
}
