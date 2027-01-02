import { jezik, lokala } from './jezik';

/** Monday 00:00 local time of the week a date falls in. */
export function pocetakTjedna(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dan = (r.getDay() + 6) % 7; // Monday = 0
  r.setDate(r.getDate() - dan);
  return r;
}

export function kljucTjedna(d: Date): string {
  const p = pocetakTjedna(d);
  return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(p.getDate()).padStart(2, '0')}`;
}

export function dodajDane(d: Date, dani: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + dani);
  return r;
}

/**
 * Weekly streak: a week counts if it holds at least one workout.
 * The current week never breaks the streak while it is still running.
 * One missed week per calendar month is forgiven (the "joker").
 * A rest week (the week off after eight weeks of training) never breaks it.
 */
export function nizTjedana(datumiTreninga: Date[], sada: Date, tjedniOdmora: string[] = []): { tjedana: number; jokeriIskoristeni: number } {
  const tjedni = new Set(datumiTreninga.map(kljucTjedna));
  let tjedan = pocetakTjedna(sada);
  let niz = 0;
  let jokeri = 0;
  const jokerPoMjesecu = new Set<string>();
  if (tjedni.has(kljucTjedna(tjedan))) niz++;
  tjedan = dodajDane(tjedan, -7);
  const najstariji = datumiTreninga.length
    ? pocetakTjedna(new Date(Math.min(...datumiTreninga.map((d) => d.getTime()))))
    : tjedan;
  while (tjedan >= najstariji) {
    if (tjedni.has(kljucTjedna(tjedan))) {
      niz++;
    } else if (tjedniOdmora.includes(kljucTjedna(tjedan))) {
      // The planned week off: the streak goes on without counting it.
    } else {
      // A joker bridges a single empty week, once per calendar month.
      const mjesec = `${tjedan.getFullYear()}-${tjedan.getMonth()}`;
      const prethodni = kljucTjedna(dodajDane(tjedan, -7));
      const prethodniImaTrening = tjedni.has(prethodni) || tjedniOdmora.includes(prethodni);
      if (prethodniImaTrening && !jokerPoMjesecu.has(mjesec)) {
        jokerPoMjesecu.add(mjesec);
        jokeri++;
      } else {
        break;
      }
    }
    tjedan = dodajDane(tjedan, -7);
  }
  return { tjedana: niz, jokeriIskoristeni: jokeri };
}

/**
 * Training age in months: weeks with at least one workout, plus months trained before the app. Workouts from before the
 * app was set up (`kreirano`), brought from another one, are those same months, so the longer of the two counts.
 */
export function stazMjeseci(datumiTreninga: Date[], prijeMjeseci: number, kreirano?: string): number {
  const pocetak = kreirano ? kljucTjedna(new Date(kreirano)) : '';
  const tjedni = [...new Set(datumiTreninga.map(kljucTjedna))];
  const prije = tjedni.filter((t) => t < pocetak).length;
  return Math.max(prijeMjeseci, prije / 4.345) + (tjedni.length - prije) / 4.345;
}

export function dob(godinaRodjenja: number, sada = new Date()): number {
  return sada.getFullYear() - godinaRodjenja;
}

const pisi = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(lokala, o);
/** Short weekday names, Monday first. */
export const DANI_KRATKO = [1, 2, 3, 4, 5, 6, 7].map((d) => pisi(new Date(2024, 0, d), { weekday: 'short' }).replace('.', ''));

/** "8 December", or "Tuesday, 8 December" with the weekday. */
export function formatDatum(d: Date, sDanom = false): string {
  const osnova = pisi(d, { day: 'numeric', month: 'long' });
  return sDanom ? `${pisi(d, { weekday: 'long' })}, ${osnova}` : osnova;
}

/** "8 Dec", for tight spaces like chart labels. */
export const kratkiDatum = (d: Date): string => `${d.getDate()}${jezik === 'en' ? '' : '.'} ${pisi(d, { month: 'short' }).replace('.', '').slice(0, 3)}`;

/** Today as a key ("2026-12-11", local time): the quote of the day shows once per key. */
export const danasKljuc = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
