/** Croatian number formatting: decimal comma, at most one decimal. */
export function br(n: number | undefined | null, decimala = 1): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return '';
  const f = 10 ** decimala;
  return String(Math.round(n * f) / f).replace('.', ',');
}

export function kg(n: number | undefined | null): string {
  return `${br(n)} kg`;
}

export function parseBroj(t: string): number | undefined {
  const n = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) ? n : undefined;
}

export function trajanje(min: number): string {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${Math.round(min % 60)} min`;
}

export function sekundeUMinute(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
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
