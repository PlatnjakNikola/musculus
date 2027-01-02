import { misicVjezbe } from '../data/vjezbe';
import type { Serija, Vjezba } from '../types';
import { opisKardija } from './daljina';
import { broj, jedinicaZa, tezina } from './jedinice';
import { jezik, rijec } from './jezik';
import { prevedi } from './jezik';

/** Number for display: decimal point, at most one decimal by default ("62.5"). */
export function br(n: number | undefined | null, decimala = 1): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return '';
  const f = 10 ** decimala;
  return String(Math.round(n * f) / f);
}

/** Reads a typed number; a decimal comma works as well as a point. */
export function parseBroj(t: string): number | undefined {
  const n = Number(t.replace(',', '.'));
  return t.trim() !== '' && Number.isFinite(n) ? n : undefined;
}

export function trajanje(min: number): string {
  // Whole minutes that have passed, like a clock: 14 and a half is not yet 15, which is where a workout starts to count.
  const m = Math.floor(min);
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

export const OCJENA_NAZIV = { lako: 'easy', taman: prevedi('just right'), tesko: 'hard' } as const;

/** How a set was rated, the way it was rated: reps in reserve, RPE, or the quick feel. */
export function oznakaNapora(s: Pick<Serija, 'ocjena' | 'rir' | 'rpe'>): string | null {
  if (s.rir !== undefined) return `${s.rir >= 4 ? '4+' : s.rir} RIR`;
  if (s.rpe !== undefined) return `RPE ${br(s.rpe)}`;
  return s.ocjena ? OCJENA_NAZIV[s.ocjena] : null;
}

/** The same in a list of old sets: nearly all of them were just right, so only an easy or a hard one says it. */
/** Under the sets of an exercise done on another machine than usual. */
export const DRUGA_SPRAVA = prevedi('Done on another machine, so not compared.');

export const iznimkaNapora = (s: Pick<Serija, 'ocjena' | 'rir' | 'rpe'>) => (s.rir === undefined && s.rpe === undefined && s.ocjena === 'taman' ? null : oznakaNapora(s));

/** "Hammer Curl (Dumbbell)" as its name and what it's done with. A name someone gave themselves stays whole. */
export function imeIOprema(v: Pick<Vjezba, 'naziv' | 'vlastita'>): [ime: string, oprema: string | null] {
  const m = v.vlastita ? null : /^(.+?)\s*\(([^()]+)\)$/.exec(v.naziv);
  return m ? [m[1], m[2]] : [v.naziv, null];
}

/** 3861 as "3,861". */
export const tisuce = (n: number) => n.toLocaleString('en').replaceAll(',', jezik === 'en' ? ',' : '\u00a0');

/** A count with its noun: 1 set, 2 sets. The plural defaults to the singular plus "s". */
export function mn(n: number, jedan: string, vise = `${jedan}s`): string {
  return `${n} ${rijec(n, jedan, vise)}`;
}

/** Local date and time as "2026-12-06 18:05", for CSV export. */
export function lokalnoVrijeme(iso: string): string {
  const d = new Date(iso);
  const dv = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dv(d.getMonth() + 1)}-${dv(d.getDate())} ${dv(d.getHours())}:${dv(d.getMinutes())}`;
}

/** A timed set: "45 s" for a hold, "30 min" or "25:40" for a run. */
export function trajanjeSerije(sekunde: number): string {
  const s = Math.round(sekunde);
  if (s < 120) return `${s} s`;
  return s % 60 === 0 ? `${s / 60} min` : formatVrijeme(s);
}

/** Cardio is logged in minutes, holds and stretches in seconds. */
export const uMinutama = (v: Vjezba | undefined): boolean => !!v && v.tip === 'vrijeme' && misicVjezbe(v) === 'kardio';

/** Sets a newly added exercise starts with: one block of cardio, two rounds of a stretch, three sets of anything else. */
export const pocetneSerije = (v: Vjezba | undefined): number => (uMinutama(v) ? 1 : v?.istezanje ? 2 : 3);

/** What a timed exercise asks for. */
export const ciljVremena = (v: Vjezba): string =>
  uMinutama(v) ? prevedi('log how long you went') : v.istezanje ? prevedi('hold 20 to 40 s, breathing slowly') : prevedi('hold as long as you can');

/** One set as text, in the exercise's unit: "62.5 kg × 8", "12 reps", "8 reps, assist 15 kg" or "45 s". Short form drops the units, for the workout table. */
export function opisSerije(s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'metara' | 'pomoc'>, v: Vjezba, kratko = false): string {
  if (v.tip === 'vrijeme') return s.metara ? opisKardija(s, v, !kratko) : trajanjeSerije(s.sekunde ?? 0);
  if (v.tip === 'ponavljanja') {
    const pomoc = s.pomoc ? (kratko ? ` (assist ${broj(s.pomoc, jedinicaZa(v))})` : `, assist ${tezina(s.pomoc, v)}`) : '';
    return kratko ? `${s.ponavljanja ?? 0}${pomoc}` : `${mn(s.ponavljanja ?? 0, 'rep')}${pomoc}`;
  }
  return `${kratko ? broj(s.kg ?? 0, jedinicaZa(v)) : tezina(s.kg ?? 0, v)} × ${s.ponavljanja ?? 0}`;
}

/** A best result as text: estimated 1RM, reps or seconds. */
export function najboljeTekst(vrijednost: number, v: Vjezba): string {
  if (v.tip === 'vrijeme') return trajanjeSerije(vrijednost);
  if (v.tip === 'ponavljanja') return mn(Math.round(vrijednost), 'rep');
  return `1RM ${tezina(vrijednost, v, 1)}`;
}

/** A workout's sets of one exercise in one short line, a weight written once: "100 kg × 6, 6, 5 · 95 kg × 8". */
export function serijeUkratko(serije: Serija[], v: Vjezba): string {
  if (v.tip === 'vrijeme') return serije.map((s) => opisSerije(s, v)).join(' · ');
  if (v.tip === 'ponavljanja') {
    const pomoc = serije.at(-1)?.pomoc;
    return prevedi('{0} reps{1}', serije.map((s) => s.ponavljanja ?? 0).join(', '), pomoc ? ` · −${tezina(pomoc, v)}` : '');
  }
  const skupine: { kg?: number; rep: number[] }[] = [];
  for (const s of serije) {
    const z = skupine.at(-1);
    if (z && z.kg === s.kg) z.rep.push(s.ponavljanja ?? 0);
    else skupine.push({ kg: s.kg, rep: [s.ponavljanja ?? 0] });
  }
  return skupine.map((x) => `${tezina(x.kg ?? 0, v)} × ${x.rep.join(', ')}`).join(' · ');
}
