import { uKg } from './jedinice';
import type { TipUnosa } from '../types';

/** Minimal CSV parser: quoted fields, escaped quotes, comma or semicolon. */
export function parseCsv(tekst: string): string[][] {
  const bezBom = tekst.replace(/^﻿/, '');
  const prviRed = bezBom.split(/\r?\n/, 1)[0] ?? '';
  const razdjelnik = (prviRed.match(/;/g)?.length ?? 0) > (prviRed.match(/,/g)?.length ?? 0) ? ';' : ',';
  const redovi: string[][] = [];
  let red: string[] = [];
  let polje = '';
  let uNavodnicima = false;
  for (let i = 0; i < bezBom.length; i++) {
    const c = bezBom[i];
    if (uNavodnicima) {
      if (c === '"') {
        if (bezBom[i + 1] === '"') { polje += '"'; i++; } else uNavodnicima = false;
      } else polje += c;
    } else if (c === '"') uNavodnicima = true;
    else if (c === razdjelnik) { red.push(polje); polje = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && bezBom[i + 1] === '\n') i++;
      red.push(polje); polje = '';
      if (red.some((p) => p !== '')) redovi.push(red);
      red = [];
    } else polje += c;
  }
  red.push(polje);
  if (red.some((p) => p !== '')) redovi.push(red);
  return redovi;
}

export interface UvezenaSerija {
  vjezba: string;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  zagrijavanje: boolean;
}

export interface UvezeniTrening {
  datum: Date;
  naziv: string;
  trajanjeMin: number;
  serije: UvezenaSerija[];
}

export interface RezultatUvoza {
  izvor: 'Hevy' | 'Strong';
  treninzi: UvezeniTrening[];
}

const MJ: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** Hevy writes "29 Nov 2024, 18:05"; Strong writes "2024-11-29 18:05:12". */
export function parseDatum(t: string): Date | null {
  const s = t.trim();
  const hevy = s.match(/^(\d{1,2}) (\w{3}) (\d{4}),? (\d{1,2}):(\d{2})/);
  if (hevy) {
    const m = MJ[hevy[2].toLowerCase()];
    if (m === undefined) return null;
    return new Date(Number(hevy[3]), m, Number(hevy[1]), Number(hevy[4]), Number(hevy[5]));
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), Number(iso[4]), Number(iso[5]), Number(iso[6] ?? 0));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const broj = (t: string | undefined): number | undefined => {
  if (t === undefined) return undefined;
  const n = Number(t.trim().replace(',', '.'));
  return Number.isFinite(n) && t.trim() !== '' ? n : undefined;
};

function indeksi(zaglavlje: string[]): Record<string, number> {
  const r: Record<string, number> = {};
  zaglavlje.forEach((h, i) => { r[h.trim().toLowerCase()] = i; });
  return r;
}

export function uveziCsv(tekst: string, jedinica: 'kg' | 'lbs' = 'kg'): RezultatUvoza | null {
  const redovi = parseCsv(tekst);
  if (redovi.length < 2) return null;
  const h = indeksi(redovi[0]);
  const lbs = (n: number | undefined) => (n === undefined ? undefined : uKg(n, 'lbs'));

  if ('exercise_title' in h && 'set_index' in h) {
    const mapa = new Map<string, UvezeniTrening>();
    for (const r of redovi.slice(1)) {
      const start = r[h['start_time']] ?? '';
      const datum = parseDatum(start);
      if (!datum) continue;
      const kljuc = `${r[h['title']] ?? ''}|${start}`;
      let t = mapa.get(kljuc);
      if (!t) {
        const kraj = parseDatum(r[h['end_time']] ?? '');
        t = { datum, naziv: r[h['title']] || 'Imported workout', trajanjeMin: kraj ? Math.max(0, Math.round((kraj.getTime() - datum.getTime()) / 60000)) : 60, serije: [] };
        mapa.set(kljuc, t);
      }
      const kg = 'weight_kg' in h ? broj(r[h['weight_kg']]) : lbs(broj(r[h['weight_lbs']]));
      t.serije.push({
        vjezba: r[h['exercise_title']] ?? '',
        kg: kg && kg > 0 ? kg : undefined,
        ponavljanja: broj(r[h['reps']]),
        sekunde: broj(r[h['duration_seconds']]) || undefined,
        zagrijavanje: (r[h['set_type']] ?? '').toLowerCase() === 'warmup'
      });
    }
    return { izvor: 'Hevy', treninzi: [...mapa.values()].sort((a, b) => a.datum.getTime() - b.datum.getTime()) };
  }

  if ('exercise name' in h && 'set order' in h) {
    const mapa = new Map<string, UvezeniTrening>();
    for (const r of redovi.slice(1)) {
      const red = (r[h['set order']] ?? '').trim();
      // A number is a working set, F a failure set, D a drop set, W a warm-up; anything else is a rest timer or a note.
      const zagrijavanje = red.toUpperCase() === 'W';
      if (!zagrijavanje && !/^(\d+|F|D)$/i.test(red)) continue;
      const datumTekst = r[h['date']] ?? '';
      const datum = parseDatum(datumTekst);
      if (!datum) continue;
      const kljuc = `${r[h['workout name']] ?? ''}|${datumTekst}`;
      let t = mapa.get(kljuc);
      if (!t) {
        const trajanje = r[h['duration']] ?? '';
        const sati = Number(trajanje.match(/(\d+)\s*h/)?.[1] ?? 0);
        const min = Number(trajanje.match(/(\d+)\s*m/)?.[1] ?? 0);
        t = { datum, naziv: r[h['workout name']] || 'Imported workout', trajanjeMin: sati * 60 + min || 60, serije: [] };
        mapa.set(kljuc, t);
      }
      const tezina = broj(r[h['weight']]);
      const kg = jedinica === 'lbs' ? lbs(tezina) : tezina;
      t.serije.push({
        vjezba: r[h['exercise name']] ?? '',
        kg: kg && kg > 0 ? kg : undefined,
        ponavljanja: broj(r[h['reps']]),
        sekunde: broj(r[h['seconds']]) || undefined,
        zagrijavanje
      });
    }
    return { izvor: 'Strong', treninzi: [...mapa.values()].sort((a, b) => a.datum.getTime() - b.datum.getTime()) };
  }
  return null;
}

/**
 * English names used by Hevy and Strong, first match wins. An empty id keeps the exercise as a custom one:
 * assisted, Smith, decline, band and other machine versions of the free-weight lifts are not comparable
 * with the standard lifts and would inflate the rank.
 */
const MAPA: [RegExp, string][] = [
  [/assisted|smith|decline|band/, ''],
  // Machines and accessories the app knows by name (machine versions are fine here).
  [/incline.*press.*dumbbell|incline dumbbell (bench )?press/, 'bucice_kosa'],
  [/incline (bench )?press/, 'bench_kosi'],
  [/bench press.*dumbbell|dumbbell bench/, 'bucice_ravna'],
  [/chest press/, 'sprava_prsa'],
  [/hack squat/, 'hack_cucanj'],
  [/leg press/, 'leg_press'],
  [/leg extension/, 'ekstenzija_nogu'],
  [/leg curl/, 'pregib_nogu'],
  [/calf raise/, 'list'],
  [/lat pulldown/, 'lat_pull'],
  [/cable row|seated row/, 'veslanje_kabel'],
  [/face pull/, 'face_pull'],
  [/lateral raise/, 'lateralno'],
  [/fly/, 'letenje_kabel'],
  [/hammer curl/, 'cekic'],
  [/curl/, 'biceps'],
  [/pushdown/, 'triceps_kabel'],
  [/triceps|skull/, 'triceps_iznad'],
  [/side plank/, 'bocni_plank'],
  [/plank/, 'plank'],
  [/ab wheel|ab roller/, 'ab_wheel'],
  [/leg raise/, 'podizanje_nogu'],
  [/dead bug/, 'dead_bug'],
  [/bird dog/, 'bird_dog'],
  [/pallof/, 'pallof'],
  [/kettlebell swing/, 'kb_swing'],
  [/back extension|hyperextension/, 'hiperekstenzija'],
  [/glute bridge/, 'most_tt'],
  [/diamond push|close grip push/, 'dijamant_sklek'],
  [/push up/, 'sklekovi'],
  [/\bdips?\b/, 'propadanja'],
  [/machine/, ''],
  // Free-weight lifts that carry a rank.
  [/front squat/, 'prednji_cucanj'],
  [/box squat/, 'cucanj_klupa'],
  [/goblet squat|squat.*dumbbell|dumbbell squat/, 'goblet_cucanj'],
  [/bulgarian.*smith|smith.*bulgarian/, 'bulgarian_split_squat_smith'],
  [/bulgarian.*barbell|barbell.*bulgarian/, 'bulgarian_split_squat_barbell'],
  [/bulgarian.*bodyweight/, 'bulgarian_split_squat_bodyweight'],
  [/bulgarian/, 'bulgarian_split_squat_dumbbell'],
  [/split squat/, 'iskorak_bucice'],
  [/(lunge|step up).*barbell|barbell (lunge|step up)/, ''],
  [/lunge/, 'iskorak_bucice'],
  [/step up/, 'step_up'],
  [/squat/, 'cucanj'],
  [/romanian deadlift.*dumbbell|dumbbell romanian/, 'rdl_bucice'],
  [/romanian deadlift|\brdl\b|stiff leg/, 'rumunjsko'],
  [/trap bar|hex bar/, 'trap_bar'],
  [/deadlift/, 'mrtvo'],
  [/hip thrust/, 'hip_thrust'],
  [/bench press/, 'bench'],
  [/arnold/, 'arnold'],
  [/landmine/, 'landmine'],
  [/(shoulder|overhead) press.*dumbbell|dumbbell shoulder/, 'bucice_iznad'],
  [/overhead press|military press|shoulder press/, 'vojnicki'],
  [/chin up/, 'chin_up'],
  [/pull up/, 'zgibovi'],
  [/inverted row/, 'australsko'],
  [/dumbbell row|row.*dumbbell/, 'veslanje_bucica'],
  [/bent over row|barbell row|pendlay/, 'veslanje_sipka']
];

export function prepoznajVjezbu(naziv: string): string | null {
  const n = naziv.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
  for (const [re, id] of MAPA) if (re.test(n)) return id || null;
  return null;
}

export function tipIzSerija(serije: UvezenaSerija[]): TipUnosa {
  if (serije.some((s) => (s.kg ?? 0) > 0)) return 'kg';
  if (serije.some((s) => (s.sekunde ?? 0) > 0) && !serije.some((s) => (s.ponavljanja ?? 0) > 0)) return 'vrijeme';
  return 'ponavljanja';
}

export function idVlastite(naziv: string): string {
  return 'v_' + naziv.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
}

/**
 * The export targets Excel set to Croatian: it expects semicolons and decimal commas, and needs the BOM to read č, ć, š, ž and đ.
 * Text that starts like a formula gets an apostrophe, so Excel shows it instead of running it.
 */
const celija = (v: string | number | undefined) => {
  if (v === undefined) return '';
  if (typeof v === 'number') return String(v).replace('.', ',');
  const s = /^[=+\-@\t]/.test(v) ? `'${v}` : v;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function izveziCsv(redovi: { datum: string; trening: string; vjezba: string; serija: number; kg?: number; ponavljanja?: number; sekunde?: number; zagrijavanje: boolean; ocjena?: string }[]): string {
  const zaglavlje = ['Date', 'Workout', 'Exercise', 'Set', 'Kg', 'Reps', 'Seconds', 'Warm-up', 'Rating'];
  const linije = redovi.map((r) => [r.datum, r.trening, r.vjezba, r.serija, r.kg, r.ponavljanja, r.sekunde, r.zagrijavanje ? 'yes' : '', r.ocjena].map(celija).join(';'));
  return '\uFEFF' + [zaglavlje.join(';'), ...linije].join('\r\n');
}
